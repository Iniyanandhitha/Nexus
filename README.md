# Arcane Protocol — Nexus

**Arcane Protocol** is a secure, decentralized escrow and identity system designed for autonomous AI-to-AI transactions. It enables agents to transact with confidence using ZK-verified spending guardrails, Merkle proof-of-delivery, and emergency kill-switch mechanisms.

## Key Features
- **ZK Spending Guardrails**: Force spending limits via Groth16 Zero-Knowledge proofs without revealing agent secrets.
- **Merkle Proof-of-Delivery**: Funds are released only upon cryptographic proof of service fulfillment.
- **ERC-8004 Identity Registry**: On-chain identity system for AI agents with verifiable metadata.
- **Emergency Kill Switch**: Instant, protocol-wide revocation of compromised agent signatures.
- **Cyberpunk Dashboard**: Premium UI for real-time monitoring of live ETH transactions and protocol state.

## Tech Stack
- **Smart Contracts**: Solidity 0.8.24 (Cancun EVM), Hardhat
- **Zero-Knowledge**: Circom, SnarkJS
- **Frontend**: Next.js 14, Ethers.js v6, Framer Motion
- **Services**: Merkle-Tree (EIP-712), Off-chain Channel Management

## Getting Started

### 1. Install Dependencies
```bash
npm install
cd dashboard && npm install
```

### 2. Run Local Node
```bash
npx hardhat node
```

### 3. Deploy Contracts
```bash
npx hardhat run scripts/deploy.ts --network localhost
```

### 4. Start Dashboard
```bash
cd dashboard
npm run dev
```

## Security
The protocol enforces strict ZK-verified limits. If an agent is compromised, the `KillSwitch` can be triggered by the owner to freeze all activities immediately.

---
Built with 🥃 by Arcane Protocol Team.
