"use client";

import { useState, useEffect } from "react";
import { useWeb3 } from "../context/Web3Context";
import AgentCard from "../../components/AgentCard";

export default function AgentsPage() {
    const { contracts, isConnected, notify } = useWeb3();
    const [name, setName] = useState("");
    const [desc, setDesc] = useState("");
    const [wallet, setWallet] = useState("");
    const [loading, setLoading] = useState(false);

    const handleRegister = async () => {
        if (!contracts.registry) return;
        if (!name || !wallet) {
            notify("Name and wallet are required", "error");
            return;
        }

        setLoading(true);
        try {
            const tx = await contracts.registry.registerAgent(wallet, name, desc);
            notify("Registration transaction submitted", "info");
            await tx.wait();
            notify("Agent registered successfully!", "success");
            setName("");
            setDesc("");
            setWallet("");
        } catch (err) {
            console.error("Agent registration failed:", err);
            notify("Registration failed", "error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fade-in">
            <header className="page-header" style={{ marginBottom: '40px' }}>
                <h2 className="page-title">
                    Identity Management
                    <span>ERC-8004</span>
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
                    Manage your AI agents registered on the Arcane Protocol. Register new identities or update existing operational parameters.
                </p>
            </header>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
                <div className="glass-card">
                    <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>Active Agents</h3>
                    <div style={{ display: 'grid', gap: '24px' }}>
                        <AgentCard />
                        <div style={{ padding: '24px', border: '1px dashed var(--border-glass)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', color: 'var(--text-muted)' }}>
                            <span style={{ fontSize: '32px' }}>+</span>
                            <p style={{ fontSize: '14px' }}>No other agents registered</p>
                        </div>
                    </div>
                </div>

                <div className="glass-card">
                    <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>Register New Agent</h3>
                    <form style={{ display: 'grid', gap: '20px' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Agent Name</label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. Arcane-X1-Research"
                                style={{ width: '100%', padding: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', color: '#fff' }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Description</label>
                            <textarea
                                value={desc}
                                onChange={(e) => setDesc(e.target.value)}
                                placeholder="Purpose of this agent..."
                                style={{ width: '100%', padding: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', color: '#fff', minHeight: '100px' }}
                            ></textarea>
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Operational Wallet</label>
                            <input
                                type="text"
                                value={wallet}
                                onChange={(e) => setWallet(e.target.value)}
                                placeholder="0x..."
                                style={{ width: '100%', padding: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', color: '#fff' }}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={handleRegister}
                            disabled={loading || !isConnected}
                            className="btn-arcane btn-primary"
                        >
                            {loading ? "Agent Mining..." : "Create Agent Identity"}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
