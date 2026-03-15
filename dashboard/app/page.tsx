"use client";

import { useState, useEffect } from "react";
import { useWeb3 } from "./context/Web3Context";
import { ethers } from "ethers";
import BalanceChart from "../components/BalanceChart";
import TransactionFeed from "../components/TransactionFeed";
import AgentCard from "../components/AgentCard";

export default function Dashboard() {
    const { contracts, isConnected } = useWeb3();
    const [stats, setStats] = useState({
        tvl: "0.00",
        escrows: "0",
        zkProofs: "0"
    });

    const fetchStats = async () => {
        if (contracts.vault && contracts.eth) {
            try {
                const total = await contracts.vault.totalEscrows();
                const ethBalance = await contracts.eth.balanceOf(await contracts.vault.getAddress());

                setStats({
                    tvl: ethers.formatUnits(ethBalance, 18),
                    escrows: total.toString(),
                    zkProofs: total.toString() // Proof per escrow
                });
            } catch (err) {
                console.error("Error fetching global stats:", err);
            }
        }
    };

    useEffect(() => {
        if (isConnected) fetchStats();
    }, [isConnected, contracts.vault, contracts.eth]);

    return (
        <div className="fade-in">
            <header className="page-header" style={{ marginBottom: '40px' }}>
                <h2 className="page-title">
                    Dashboard Overview
                    <span>{isConnected ? 'LIVE_MODE' : 'SIMULATED'}</span>
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
                    Real-time monitoring of AI-to-AI transactions and ZK-verified escrow activity.
                </p>
            </header>

            {/* ── Hero Stats ────────────────────────────────────────── */}
            <div className="hero-grid">
                <div className="hero-stat">
                    <div className="label">◈ TOTAL TVL</div>
                    <div className="value">{stats.tvl} <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>ETH</span></div>
                </div>
                <div className="hero-stat">
                    <div className="label">⬡ ACTIVE ESCROWS</div>
                    <div className="value">{stats.escrows}</div>
                </div>
                <div className="hero-stat">
                    <div className="label">◎ AGENT STATUS</div>
                    <div className="value" style={{ color: isConnected ? 'var(--neon-green)' : 'var(--text-muted)', textShadow: isConnected ? '0 0 20px rgba(52, 211, 153, 0.3)' : 'none' }}>
                        {isConnected ? 'NODE_OPERATIONAL' : 'OFFLINE'}
                    </div>
                </div>
                <div className="hero-stat">
                    <div className="label">⚡ ZK PROOFS</div>
                    <div className="value" style={{ color: 'var(--neon-cyan)', textShadow: '0 0 20px rgba(0, 240, 255, 0.3)' }}>{stats.zkProofs}</div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '24px', marginBottom: '40px' }}>
                {/* ── Spending Activity ──────────────────────────────────── */}
                <div className="glass-card">
                    <div className="sweep-fx"></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                        <h3 style={{ fontSize: '18px', fontWeight: 700 }}>Spending Activity</h3>
                        <span className="badge-arcane badge-purple">Last 24 Hours</span>
                    </div>
                    <div style={{ height: '300px' }}>
                        <BalanceChart />
                    </div>
                </div>

                {/* ── Agent mini card ───────────────────────────────────── */}
                <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>Primary Agent</h3>
                        <AgentCard />
                    </div>
                    <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--border-glass)' }}>
                        <a href="/agents" className="btn-arcane btn-outline" style={{ width: '100%', justifyContent: 'center' }}>
                            Manage Identities
                        </a>
                    </div>
                </div>
            </div>

            {/* ── Transaction Preview ────────────────────────────────── */}
            <div className="glass-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: 700 }}>Recent Activity</h3>
                    <a href="/transactions" style={{ color: 'var(--neon-purple)', fontSize: '13px', fontWeight: 600, textDecoration: 'none' }}>
                        View All Transactions →
                    </a>
                </div>
                <TransactionFeed />
            </div>
        </div>
    );
}
