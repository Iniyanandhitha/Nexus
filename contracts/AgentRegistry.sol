// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title AgentRegistry
 * @notice ERC-8004 inspired agent identity registry — each AI agent is an ERC-721 NFT
 *         with linked wallet, name, description, and active status.
 * @dev Agent IDs start at 1 and auto-increment. Owner can register new agents
 *      and toggle their active status. Agents are transferable ERC-721 tokens.
 */
contract AgentRegistry is ERC721, Ownable {

    // ─── Types ────────────────────────────────────────────────────────
    struct AgentInfo {
        address wallet;          // Agent's operational wallet
        string  name;            // Human-readable name
        string  description;     // Purpose / capability description
        bool    active;          // Whether agent can operate
        uint256 registeredAt;    // Block timestamp of registration
    }

    // ─── State ────────────────────────────────────────────────────────
    uint256 private _nextAgentId = 1;
    mapping(uint256 => AgentInfo) private _agents;

    // ─── Events ───────────────────────────────────────────────────────
    event AgentRegistered(uint256 indexed agentId, address indexed wallet, string name);
    event AgentStatusChanged(uint256 indexed agentId, bool active);
    event AgentInfoUpdated(uint256 indexed agentId, string name, string description);

    // ─── Constructor ──────────────────────────────────────────────────
    constructor() ERC721("Arcane Agent", "AGENT") Ownable(msg.sender) {}

    // ─── Registration ─────────────────────────────────────────────────

    /**
     * @notice Register a new AI agent on-chain.
     * @param wallet  The agent's operational wallet address.
     * @param name    Human-readable agent name.
     * @param description  Agent purpose / capability text.
     * @return agentId  The newly minted agent token ID.
     */
    function registerAgent(
        address wallet,
        string calldata name,
        string calldata description
    ) external onlyOwner returns (uint256 agentId) {
        require(wallet != address(0), "AgentRegistry: zero wallet");
        require(bytes(name).length > 0, "AgentRegistry: empty name");

        agentId = _nextAgentId++;

        _agents[agentId] = AgentInfo({
            wallet: wallet,
            name: name,
            description: description,
            active: true,
            registeredAt: block.timestamp
        });

        _safeMint(msg.sender, agentId);
        emit AgentRegistered(agentId, wallet, name);
    }

    // ─── Queries ──────────────────────────────────────────────────────

    /**
     * @notice Get full metadata for an agent.
     */
    function getAgent(uint256 agentId) external view returns (AgentInfo memory) {
        require(_agentExists(agentId), "AgentRegistry: agent does not exist");
        return _agents[agentId];
    }

    /**
     * @notice Quick lookup: agent's operational wallet.
     */
    function agentWallet(uint256 agentId) external view returns (address) {
        require(_agentExists(agentId), "AgentRegistry: agent does not exist");
        return _agents[agentId].wallet;
    }

    /**
     * @notice Check if an agent is currently active.
     */
    function isActive(uint256 agentId) external view returns (bool) {
        require(_agentExists(agentId), "AgentRegistry: agent does not exist");
        return _agents[agentId].active;
    }

    /**
     * @notice Total number of registered agents.
     */
    function totalAgents() external view returns (uint256) {
        return _nextAgentId - 1;
    }

    // ─── Admin ────────────────────────────────────────────────────────

    /**
     * @notice Toggle an agent's active status.
     * @dev Only the NFT owner (agent owner) can toggle.
     */
    function setAgentStatus(uint256 agentId, bool active) external {
        require(_agentExists(agentId), "AgentRegistry: agent does not exist");
        require(ownerOf(agentId) == msg.sender, "AgentRegistry: not agent owner");

        _agents[agentId].active = active;
        emit AgentStatusChanged(agentId, active);
    }

    /**
     * @notice Update agent name and description.
     */
    function updateAgentInfo(
        uint256 agentId,
        string calldata name,
        string calldata description
    ) external {
        require(_agentExists(agentId), "AgentRegistry: agent does not exist");
        require(ownerOf(agentId) == msg.sender, "AgentRegistry: not agent owner");
        require(bytes(name).length > 0, "AgentRegistry: empty name");

        _agents[agentId].name = name;
        _agents[agentId].description = description;
        emit AgentInfoUpdated(agentId, name, description);
    }

    /**
     * @notice Update agent's operational wallet.
     */
    function updateAgentWallet(uint256 agentId, address newWallet) external {
        require(_agentExists(agentId), "AgentRegistry: agent does not exist");
        require(ownerOf(agentId) == msg.sender, "AgentRegistry: not agent owner");
        require(newWallet != address(0), "AgentRegistry: zero wallet");

        _agents[agentId].wallet = newWallet;
    }

    // ─── Internal ─────────────────────────────────────────────────────

    function _agentExists(uint256 agentId) internal view returns (bool) {
        return agentId > 0 && agentId < _nextAgentId;
    }
}
