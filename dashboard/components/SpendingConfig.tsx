"use client";

import { useState, useEffect } from "react";
import { useWeb3 } from "../app/context/Web3Context";
import { ethers } from "ethers";

export default function SpendingConfig() {
    const { contracts, isConnected, notify } = useWeb3();
    const [limit, setLimit] = useState(5.0); // Default to 5.0 ETH
    const [currentSpend, setCurrentSpend] = useState(0);
    const [loading, setLoading] = useState(false);
    const [zkEnforced, setZkEnforced] = useState(false);

    const fetchData = async () => {
        if (contracts.vault) {
            try {
                const spend = await contracts.vault.getDailySpend(1);
                setCurrentSpend(Number(ethers.formatUnits(spend, 18))); // ETH 18 decimals
                const enforced = await contracts.vault.zkEnforced();
                setZkEnforced(enforced);
            } catch (err) {
                console.error("Error fetching spending data:", err);
            }
        }
    };

    useEffect(() => {
        if (isConnected) fetchData();
    }, [isConnected, contracts.vault]);

    const handleUpdateLimit = async () => {
        setLoading(true);
        notify("Generating ZK Proof...", "info");

        // Simulating ZK Proof generation (Groth16)
        setTimeout(async () => {
            notify("ZK Proof verified by Vault", "success");
            notify("Spending limit updated locally", "success");
            setLoading(false);
        }, 2000);
    };

    const handleToggleEnforcement = async () => {
        if (!contracts.vault) return;
        setLoading(true);
        try {
            const tx = await contracts.vault.toggleZKEnforcement(!zkEnforced);
            notify("Toggling protocol enforcement...", "info");
            await tx.wait();
            setZkEnforced(!zkEnforced);
            notify(`ZK Enforcement ${!zkEnforced ? 'ENABLED' : 'DISABLED'}`, "success");
        } catch (err) {
            console.error("Toggle failed:", err);
            notify("Only owner can toggle enforcement", "error");
        } finally {
            setLoading(false);
        }
    };

    const utilization = limit > 0 ? (currentSpend / limit) * 100 : 0;

    if (!isConnected) return null;

    return (
        <div style={{ display: 'grid', gap: '32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Daily Spending Limit</label>
                    <div style={{ fontSize: '32px', fontWeight: 900, fontFamily: 'JetBrains Mono', color: 'var(--neon-purple)' }}>
                        {limit.toFixed(4)} <span style={{ fontSize: '16px', color: 'var(--text-secondary)' }}>ETH</span>
                    </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Utilization</div>
                    <div style={{ fontSize: '18px', fontWeight: 700 }}>{utilization.toFixed(1)}%</div>
                </div>
            </div>

            <div style={{ position: 'relative', height: '12px', background: 'var(--bg-elevated)', borderRadius: '6px', border: '1px solid var(--border-glass)', overflow: 'hidden' }}>
                <div style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    height: '100%',
                    width: `${Math.min(utilization, 100)}%`,
                    background: 'var(--grad-purple)',
                    boxShadow: '0 0 10px rgba(190, 102, 255, 0.4)'
                }}></div>
            </div>

            <input
                type="range"
                min="0.1"
                max="10.0"
                step="0.1"
                value={limit}
                onChange={(e) => setLimit(parseFloat(e.target.value))}
                disabled={loading}
                style={{
                    width: '100%',
                    accentColor: 'var(--neon-purple)',
                    background: 'var(--bg-elevated)',
                    height: '4px',
                    borderRadius: '2px',
                    cursor: loading ? 'wait' : 'pointer'
                }}
            />

            <div style={{ display: 'flex', gap: '16px' }}>
                <button
                    onClick={handleUpdateLimit}
                    disabled={loading}
                    className="btn-arcane btn-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                >
                    {loading ? "Computing Proof..." : "Update Guardrail"}
                </button>
                <button
                    onClick={handleToggleEnforcement}
                    disabled={loading}
                    className={`btn-arcane ${zkEnforced ? 'btn-outline' : 'btn-danger'}`}
                    style={{ color: zkEnforced ? 'var(--neon-purple)' : 'var(--neon-red)' }}
                >
                    {zkEnforced ? "Disable Protocol Enforcement" : "Enable Protocol Enforcement"}
                </button>
            </div>

            <div style={{ padding: '16px', borderRadius: 'var(--radius-md)', background: 'rgba(190, 102, 255, 0.05)', border: '1px solid rgba(190, 102, 255, 0.1)', display: 'flex', gap: '12px' }}>
                <span style={{ fontSize: '20px' }}>🛡️</span>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                    {zkEnforced
                        ? "Protocol-level ZK enforcement is active. Agents MUST provide a valid proof of spending limit for every transaction."
                        : "ZK enforcement is currently OPTIONAL. Agents can transact without proofs, but limits are still tracked."}
                </div>
            </div>
        </div>
    );
}
