import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

/**
 * Arcane Merkle Tree Service
 *
 * Constructs Merkle trees for proof-of-delivery verification.
 * The merchant builds a tree from delivery records, submits the root
 * on-chain, and anyone can verify individual deliveries with a proof.
 */

// ─── Types ────────────────────────────────────────────────────

export interface Delivery {
    escrowId: string;
    merchant: string;
    serviceHash: string;
    deliveredAt: number;          // unix timestamp
    responseHash: string;         // hash of actual service response
}

export interface MerkleResult {
    root: string;
    tree: StandardMerkleTree<string[]>;
    leaves: string[][];
    proofs: Map<number, string[]>;
}

// ─── Build Tree ───────────────────────────────────────────────

/**
 * Build a Merkle tree from an array of delivery records.
 * Each leaf = [escrowId, merchant, serviceHash, deliveredAt, responseHash]
 */
export function buildDeliveryTree(deliveries: Delivery[]): MerkleResult {
    const leaves = deliveries.map((d) => [
        d.escrowId,
        d.merchant,
        d.serviceHash,
        d.deliveredAt.toString(),
        d.responseHash,
    ]);

    const tree = StandardMerkleTree.of(leaves, [
        "string",  // escrowId
        "address", // merchant
        "bytes32", // serviceHash
        "string",  // deliveredAt
        "bytes32", // responseHash
    ]);

    // Pre-compute proofs for each leaf
    const proofs = new Map<number, string[]>();
    for (const [i, _] of tree.entries()) {
        proofs.set(i, tree.getProof(i));
    }

    return {
        root: tree.root,
        tree,
        leaves,
        proofs,
    };
}

/**
 * Get the Merkle proof for a specific delivery by index.
 */
export function getProof(result: MerkleResult, leafIndex: number): string[] {
    const proof = result.proofs.get(leafIndex);
    if (!proof) throw new Error(`No proof for leaf index ${leafIndex}`);
    return proof;
}

/**
 * Get the leaf hash for a specific delivery by index.
 */
export function getLeafHash(result: MerkleResult, leafIndex: number): string {
    return result.tree.leafHash(result.leaves[leafIndex]);
}

/**
 * Verify a proof off-chain (useful for testing before on-chain submission).
 */
export function verifyProof(
    result: MerkleResult,
    leafIndex: number
): boolean {
    const proof = getProof(result, leafIndex);
    const leaf = result.leaves[leafIndex];
    return result.tree.verify(leafIndex, proof);
}

// ─── Example Usage ────────────────────────────────────────────

if (require.main === module) {
    const deliveries: Delivery[] = [
        {
            escrowId: "1",
            merchant: "0x0000000000000000000000000000000000000001",
            serviceHash: "0x" + "ab".repeat(32),
            deliveredAt: Math.floor(Date.now() / 1000),
            responseHash: "0x" + "cd".repeat(32),
        },
        {
            escrowId: "2",
            merchant: "0x0000000000000000000000000000000000000002",
            serviceHash: "0x" + "ef".repeat(32),
            deliveredAt: Math.floor(Date.now() / 1000),
            responseHash: "0x" + "12".repeat(32),
        },
    ];

    const result = buildDeliveryTree(deliveries);
    console.log("Merkle Root:", result.root);
    console.log("Proof for leaf 0:", getProof(result, 0));
    console.log("Leaf hash 0:", getLeafHash(result, 0));
    console.log("Verified:", verifyProof(result, 0));
}
