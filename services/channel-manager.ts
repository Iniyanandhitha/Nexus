import { ethers } from "ethers";

/**
 * Arcane Payment Channel Manager
 *
 * Handles off-chain payment state for high-speed agent transactions.
 * Agents sign payment messages off-chain; only the final state
 * settles on-chain (individually or in batches).
 */

// ─── Types ────────────────────────────────────────────────────

export interface OffChainPayment {
    channelId: number;
    amount: bigint;
    nonce: number;
    signature: string;
}

export interface ChannelState {
    channelId: number;
    sender: string;
    recipient: string;
    deposit: bigint;
    currentAmount: bigint;
    currentNonce: number;
    payments: OffChainPayment[];
}

// ─── Channel Manager ─────────────────────────────────────────

export class ChannelManager {
    private channels: Map<number, ChannelState> = new Map();

    /**
     * Register a channel after on-chain opening.
     */
    registerChannel(
        channelId: number,
        sender: string,
        recipient: string,
        deposit: bigint
    ): void {
        this.channels.set(channelId, {
            channelId,
            sender,
            recipient,
            deposit,
            currentAmount: 0n,
            currentNonce: 0,
            payments: [],
        });
    }

    /**
     * Create a signed off-chain payment message.
     * The sender signs: keccak256(channelId, amount, nonce)
     */
    async signPayment(
        channelId: number,
        amount: bigint,
        signer: ethers.Signer
    ): Promise<OffChainPayment> {
        const channel = this.channels.get(channelId);
        if (!channel) throw new Error(`Channel ${channelId} not registered`);

        if (amount > channel.deposit) {
            throw new Error("Amount exceeds channel deposit");
        }

        const nonce = channel.currentNonce + 1;

        // Hash the payment data (must match on-chain verification)
        const messageHash = ethers.solidityPackedKeccak256(
            ["uint256", "uint256", "uint256"],
            [channelId, amount, nonce]
        );

        // Sign with EIP-191 (eth_sign style — produces \x19Ethereum Signed Message:\n32...)
        const signature = await signer.signMessage(ethers.getBytes(messageHash));

        const payment: OffChainPayment = {
            channelId,
            amount,
            nonce,
            signature,
        };

        // Update local state
        channel.currentAmount = amount;
        channel.currentNonce = nonce;
        channel.payments.push(payment);

        return payment;
    }

    /**
     * Verify an off-chain payment signature.
     */
    verifyPayment(payment: OffChainPayment, expectedSender: string): boolean {
        const messageHash = ethers.solidityPackedKeccak256(
            ["uint256", "uint256", "uint256"],
            [payment.channelId, payment.amount, payment.nonce]
        );

        const recovered = ethers.verifyMessage(
            ethers.getBytes(messageHash),
            payment.signature
        );

        return recovered.toLowerCase() === expectedSender.toLowerCase();
    }

    /**
     * Get the latest payment for a channel (for on-chain settlement).
     */
    getLatestPayment(channelId: number): OffChainPayment | null {
        const channel = this.channels.get(channelId);
        if (!channel || channel.payments.length === 0) return null;
        return channel.payments[channel.payments.length - 1];
    }

    /**
     * Prepare a batch of latest payments for on-chain batch settlement.
     */
    batchPrepare(channelIds: number[]): {
        ids: number[];
        amounts: bigint[];
        nonces: number[];
        signatures: string[];
    } {
        const ids: number[] = [];
        const amounts: bigint[] = [];
        const nonces: number[] = [];
        const signatures: string[] = [];

        for (const channelId of channelIds) {
            const payment = this.getLatestPayment(channelId);
            if (!payment) continue;

            ids.push(payment.channelId);
            amounts.push(payment.amount);
            nonces.push(payment.nonce);
            signatures.push(payment.signature);
        }

        return { ids, amounts, nonces, signatures };
    }

    /**
     * Get channel state.
     */
    getChannel(channelId: number): ChannelState | undefined {
        return this.channels.get(channelId);
    }
}
