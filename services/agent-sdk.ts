import { ethers, Contract, Signer } from "ethers";
import { ChannelManager, OffChainPayment } from "./channel-manager";
import { buildDeliveryTree, Delivery, MerkleResult, getProof, getLeafHash } from "./merkle";

/**
 * Arcane Agent SDK
 *
 * High-level client library for AI agents to interact with the
 * Arcane Protocol. Wraps contract calls, ZK proof generation,
 * Merkle tree operations, and payment channel management.
 */

// ─── ABI Fragments (minimal for SDK) ─────────────────────────

const VAULT_ABI = [
    "function depositToEscrow(uint256 agentId, address merchant, uint256 amount, bytes32 serviceHash) returns (uint256)",
    "function releaseEscrow(uint256 escrowId, bytes32[] merkleProof, bytes32 deliveryLeaf)",
    "function refundEscrow(uint256 escrowId)",
    "function submitDeliveryRoot(uint256 escrowId, bytes32 merkleRoot)",
    "function getEscrow(uint256 escrowId) view returns (tuple(uint256 agentId, address merchant, uint256 amount, bytes32 serviceHash, bytes32 deliveryRoot, uint8 status, uint256 createdAt, uint256 timeout))",
    "function getDailySpend(uint256 agentId) view returns (uint256)",
    "function totalEscrows() view returns (uint256)",
    "event EscrowCreated(uint256 indexed escrowId, uint256 indexed agentId, address merchant, uint256 amount)",
    "event EscrowReleased(uint256 indexed escrowId, address merchant, uint256 amount)",
];

const REGISTRY_ABI = [
    "function getAgent(uint256 agentId) view returns (tuple(address wallet, string name, string description, bool active, uint256 registeredAt))",
    "function isActive(uint256 agentId) view returns (bool)",
    "function agentWallet(uint256 agentId) view returns (address)",
    "function totalAgents() view returns (uint256)",
];

const KILL_SWITCH_ABI = [
    "function isRevoked(uint256 agentId) view returns (bool)",
    "function revokeAgent(uint256 agentId)",
    "function restoreAgent(uint256 agentId)",
];

const CHANNEL_ABI = [
    "function openChannel(uint256 agentId, address recipient, uint256 deposit) returns (uint256)",
    "function requestClose(uint256 channelId, uint256 amount, uint256 nonce, bytes signature)",
    "function finalizeClose(uint256 channelId)",
    "function batchSettle(uint256[] channelIds, uint256[] amounts, uint256[] nonces, bytes[] signatures)",
];

const ERC20_ABI = [
    "function approve(address spender, uint256 amount) returns (bool)",
    "function balanceOf(address account) view returns (uint256)",
    "function allowance(address owner, address spender) view returns (uint256)",
];

// ─── Agent SDK ────────────────────────────────────────────────

export class ArcaneAgent {
    public readonly agentId: number;
    public readonly signer: Signer;

    private vault: Contract;
    private registry: Contract;
    private killSwitch: Contract;
    private channel: Contract;
    private token: Contract;
    private channelManager: ChannelManager;

    constructor(
        agentId: number,
        signer: Signer,
        addresses: {
            vault: string;
            registry: string;
            killSwitch: string;
            channel: string;
            token: string;
        }
    ) {
        this.agentId = agentId;
        this.signer = signer;

        this.vault = new Contract(addresses.vault, VAULT_ABI, signer);
        this.registry = new Contract(addresses.registry, REGISTRY_ABI, signer);
        this.killSwitch = new Contract(addresses.killSwitch, KILL_SWITCH_ABI, signer);
        this.channel = new Contract(addresses.channel, CHANNEL_ABI, signer);
        this.token = new Contract(addresses.token, ERC20_ABI, signer);
        this.channelManager = new ChannelManager();
    }

    // ── Identity ────────────────────────────────────────────────

    async getAgentInfo() {
        return this.registry.getAgent(this.agentId);
    }

    async isActive(): Promise<boolean> {
        return this.registry.isActive(this.agentId);
    }

    async isRevoked(): Promise<boolean> {
        return this.killSwitch.isRevoked(this.agentId);
    }

    // ── Escrow Operations ──────────────────────────────────────

    /**
     * Request a service by depositing to escrow.
     */
    async requestService(
        merchant: string,
        serviceHash: string,
        amount: bigint
    ): Promise<bigint> {
        // Approve vault to spend tokens
        const vaultAddr = await this.vault.getAddress();
        const allowance = await this.token.allowance(await this.signer.getAddress(), vaultAddr);
        if (allowance < amount) {
            const approveTx = await this.token.approve(vaultAddr, amount);
            await approveTx.wait();
        }

        // Deposit to escrow
        const tx = await this.vault.depositToEscrow(
            this.agentId,
            merchant,
            amount,
            serviceHash
        );
        const receipt = await tx.wait();

        // Extract escrowId from event
        const event = receipt.logs.find(
            (log: any) => log.fragment?.name === "EscrowCreated"
        );
        return event ? event.args[0] : 0n;
    }

    /**
     * Confirm delivery and release escrow funds to merchant.
     */
    async confirmDelivery(
        escrowId: number,
        deliveries: Delivery[]
    ): Promise<void> {
        // Build Merkle tree from delivery batch
        const result = buildDeliveryTree(deliveries);

        // Submit root on-chain (merchant would typically do this)
        const rootTx = await this.vault.submitDeliveryRoot(escrowId, result.root);
        await rootTx.wait();

        // Find the delivery matching this escrow
        const leafIndex = deliveries.findIndex(
            (d) => d.escrowId === escrowId.toString()
        );
        if (leafIndex === -1) throw new Error("Escrow not in delivery batch");

        // Release with proof
        const proof = getProof(result, leafIndex);
        const leafHash = getLeafHash(result, leafIndex);
        const releaseTx = await this.vault.releaseEscrow(escrowId, proof, leafHash);
        await releaseTx.wait();
    }

    async getEscrow(escrowId: number) {
        return this.vault.getEscrow(escrowId);
    }

    async getDailySpend(): Promise<bigint> {
        return this.vault.getDailySpend(this.agentId);
    }

    // ── Payment Channel Operations ─────────────────────────────

    /**
     * Open a fast payment channel.
     */
    async openFastChannel(
        recipient: string,
        deposit: bigint
    ): Promise<number> {
        // Approve channel contract
        const channelAddr = await this.channel.getAddress();
        const approveTx = await this.token.approve(channelAddr, deposit);
        await approveTx.wait();

        const tx = await this.channel.openChannel(this.agentId, recipient, deposit);
        const receipt = await tx.wait();

        const event = receipt.logs.find(
            (log: any) => log.fragment?.name === "ChannelOpened"
        );
        const channelId = event ? Number(event.args[0]) : 0;

        // Register in off-chain manager
        this.channelManager.registerChannel(
            channelId,
            await this.signer.getAddress(),
            recipient,
            deposit
        );

        return channelId;
    }

    /**
     * Send an off-chain payment through a channel.
     */
    async sendChannelPayment(
        channelId: number,
        amount: bigint
    ): Promise<OffChainPayment> {
        return this.channelManager.signPayment(channelId, amount, this.signer);
    }

    // ── Token ──────────────────────────────────────────────────

    async getBalance(): Promise<bigint> {
        return this.token.balanceOf(await this.signer.getAddress());
    }
}
