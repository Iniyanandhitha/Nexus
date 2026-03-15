"use client";

import { useEffect, useState } from "react";
import { useWeb3 } from "../app/context/Web3Context";
import addresses from "../public/deployed-addresses.json";

export default function AgentCard() {
    const { contracts, isConnected } = useWeb3();
    const [agent, setAgent] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const fetchAgent = async () => {
        if (contracts.registry) {
            try {
                // Fetch Agent #1 (registered by deploy script)
                const info = await contracts.registry.getAgent(1);
                setAgent({
                    id: "1",
                    name: info.name,
                    description: info.description,
                    wallet: `${info.wallet.substring(0, 8)}...${info.wallet.substring(38)}`,
                    registry: `${addresses.AgentRegistry.substring(0, 6)}...${addresses.AgentRegistry.substring(38)}`,
                    active: info.active
                });
            } catch (err) {
                console.error("Error fetching agent:", err);
            } finally {
                setLoading(false);
            }
        }
    };

    useEffect(() => {
        if (isConnected) {
            fetchAgent();
        }
    }, [isConnected, contracts.registry]);

    if (!isConnected) {
        return (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                Connect wallet to view agent identity
            </div>
        );
    }

    if (loading) {
        return <div className="pulse" style={{ height: '200px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)' }}></div>;
    }

    if (!agent) return null;

    return (
        <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '24px' }}>
                <div style={{
                    width: '64px',
                    height: '64px',
                    background: 'var(--grad-purple)',
                    borderRadius: 'var(--radius-md)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '28px',
                    boxShadow: '0 0 20px rgba(190, 102, 255, 0.3)'
                }}>
                    ⌬
                </div>
                <div>
                    <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#fff' }}>Agent #{agent.id}</h4>
                    <span className={`badge-arcane ${agent.active ? 'badge-green' : 'badge-red'}`}>
                        {agent.active ? 'NODE_OPERATIONAL' : 'NODE_INACTIVE'}
                    </span>
                </div>
            </div>

            <div style={{ display: 'grid', gap: '16px' }}>
                <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '1px' }}>Name</label>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{agent.name}</div>
                </div>
                <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '1px' }}>Wallet Address</label>
                    <div style={{ fontSize: '13px', fontFamily: 'JetBrains Mono', color: 'var(--neon-purple)' }}>{agent.wallet}</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '1px' }}>Registry</label>
                        <div style={{ fontSize: '13px', fontFamily: 'JetBrains Mono' }}>{agent.registry}</div>
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '1px' }}>Uptime</label>
                        <div style={{ fontSize: '13px', color: 'var(--text-primary)' }}>99.98%</div>
                    </div>
                </div>
            </div>
        </div>
    );
}
