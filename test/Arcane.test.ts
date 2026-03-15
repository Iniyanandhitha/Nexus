import { expect } from "chai";
import { ethers } from "hardhat";
import { AgentRegistry, MockUSDC, KillSwitch, ArcaneVault, PaymentChannel } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("AgentRegistry", function () {
    let registry: AgentRegistry;
    let owner: HardhatEthersSigner;
    let agent1Wallet: HardhatEthersSigner;
    let other: HardhatEthersSigner;

    beforeEach(async function () {
        [owner, agent1Wallet, other] = await ethers.getSigners();
        const Factory = await ethers.getContractFactory("AgentRegistry");
        registry = (await Factory.deploy()) as unknown as AgentRegistry;
        await registry.waitForDeployment();
    });

    describe("Registration", function () {
        it("should register an agent and mint ERC-721 token", async function () {
            const tx = await registry.registerAgent(
                agent1Wallet.address,
                "Arcane AI Agent",
                "ZK-verified escrow smart-vault"
            );
            await tx.wait();

            const agent = await registry.getAgent(1);
            expect(agent.wallet).to.equal(agent1Wallet.address);
            expect(agent.name).to.equal("Arcane AI Agent");
            expect(agent.active).to.be.true;
            expect(await registry.ownerOf(1)).to.equal(owner.address);
        });

        it("should auto-increment agent IDs", async function () {
            await registry.registerAgent(agent1Wallet.address, "Agent A", "desc");
            await registry.registerAgent(other.address, "Agent B", "desc");
            expect(await registry.totalAgents()).to.equal(2);
        });

        it("should revert on zero wallet", async function () {
            await expect(
                registry.registerAgent(ethers.ZeroAddress, "Agent", "desc")
            ).to.be.revertedWith("AgentRegistry: zero wallet");
        });

        it("should revert on empty name", async function () {
            await expect(
                registry.registerAgent(agent1Wallet.address, "", "desc")
            ).to.be.revertedWith("AgentRegistry: empty name");
        });

        it("should revert if non-owner tries to register", async function () {
            await expect(
                registry.connect(other).registerAgent(agent1Wallet.address, "Agent", "desc")
            ).to.be.revertedWithCustomError(registry, "OwnableUnauthorizedAccount");
        });
    });

    describe("Queries", function () {
        beforeEach(async function () {
            await registry.registerAgent(agent1Wallet.address, "Agent #217", "Arcane agent");
        });

        it("should return agent wallet", async function () {
            expect(await registry.agentWallet(1)).to.equal(agent1Wallet.address);
        });

        it("should return active status", async function () {
            expect(await registry.isActive(1)).to.be.true;
        });

        it("should revert for non-existent agent", async function () {
            await expect(registry.getAgent(999)).to.be.revertedWith(
                "AgentRegistry: agent does not exist"
            );
        });
    });

    describe("Admin", function () {
        beforeEach(async function () {
            await registry.registerAgent(agent1Wallet.address, "Agent #217", "Arcane agent");
        });

        it("should toggle agent status", async function () {
            await registry.setAgentStatus(1, false);
            expect(await registry.isActive(1)).to.be.false;

            await registry.setAgentStatus(1, true);
            expect(await registry.isActive(1)).to.be.true;
        });

        it("should update agent info", async function () {
            await registry.updateAgentInfo(1, "New Name", "New Description");
            const agent = await registry.getAgent(1);
            expect(agent.name).to.equal("New Name");
            expect(agent.description).to.equal("New Description");
        });

        it("should revert if non-owner toggles status", async function () {
            await expect(
                registry.connect(other).setAgentStatus(1, false)
            ).to.be.revertedWith("AgentRegistry: not agent owner");
        });
    });
});

describe("KillSwitch", function () {
    let registry: AgentRegistry;
    let killSwitch: KillSwitch;
    let owner: HardhatEthersSigner;
    let other: HardhatEthersSigner;

    beforeEach(async function () {
        [owner, other] = await ethers.getSigners();
        const RegistryFactory = await ethers.getContractFactory("AgentRegistry");
        registry = (await RegistryFactory.deploy()) as unknown as AgentRegistry;
        await registry.waitForDeployment();

        const KSFactory = await ethers.getContractFactory("KillSwitch");
        killSwitch = (await KSFactory.deploy(await registry.getAddress())) as unknown as KillSwitch;
        await killSwitch.waitForDeployment();

        await registry.registerAgent(other.address, "Agent #1", "test");
    });

    it("should revoke an agent", async function () {
        await killSwitch.revokeAgent(1);
        expect(await killSwitch.isRevoked(1)).to.be.true;
    });

    it("should restore a revoked agent", async function () {
        await killSwitch.revokeAgent(1);
        await killSwitch.restoreAgent(1);
        expect(await killSwitch.isRevoked(1)).to.be.false;
    });

    it("should batch revoke", async function () {
        await registry.registerAgent(owner.address, "Agent #2", "test");
        await killSwitch.batchRevoke([1, 2]);
        expect(await killSwitch.isRevoked(1)).to.be.true;
        expect(await killSwitch.isRevoked(2)).to.be.true;
    });

    it("should revert if non-owner tries to revoke", async function () {
        await expect(
            killSwitch.connect(other).revokeAgent(1)
        ).to.be.revertedWithCustomError(killSwitch, "OwnableUnauthorizedAccount");
    });

    it("should emit AgentRevoked event", async function () {
        const tx = await killSwitch.revokeAgent(1);
        const receipt = await tx.wait();
        const block = await ethers.provider.getBlock(receipt!.blockNumber);
        await expect(tx)
            .to.emit(killSwitch, "AgentRevoked")
            .withArgs(1, block!.timestamp);
    });
});

describe("ArcaneVault", function () {
    let usdc: MockUSDC;
    let registry: AgentRegistry;
    let killSwitch: KillSwitch;
    let vault: ArcaneVault;
    let owner: HardhatEthersSigner;
    let agentWallet: HardhatEthersSigner;
    let merchant: HardhatEthersSigner;

    const AMOUNT = ethers.parseUnits("100", 6); // 100 USDC

    beforeEach(async function () {
        [owner, agentWallet, merchant] = await ethers.getSigners();

        // Deploy
        const USDCFactory = await ethers.getContractFactory("MockUSDC");
        usdc = (await USDCFactory.deploy()) as unknown as MockUSDC;
        await usdc.waitForDeployment();

        const RegistryFactory = await ethers.getContractFactory("AgentRegistry");
        registry = (await RegistryFactory.deploy()) as unknown as AgentRegistry;
        await registry.waitForDeployment();

        const KSFactory = await ethers.getContractFactory("KillSwitch");
        killSwitch = (await KSFactory.deploy(await registry.getAddress())) as unknown as KillSwitch;
        await killSwitch.waitForDeployment();

        const VaultFactory = await ethers.getContractFactory("ArcaneVault");
        vault = (await VaultFactory.deploy(
            await usdc.getAddress(),
            await registry.getAddress(),
            await killSwitch.getAddress()
        )) as unknown as ArcaneVault;
        await vault.waitForDeployment();

        // Setup: register agent with agentWallet, mint & approve USDC
        await registry.registerAgent(agentWallet.address, "Agent #217", "test");
        await usdc.mint(agentWallet.address, ethers.parseUnits("10000", 6));
        await usdc.connect(agentWallet).approve(await vault.getAddress(), ethers.MaxUint256);
    });

    describe("Deposit", function () {
        it("should create escrow on deposit", async function () {
            const serviceHash = ethers.keccak256(ethers.toUtf8Bytes("API-call-v1"));
            const tx = await vault.connect(agentWallet).depositToEscrow(
                1, merchant.address, AMOUNT, serviceHash
            );
            await tx.wait();

            const escrow = await vault.getEscrow(1);
            expect(escrow.agentId).to.equal(1);
            expect(escrow.merchant).to.equal(merchant.address);
            expect(escrow.amount).to.equal(AMOUNT);
            expect(escrow.status).to.equal(0); // Active
        });

        it("should track daily spending", async function () {
            const serviceHash = ethers.keccak256(ethers.toUtf8Bytes("service"));
            await vault.connect(agentWallet).depositToEscrow(1, merchant.address, AMOUNT, serviceHash);
            expect(await vault.getDailySpend(1)).to.equal(AMOUNT);
        });

        it("should revert if agent is revoked", async function () {
            await killSwitch.revokeAgent(1);
            const serviceHash = ethers.keccak256(ethers.toUtf8Bytes("service"));
            await expect(
                vault.connect(agentWallet).depositToEscrow(1, merchant.address, AMOUNT, serviceHash)
            ).to.be.revertedWith("ArcaneVault: agent revoked");
        });

        it("should revert if agent is inactive", async function () {
            await registry.setAgentStatus(1, false);
            const serviceHash = ethers.keccak256(ethers.toUtf8Bytes("service"));
            await expect(
                vault.connect(agentWallet).depositToEscrow(1, merchant.address, AMOUNT, serviceHash)
            ).to.be.revertedWith("ArcaneVault: agent inactive");
        });

        it("should revert if caller is not agent wallet", async function () {
            const serviceHash = ethers.keccak256(ethers.toUtf8Bytes("service"));
            await expect(
                vault.connect(owner).depositToEscrow(1, merchant.address, AMOUNT, serviceHash)
            ).to.be.revertedWith("ArcaneVault: caller is not agent wallet");
        });
    });

    describe("Merkle Release", function () {
        let escrowId: number;
        let serviceHash: string;

        beforeEach(async function () {
            serviceHash = ethers.keccak256(ethers.toUtf8Bytes("compute-task"));
            const tx = await vault.connect(agentWallet).depositToEscrow(
                1, merchant.address, AMOUNT, serviceHash
            );
            await tx.wait();
            escrowId = 1;
        });

        it("should release escrow with valid Merkle proof", async function () {
            // Build Merkle tree with delivery data
            const { StandardMerkleTree } = await import("@openzeppelin/merkle-tree");

            const deliveryData = [
                [escrowId.toString(), merchant.address, serviceHash, "1710500000", ethers.keccak256(ethers.toUtf8Bytes("response"))]
            ];
            const tree = StandardMerkleTree.of(deliveryData, ["string", "address", "bytes32", "string", "bytes32"]);

            // Submit root
            await vault.connect(merchant).submitDeliveryRoot(escrowId, tree.root);

            // Release with proof
            const proof = tree.getProof(0);
            const leaf = tree.leafHash(deliveryData[0]);

            const merchantBalBefore = await usdc.balanceOf(merchant.address);
            await vault.releaseEscrow(escrowId, proof, leaf);
            const merchantBalAfter = await usdc.balanceOf(merchant.address);

            expect(merchantBalAfter - merchantBalBefore).to.equal(AMOUNT);

            const escrow = await vault.getEscrow(escrowId);
            expect(escrow.status).to.equal(1); // Released
        });

        it("should reject invalid Merkle proof", async function () {
            const { StandardMerkleTree } = await import("@openzeppelin/merkle-tree");

            const deliveryData = [["1", merchant.address, serviceHash, "1710500000", ethers.keccak256(ethers.toUtf8Bytes("response"))]];
            const tree = StandardMerkleTree.of(deliveryData, ["string", "address", "bytes32", "string", "bytes32"]);

            await vault.connect(merchant).submitDeliveryRoot(escrowId, tree.root);

            // Use wrong leaf
            const wrongLeaf = ethers.keccak256(ethers.toUtf8Bytes("wrong"));
            const proof = tree.getProof(0);

            await expect(
                vault.releaseEscrow(escrowId, proof, wrongLeaf)
            ).to.be.revertedWith("ArcaneVault: invalid delivery proof");
        });
    });

    describe("Refund", function () {
        it("should refund after timeout", async function () {
            const serviceHash = ethers.keccak256(ethers.toUtf8Bytes("service"));
            await vault.connect(agentWallet).depositToEscrow(1, merchant.address, AMOUNT, serviceHash);

            // Fast-forward 7 days
            await ethers.provider.send("evm_increaseTime", [7 * 24 * 60 * 60]);
            await ethers.provider.send("evm_mine", []);

            const balBefore = await usdc.balanceOf(agentWallet.address);
            await vault.connect(agentWallet).refundEscrow(1);
            const balAfter = await usdc.balanceOf(agentWallet.address);

            expect(balAfter - balBefore).to.equal(AMOUNT);
        });

        it("should revert if timeout not reached", async function () {
            const serviceHash = ethers.keccak256(ethers.toUtf8Bytes("service"));
            await vault.connect(agentWallet).depositToEscrow(1, merchant.address, AMOUNT, serviceHash);

            await expect(
                vault.connect(agentWallet).refundEscrow(1)
            ).to.be.revertedWith("ArcaneVault: timeout not reached");
        });
    });
});

describe("PaymentChannel", function () {
    let usdc: MockUSDC;
    let killSwitch: KillSwitch;
    let channel: PaymentChannel;
    let owner: HardhatEthersSigner;
    let sender: HardhatEthersSigner;
    let recipient: HardhatEthersSigner;

    const DEPOSIT = ethers.parseUnits("1000", 6);

    beforeEach(async function () {
        [owner, sender, recipient] = await ethers.getSigners();

        const USDCFactory = await ethers.getContractFactory("MockUSDC");
        usdc = (await USDCFactory.deploy()) as unknown as MockUSDC;
        await usdc.waitForDeployment();

        const RegistryFactory = await ethers.getContractFactory("AgentRegistry");
        const registry: AgentRegistry = (await RegistryFactory.deploy()) as unknown as AgentRegistry;
        await registry.waitForDeployment();

        const KSFactory = await ethers.getContractFactory("KillSwitch");
        killSwitch = (await KSFactory.deploy(await registry.getAddress())) as unknown as KillSwitch;
        await killSwitch.waitForDeployment();

        const ChannelFactory = await ethers.getContractFactory("PaymentChannel");
        channel = (await ChannelFactory.deploy(
            await usdc.getAddress(),
            await killSwitch.getAddress()
        )) as unknown as PaymentChannel;
        await channel.waitForDeployment();

        await registry.registerAgent(sender.address, "Agent", "test");
        await usdc.mint(sender.address, ethers.parseUnits("100000", 6));
        await usdc.connect(sender).approve(await channel.getAddress(), ethers.MaxUint256);
    });

    describe("Open & Close", function () {
        it("should open a channel", async function () {
            const tx = await channel.connect(sender).openChannel(1, recipient.address, DEPOSIT);
            await tx.wait();

            const ch = await channel.channels(1);
            expect(ch.sender).to.equal(sender.address);
            expect(ch.recipient).to.equal(recipient.address);
            expect(ch.deposit).to.equal(DEPOSIT);
            expect(ch.status).to.equal(0); // Open
        });

        it("should close channel with signed payment", async function () {
            await channel.connect(sender).openChannel(1, recipient.address, DEPOSIT);

            const amount = ethers.parseUnits("500", 6);
            const nonce = 1;

            // Sender signs the payment
            const messageHash = ethers.solidityPackedKeccak256(
                ["uint256", "uint256", "uint256"],
                [1, amount, nonce]
            );
            const signature = await sender.signMessage(ethers.getBytes(messageHash));

            // Recipient requests close
            await channel.connect(recipient).requestClose(1, amount, nonce, signature);

            const ch = await channel.channels(1);
            expect(ch.status).to.equal(1); // PendingClose

            // Fast-forward past challenge period
            await ethers.provider.send("evm_increaseTime", [3600]);
            await ethers.provider.send("evm_mine", []);

            // Finalize
            const recipBalBefore = await usdc.balanceOf(recipient.address);
            await channel.finalizeClose(1);
            const recipBalAfter = await usdc.balanceOf(recipient.address);

            expect(recipBalAfter - recipBalBefore).to.equal(amount);
        });

        it("should handle dispute with higher nonce", async function () {
            await channel.connect(sender).openChannel(1, recipient.address, DEPOSIT);

            const amount1 = ethers.parseUnits("300", 6);
            const amount2 = ethers.parseUnits("700", 6);

            // First close request
            const hash1 = ethers.solidityPackedKeccak256(["uint256", "uint256", "uint256"], [1, amount1, 1]);
            const sig1 = await sender.signMessage(ethers.getBytes(hash1));
            await channel.connect(recipient).requestClose(1, amount1, 1, sig1);

            // Challenge with higher nonce
            const hash2 = ethers.solidityPackedKeccak256(["uint256", "uint256", "uint256"], [1, amount2, 2]);
            const sig2 = await sender.signMessage(ethers.getBytes(hash2));
            await channel.connect(sender).challengeClose(1, amount2, 2, sig2);

            const ch = await channel.channels(1);
            expect(ch.claimedAmount).to.equal(amount2);
            expect(ch.nonce).to.equal(2);
        });
    });

    describe("Batch Settlement", function () {
        it("should settle multiple channels in one tx", async function () {
            // Open 3 channels
            await channel.connect(sender).openChannel(1, recipient.address, DEPOSIT);
            await channel.connect(sender).openChannel(1, recipient.address, DEPOSIT);
            await channel.connect(sender).openChannel(1, recipient.address, DEPOSIT);

            const amounts = [
                ethers.parseUnits("100", 6),
                ethers.parseUnits("200", 6),
                ethers.parseUnits("300", 6),
            ];

            const signatures = [];
            for (let i = 0; i < 3; i++) {
                const hash = ethers.solidityPackedKeccak256(
                    ["uint256", "uint256", "uint256"],
                    [i + 1, amounts[i], 1]
                );
                signatures.push(await sender.signMessage(ethers.getBytes(hash)));
            }

            const recipBalBefore = await usdc.balanceOf(recipient.address);
            await channel.connect(sender).batchSettle(
                [1, 2, 3],
                amounts,
                [1, 1, 1],
                signatures
            );
            const recipBalAfter = await usdc.balanceOf(recipient.address);

            // Total: 100 + 200 + 300 = 600 USDC
            expect(recipBalAfter - recipBalBefore).to.equal(ethers.parseUnits("600", 6));
        });
    });
});

// ─── Helper ───────────────────────────────────────────────────

async function getBlockTimestamp(): Promise<number> {
    const block = await ethers.provider.getBlock("latest");
    return block!.timestamp;
}
