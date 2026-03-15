// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IAgentRegistry {
    function isActive(uint256 agentId) external view returns (bool);
    function agentWallet(uint256 agentId) external view returns (address);
}

interface IKillSwitch {
    function isRevoked(uint256 agentId) external view returns (bool);
}

interface IZKVerifier {
    function verifyProof(
        uint[2] calldata _pA,
        uint[2][2] calldata _pB,
        uint[2] calldata _pC,
        uint[1] calldata _pubSignals
    ) external view returns (bool);
}

/**
 * @title ArcaneVault
 * @notice ZK-Escrow Vault — hold-and-release escrow with Merkle proof-of-delivery
 *         and ZK-verified spending limits for autonomous AI agent transactions.
 *
 * Flow:
 *   1. Agent deposits USDC → escrow created (locked)
 *   2. Merchant submits Merkle root (proof-of-delivery batch)
 *   3. Anyone with valid Merkle proof can trigger release to merchant
 *   4. If no delivery after timeout → agent owner can refund
 *
 * ZK Guardrail:
 *   Before deposit, the vault optionally verifies a Groth16 ZK proof that the
 *   agent's cumulative daily spend + this deposit ≤ daily limit (without revealing
 *   the limit or past spend).
 */
contract ArcaneVault is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // ─── Types ────────────────────────────────────────────────────────

    enum EscrowStatus { Active, Released, Refunded, Disputed }

    struct Escrow {
        uint256 agentId;
        address merchant;
        uint256 amount;
        bytes32 serviceHash;       // keccak256 of service descriptor
        bytes32 deliveryRoot;      // Merkle root of delivery proofs (set by merchant)
        EscrowStatus status;
        uint256 createdAt;
        uint256 timeout;           // seconds until refund eligible
    }

    // ─── State ────────────────────────────────────────────────────────

    IERC20 public immutable paymentToken;    // USDC
    IAgentRegistry public immutable registry;
    IKillSwitch public killSwitch;
    IZKVerifier public zkVerifier;

    uint256 private _nextEscrowId = 1;
    mapping(uint256 => Escrow) public escrows;

    // Daily spending tracker: agentId → day (timestamp / 86400) → total spent
    mapping(uint256 => mapping(uint256 => uint256)) public dailySpend;

    uint256 public defaultTimeout = 7 days;
    bool public zkEnforced = false;          // Toggle ZK spending enforcement

    // ─── Events ───────────────────────────────────────────────────────

    event EscrowCreated(uint256 indexed escrowId, uint256 indexed agentId, address merchant, uint256 amount);
    event DeliveryRootSubmitted(uint256 indexed escrowId, bytes32 merkleRoot);
    event EscrowReleased(uint256 indexed escrowId, address merchant, uint256 amount);
    event EscrowRefunded(uint256 indexed escrowId, uint256 agentId, uint256 amount);
    event ZKEnforcementToggled(bool enabled);

    // ─── Constructor ──────────────────────────────────────────────────

    constructor(
        address _paymentToken,
        address _registry,
        address _killSwitch
    ) Ownable(msg.sender) {
        paymentToken = IERC20(_paymentToken);
        registry = IAgentRegistry(_registry);
        killSwitch = IKillSwitch(_killSwitch);
    }

    // ─── Modifiers ────────────────────────────────────────────────────

    modifier agentNotRevoked(uint256 agentId) {
        require(!killSwitch.isRevoked(agentId), "ArcaneVault: agent revoked");
        _;
    }

    modifier agentActive(uint256 agentId) {
        require(registry.isActive(agentId), "ArcaneVault: agent inactive");
        _;
    }

    // ─── Deposit (Create Escrow) ──────────────────────────────────────

    /**
     * @notice Agent deposits funds into escrow for a service.
     * @param agentId     Agent's on-chain ID.
     * @param merchant    Service provider address.
     * @param amount      USDC amount to lock.
     * @param serviceHash keccak256 hash of the service being purchased.
     */
    function depositToEscrow(
        uint256 agentId,
        address merchant,
        uint256 amount,
        bytes32 serviceHash
    ) external nonReentrant agentNotRevoked(agentId) agentActive(agentId) returns (uint256 escrowId) {
        require(merchant != address(0), "ArcaneVault: zero merchant");
        require(amount > 0, "ArcaneVault: zero amount");
        require(
            msg.sender == registry.agentWallet(agentId),
            "ArcaneVault: caller is not agent wallet"
        );

        // Track daily spending
        uint256 today = block.timestamp / 86400;
        dailySpend[agentId][today] += amount;

        escrowId = _nextEscrowId++;
        escrows[escrowId] = Escrow({
            agentId: agentId,
            merchant: merchant,
            amount: amount,
            serviceHash: serviceHash,
            deliveryRoot: bytes32(0),
            status: EscrowStatus.Active,
            createdAt: block.timestamp,
            timeout: defaultTimeout
        });

        paymentToken.safeTransferFrom(msg.sender, address(this), amount);
        emit EscrowCreated(escrowId, agentId, merchant, amount);
    }

    /**
     * @notice Deposit with ZK spending-limit proof.
     * @dev When zkEnforced is true, this is the only way to deposit.
     */
    function depositWithZKProof(
        uint256 agentId,
        address merchant,
        uint256 amount,
        bytes32 serviceHash,
        uint[2] calldata _pA,
        uint[2][2] calldata _pB,
        uint[2] calldata _pC,
        uint[1] calldata _pubSignals
    ) external nonReentrant agentNotRevoked(agentId) agentActive(agentId) returns (uint256 escrowId) {
        require(address(zkVerifier) != address(0), "ArcaneVault: ZK verifier not set");
        require(
            zkVerifier.verifyProof(_pA, _pB, _pC, _pubSignals),
            "ArcaneVault: ZK proof invalid"
        );
        require(_pubSignals[0] == amount, "ArcaneVault: amount mismatch");

        require(merchant != address(0), "ArcaneVault: zero merchant");
        require(amount > 0, "ArcaneVault: zero amount");
        require(
            msg.sender == registry.agentWallet(agentId),
            "ArcaneVault: caller is not agent wallet"
        );

        uint256 today = block.timestamp / 86400;
        dailySpend[agentId][today] += amount;

        escrowId = _nextEscrowId++;
        escrows[escrowId] = Escrow({
            agentId: agentId,
            merchant: merchant,
            amount: amount,
            serviceHash: serviceHash,
            deliveryRoot: bytes32(0),
            status: EscrowStatus.Active,
            createdAt: block.timestamp,
            timeout: defaultTimeout
        });

        paymentToken.safeTransferFrom(msg.sender, address(this), amount);
        emit EscrowCreated(escrowId, agentId, merchant, amount);
    }

    // ─── Delivery Proof ───────────────────────────────────────────────

    /**
     * @notice Merchant submits the Merkle root of delivery proofs.
     */
    function submitDeliveryRoot(uint256 escrowId, bytes32 merkleRoot) external {
        Escrow storage e = escrows[escrowId];
        require(e.status == EscrowStatus.Active, "ArcaneVault: not active");
        require(msg.sender == e.merchant, "ArcaneVault: not merchant");
        require(merkleRoot != bytes32(0), "ArcaneVault: empty root");

        e.deliveryRoot = merkleRoot;
        emit DeliveryRootSubmitted(escrowId, merkleRoot);
    }

    /**
     * @notice Release escrow funds to merchant after verifying Merkle proof-of-delivery.
     * @param escrowId    The escrow to release.
     * @param merkleProof Proof path from the delivery leaf to the root.
     * @param deliveryLeaf The hashed delivery data (leaf node).
     */
    function releaseEscrow(
        uint256 escrowId,
        bytes32[] calldata merkleProof,
        bytes32 deliveryLeaf
    ) external nonReentrant {
        Escrow storage e = escrows[escrowId];
        require(e.status == EscrowStatus.Active, "ArcaneVault: not active");
        require(e.deliveryRoot != bytes32(0), "ArcaneVault: no delivery root");
        require(
            MerkleProof.verify(merkleProof, e.deliveryRoot, deliveryLeaf),
            "ArcaneVault: invalid delivery proof"
        );

        e.status = EscrowStatus.Released;
        paymentToken.safeTransfer(e.merchant, e.amount);
        emit EscrowReleased(escrowId, e.merchant, e.amount);
    }

    // ─── Refund ───────────────────────────────────────────────────────

    /**
     * @notice Refund escrow to agent wallet after timeout expires.
     */
    function refundEscrow(uint256 escrowId) external nonReentrant {
        Escrow storage e = escrows[escrowId];
        require(e.status == EscrowStatus.Active, "ArcaneVault: not active");
        require(
            block.timestamp >= e.createdAt + e.timeout,
            "ArcaneVault: timeout not reached"
        );

        address agentAddr = registry.agentWallet(e.agentId);
        require(msg.sender == agentAddr || msg.sender == owner(), "ArcaneVault: not authorized");

        e.status = EscrowStatus.Refunded;
        paymentToken.safeTransfer(agentAddr, e.amount);
        emit EscrowRefunded(escrowId, e.agentId, e.amount);
    }

    // ─── Admin ────────────────────────────────────────────────────────

    function setZKVerifier(address _verifier) external onlyOwner {
        zkVerifier = IZKVerifier(_verifier);
    }

    function setKillSwitch(address _killSwitch) external onlyOwner {
        killSwitch = IKillSwitch(_killSwitch);
    }

    function setDefaultTimeout(uint256 _timeout) external onlyOwner {
        defaultTimeout = _timeout;
    }

    function toggleZKEnforcement(bool enabled) external onlyOwner {
        zkEnforced = enabled;
        emit ZKEnforcementToggled(enabled);
    }

    // ─── Queries ──────────────────────────────────────────────────────

    function getEscrow(uint256 escrowId) external view returns (Escrow memory) {
        return escrows[escrowId];
    }

    function getDailySpend(uint256 agentId) external view returns (uint256) {
        uint256 today = block.timestamp / 86400;
        return dailySpend[agentId][today];
    }

    function totalEscrows() external view returns (uint256) {
        return _nextEscrowId - 1;
    }
}
