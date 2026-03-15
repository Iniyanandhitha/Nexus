import { ethers } from "hardhat";

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("╔══════════════════════════════════════════════════════╗");
    console.log("║   Arcane Protocol — Deployment (ETH MODE)           ║");
    console.log("╚══════════════════════════════════════════════════════╝");
    console.log(`Deployer: ${deployer.address}`);
    console.log(`Balance:  ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH\n`);

    // ── 1. Deploy MockETH ─────────────────────────────────────────
    console.log("▸ Deploying MockETH...");
    const MockETH = await ethers.getContractFactory("MockETH");
    const eth = await MockETH.deploy();
    await eth.waitForDeployment();
    const ethAddr = await eth.getAddress();
    console.log(`  ✓ MockETH:         ${ethAddr}`);

    // ── 2. Deploy AgentRegistry ───────────────────────────────────
    console.log("▸ Deploying AgentRegistry...");
    const AgentRegistry = await ethers.getContractFactory("AgentRegistry");
    const registry = await AgentRegistry.deploy();
    await registry.waitForDeployment();
    const registryAddr = await registry.getAddress();
    console.log(`  ✓ AgentRegistry:   ${registryAddr}`);

    // ── 3. Deploy KillSwitch ──────────────────────────────────────
    console.log("▸ Deploying KillSwitch...");
    const KillSwitch = await ethers.getContractFactory("KillSwitch");
    const killSwitch = await KillSwitch.deploy(registryAddr);
    await killSwitch.waitForDeployment();
    const killSwitchAddr = await killSwitch.getAddress();
    console.log(`  ✓ KillSwitch:      ${killSwitchAddr}`);

    // ── 4. Deploy ArcaneVault ─────────────────────────────────────
    console.log("▸ Deploying ArcaneVault...");
    const ArcaneVault = await ethers.getContractFactory("ArcaneVault");
    const vault = await ArcaneVault.deploy(ethAddr, registryAddr, killSwitchAddr);
    await vault.waitForDeployment();
    const vaultAddr = await vault.getAddress();
    console.log(`  ✓ ArcaneVault:     ${vaultAddr}`);

    // ── 5. Deploy PaymentChannel ──────────────────────────────────
    console.log("▸ Deploying PaymentChannel...");
    const PaymentChannel = await ethers.getContractFactory("PaymentChannel");
    const channel = await PaymentChannel.deploy(ethAddr, killSwitchAddr);
    await channel.waitForDeployment();
    const channelAddr = await channel.getAddress();
    console.log(`  ✓ PaymentChannel:  ${channelAddr}`);

    // ── 6. Register Agent #1 (Alpha-1) ────────────────────────────
    console.log("\n▸ Registering Agent #1 (Arcane-Alpha-1)...");
    const agentTx = await registry.registerAgent(
        deployer.address,
        "Arcane-Alpha-1",
        "Primary Autonomous Research & Procurement Node"
    );
    await agentTx.wait();
    console.log("  ✓ Agent #1 registered");

    // ── 7. Mint test ETH ──────────────────────────────────────────
    console.log("▸ Minting 100 ETH to deployer...");
    // 18 decimals for ETH
    const mintTx = await eth.mint(deployer.address, ethers.parseUnits("100", 18));
    await mintTx.wait();
    console.log("  ✓ 100 ETH minted\n");

    // ── Summary ───────────────────────────────────────────────────
    console.log("╔══════════════════════════════════════════════════════╗");
    console.log("║   ✓ Deployment Complete! (ETH)                      ║");
    console.log("╠══════════════════════════════════════════════════════╣");
    console.log(`║ MockETH:        ${ethAddr}  ║`);
    console.log(`║ AgentRegistry:  ${registryAddr}  ║`);
    console.log(`║ KillSwitch:     ${killSwitchAddr}  ║`);
    console.log(`║ ArcaneVault:    ${vaultAddr}  ║`);
    console.log(`║ PaymentChannel: ${channelAddr}  ║`);
    console.log("╚══════════════════════════════════════════════════════╝");

    // Write addresses to file for dashboard consumption
    const fs = await import("fs");
    const addresses = {
        MockETH: ethAddr,
        AgentRegistry: registryAddr,
        KillSwitch: killSwitchAddr,
        ArcaneVault: vaultAddr,
        PaymentChannel: channelAddr,
        deployer: deployer.address,
        chainId: 31337,
    };
    fs.writeFileSync(
        "deployed-addresses.json",
        JSON.stringify(addresses, null, 2)
    );
    console.log("\n» Addresses saved to deployed-addresses.json");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
