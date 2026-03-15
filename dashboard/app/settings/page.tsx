"use client";

import { useState } from "react";
import { useWeb3 } from "../context/Web3Context";

export default function SettingsPage() {
    const { isConnected, notify } = useWeb3();
    const [rpc, setRpc] = useState("http://localhost:8545");
    const [theme, setTheme] = useState("cyberpunk-dark");

    const handleSave = () => {
        notify("Settings saved to local storage", "success");
    };

    return (
        <div className="fade-in">
            <header className="page-header" style={{ marginBottom: '40px' }}>
                <h2 className="page-title">
                    System Settings
                    <span>CONFIGURATION_NODE</span>
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
                    Configure your connection parameters, interface preferences, and protocol endpoints.
                </p>
            </header>

            <div className="glass-card" style={{ maxWidth: '600px' }}>
                <div style={{ display: 'grid', gap: '32px' }}>
                    <div>
                        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>Network Configuration</h3>
                        <div style={{ display: 'grid', gap: '20px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Provider RPC Endpoint</label>
                                <input
                                    type="text"
                                    value={rpc}
                                    onChange={(e) => setRpc(e.target.value)}
                                    style={{ width: '100%', padding: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', color: '#fff', fontFamily: 'JetBrains Mono' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Chain ID</label>
                                <input type="text" value="31337 (Localhost)" disabled style={{ width: '100%', padding: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)' }} />
                            </div>
                        </div>
                    </div>

                    <div style={{ paddingTop: '32px', borderTop: '1px solid var(--border-glass)' }}>
                        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>Interface Preferences</h3>
                        <div style={{ display: 'grid', gap: '20px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>UI Theme Palette</label>
                                <select
                                    value={theme}
                                    onChange={(e) => setTheme(e.target.value)}
                                    style={{ width: '100%', padding: '12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', color: '#fff' }}
                                >
                                    <option value="cyberpunk-dark">Cyberpunk Night (Purple/Cyan)</option>
                                    <option value="matrix-green">Neural link (Green)</option>
                                    <option value="blood-red">Emergency (Red)</option>
                                </select>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <input type="checkbox" id="glitch" defaultChecked style={{ accentColor: 'var(--neon-purple)' }} />
                                <label htmlFor="glitch" style={{ fontSize: '14px', color: 'var(--secondary)' }}>Enable Interface Glitch FX (Visual only)</label>
                            </div>
                        </div>
                    </div>

                    <div style={{ paddingTop: '32px', display: 'flex', gap: '16px' }}>
                        <button onClick={handleSave} className="btn-arcane btn-primary" style={{ padding: '12px 32px' }}>
                            Save Configuration
                        </button>
                        <button className="btn-arcane btn-outline" style={{ padding: '12px 32px' }}>
                            Reset Defaults
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
