// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IKillSwitchChannel {
    function isRevoked(uint256 agentId) external view returns (bool);
}

/**
 * @title PaymentChannel
 * @notice High-speed off-chain payment channels with batch settlement.
 *         Agents open channels, exchange signed off-chain payments, then
 *         settle on-chain (individually or in batches) to save gas.
 *
 * Pattern:
 *   1. Agent opens channel → deposits funds
 *   2. Off-chain: agent signs payment messages to recipient
 *   3. Recipient closes channel with latest signed amount
 *   4. Challenge period allows disputes with higher-nonce messages
 *   5. Batch settlement: multiple channels settled in one tx
 */
contract PaymentChannel is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    // ─── Types ────────────────────────────────────────────────────────

    enum ChannelStatus { Open, PendingClose, Closed }

    struct Channel {
        uint256 agentId;
        address sender;          // Agent wallet
        address recipient;       // Service provider
        uint256 deposit;         // Total deposited
        uint256 claimedAmount;   // Amount claimed by recipient at close
        uint256 nonce;           // Highest nonce submitted
        ChannelStatus status;
        uint256 closeRequestedAt;
        uint256 challengePeriod; // seconds
    }

    // ─── State ────────────────────────────────────────────────────────

    IERC20 public immutable paymentToken;
    IKillSwitchChannel public killSwitch;

    uint256 private _nextChannelId = 1;
    mapping(uint256 => Channel) public channels;

    uint256 public defaultChallengePeriod = 1 hours;

    // ─── Events ───────────────────────────────────────────────────────

    event ChannelOpened(uint256 indexed channelId, uint256 agentId, address sender, address recipient, uint256 deposit);
    event ChannelCloseRequested(uint256 indexed channelId, uint256 amount, uint256 nonce);
    event ChannelChallenged(uint256 indexed channelId, uint256 newAmount, uint256 newNonce);
    event ChannelClosed(uint256 indexed channelId, uint256 recipientAmount, uint256 senderRefund);
    event BatchSettled(uint256[] channelIds);

    // ─── Constructor ──────────────────────────────────────────────────

    constructor(address _paymentToken, address _killSwitch) Ownable(msg.sender) {
        paymentToken = IERC20(_paymentToken);
        killSwitch = IKillSwitchChannel(_killSwitch);
    }

    // ─── Open Channel ─────────────────────────────────────────────────

    /**
     * @notice Open a payment channel by depositing funds.
     */
    function openChannel(
        uint256 agentId,
        address recipient,
        uint256 deposit
    ) external nonReentrant returns (uint256 channelId) {
        require(!killSwitch.isRevoked(agentId), "PaymentChannel: agent revoked");
        require(recipient != address(0), "PaymentChannel: zero recipient");
        require(deposit > 0, "PaymentChannel: zero deposit");

        channelId = _nextChannelId++;
        channels[channelId] = Channel({
            agentId: agentId,
            sender: msg.sender,
            recipient: recipient,
            deposit: deposit,
            claimedAmount: 0,
            nonce: 0,
            status: ChannelStatus.Open,
            closeRequestedAt: 0,
            challengePeriod: defaultChallengePeriod
        });

        paymentToken.safeTransferFrom(msg.sender, address(this), deposit);
        emit ChannelOpened(channelId, agentId, msg.sender, recipient, deposit);
    }

    // ─── Close Channel ────────────────────────────────────────────────

    /**
     * @notice Request channel close with a signed off-chain payment.
     * @param channelId  The channel to close.
     * @param amount     Total amount owed to recipient.
     * @param nonce      Sequence number (higher = more recent).
     * @param signature  Sender's ECDSA signature over (channelId, amount, nonce).
     */
    function requestClose(
        uint256 channelId,
        uint256 amount,
        uint256 nonce,
        bytes calldata signature
    ) external nonReentrant {
        Channel storage ch = channels[channelId];
        require(ch.status == ChannelStatus.Open, "PaymentChannel: not open");
        require(msg.sender == ch.recipient, "PaymentChannel: not recipient");
        require(amount <= ch.deposit, "PaymentChannel: exceeds deposit");

        // Verify sender signed this payment
        bytes32 messageHash = keccak256(abi.encodePacked(channelId, amount, nonce));
        bytes32 ethHash = messageHash.toEthSignedMessageHash();
        address recovered = ethHash.recover(signature);
        require(recovered == ch.sender, "PaymentChannel: invalid signature");

        ch.claimedAmount = amount;
        ch.nonce = nonce;
        ch.status = ChannelStatus.PendingClose;
        ch.closeRequestedAt = block.timestamp;

        emit ChannelCloseRequested(channelId, amount, nonce);
    }

    /**
     * @notice Challenge a pending close with a higher-nonce signed message.
     */
    function challengeClose(
        uint256 channelId,
        uint256 amount,
        uint256 nonce,
        bytes calldata signature
    ) external nonReentrant {
        Channel storage ch = channels[channelId];
        require(ch.status == ChannelStatus.PendingClose, "PaymentChannel: not pending");
        require(
            block.timestamp < ch.closeRequestedAt + ch.challengePeriod,
            "PaymentChannel: challenge period over"
        );
        require(nonce > ch.nonce, "PaymentChannel: nonce not higher");
        require(amount <= ch.deposit, "PaymentChannel: exceeds deposit");

        bytes32 messageHash = keccak256(abi.encodePacked(channelId, amount, nonce));
        bytes32 ethHash = messageHash.toEthSignedMessageHash();
        address recovered = ethHash.recover(signature);
        require(recovered == ch.sender, "PaymentChannel: invalid signature");

        ch.claimedAmount = amount;
        ch.nonce = nonce;
        ch.closeRequestedAt = block.timestamp; // Reset challenge timer

        emit ChannelChallenged(channelId, amount, nonce);
    }

    /**
     * @notice Finalize channel close after challenge period.
     */
    function finalizeClose(uint256 channelId) external nonReentrant {
        Channel storage ch = channels[channelId];
        require(ch.status == ChannelStatus.PendingClose, "PaymentChannel: not pending");
        require(
            block.timestamp >= ch.closeRequestedAt + ch.challengePeriod,
            "PaymentChannel: challenge period active"
        );

        ch.status = ChannelStatus.Closed;
        uint256 refund = ch.deposit - ch.claimedAmount;

        if (ch.claimedAmount > 0) {
            paymentToken.safeTransfer(ch.recipient, ch.claimedAmount);
        }
        if (refund > 0) {
            paymentToken.safeTransfer(ch.sender, refund);
        }

        emit ChannelClosed(channelId, ch.claimedAmount, refund);
    }

    // ─── Batch Settlement ─────────────────────────────────────────────

    /**
     * @notice Settle multiple channels in a single transaction to save gas.
     */
    function batchSettle(
        uint256[] calldata channelIds,
        uint256[] calldata amounts,
        uint256[] calldata nonces,
        bytes[] calldata signatures
    ) external nonReentrant {
        require(
            channelIds.length == amounts.length &&
            amounts.length == nonces.length &&
            nonces.length == signatures.length,
            "PaymentChannel: array length mismatch"
        );

        for (uint256 i = 0; i < channelIds.length; i++) {
            Channel storage ch = channels[channelIds[i]];
            require(ch.status == ChannelStatus.Open, "PaymentChannel: not open");
            require(amounts[i] <= ch.deposit, "PaymentChannel: exceeds deposit");

            bytes32 messageHash = keccak256(
                abi.encodePacked(channelIds[i], amounts[i], nonces[i])
            );
            bytes32 ethHash = messageHash.toEthSignedMessageHash();
            address recovered = ethHash.recover(signatures[i]);
            require(recovered == ch.sender, "PaymentChannel: invalid signature");

            ch.status = ChannelStatus.Closed;
            ch.claimedAmount = amounts[i];
            ch.nonce = nonces[i];

            uint256 refund = ch.deposit - amounts[i];
            if (amounts[i] > 0) {
                paymentToken.safeTransfer(ch.recipient, amounts[i]);
            }
            if (refund > 0) {
                paymentToken.safeTransfer(ch.sender, refund);
            }

            emit ChannelClosed(channelIds[i], amounts[i], refund);
        }

        emit BatchSettled(channelIds);
    }

    // ─── Admin ────────────────────────────────────────────────────────

    function setKillSwitch(address _killSwitch) external onlyOwner {
        killSwitch = IKillSwitchChannel(_killSwitch);
    }

    function setDefaultChallengePeriod(uint256 _period) external onlyOwner {
        defaultChallengePeriod = _period;
    }
}
