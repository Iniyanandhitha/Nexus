// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

interface IAgentRegistryKS {
    function isActive(uint256 agentId) external view returns (bool);
}

/**
 * @title KillSwitch
 * @notice Emergency revocation controller for AI agents.
 *         The human owner can instantly freeze any agent, preventing
 *         it from creating escrows, opening channels, or performing
 *         any vault operations. This is the "panic button" for the
 *         Control Tower dashboard.
 */
contract KillSwitch is Ownable {

    // ─── State ────────────────────────────────────────────────────────

    IAgentRegistryKS public immutable registry;
    mapping(uint256 => bool) private _revoked;
    mapping(uint256 => uint256) public revokedAt;  // timestamp of revocation

    // ─── Events ───────────────────────────────────────────────────────

    event AgentRevoked(uint256 indexed agentId, uint256 timestamp);
    event AgentRestored(uint256 indexed agentId, uint256 timestamp);

    // ─── Constructor ──────────────────────────────────────────────────

    constructor(address _registry) Ownable(msg.sender) {
        registry = IAgentRegistryKS(_registry);
    }

    // ─── Kill Switch Controls ─────────────────────────────────────────

    /**
     * @notice Instantly revoke an agent's permissions across all Arcane contracts.
     * @param agentId The agent to freeze.
     */
    function revokeAgent(uint256 agentId) external onlyOwner {
        require(!_revoked[agentId], "KillSwitch: already revoked");
        _revoked[agentId] = true;
        revokedAt[agentId] = block.timestamp;
        emit AgentRevoked(agentId, block.timestamp);
    }

    /**
     * @notice Restore an agent's permissions after review.
     * @param agentId The agent to restore.
     */
    function restoreAgent(uint256 agentId) external onlyOwner {
        require(_revoked[agentId], "KillSwitch: not revoked");
        _revoked[agentId] = false;
        revokedAt[agentId] = 0;
        emit AgentRestored(agentId, block.timestamp);
    }

    /**
     * @notice Batch revoke multiple agents at once (emergency).
     */
    function batchRevoke(uint256[] calldata agentIds) external onlyOwner {
        for (uint256 i = 0; i < agentIds.length; i++) {
            if (!_revoked[agentIds[i]]) {
                _revoked[agentIds[i]] = true;
                revokedAt[agentIds[i]] = block.timestamp;
                emit AgentRevoked(agentIds[i], block.timestamp);
            }
        }
    }

    // ─── Query ────────────────────────────────────────────────────────

    /**
     * @notice Check if an agent is currently revoked.
     * @dev Called by ArcaneVault and PaymentChannel before every operation.
     */
    function isRevoked(uint256 agentId) external view returns (bool) {
        return _revoked[agentId];
    }
}
