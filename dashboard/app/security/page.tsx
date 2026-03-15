"use client";

import KillSwitch from "../../components/KillSwitch";
import SpendingConfig from "../../components/SpendingConfig";

export default function SecurityPage() {
    return (
        <div className="fade-in">
            <header className="page-header" style={{ marginBottom: '40px' }}>
                <h2 className="page-title">
                    Security Center
                    <span>PROTOCOL_SHIELD</span>
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
                    Configure safety parameters and emergency mechanisms for the Arcane Protocol. Protect your assets with ZK-verified guardrails.
                </p>
            </header>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 450px', gap: '32px' }}>
                <div style={{ display: 'grid', gap: '32px' }}>
                    {/* ── ZK Spending Guardrails ────────────────────────── */}
                    <div className="glass-card">
                        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>ZK Spending Guardrails</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '32px' }}>
                            Set a daily spending limit enforced by Zero-Knowledge proofs. Agents cannot exceed this limit without a new proof being generated and verified by the vault.
                        </p>
                        <SpendingConfig />
                    </div>

                    <div className="glass-card">
                        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px' }}>Network Permissions</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '32px' }}>
                            View and manage active permissions for protocol modules.
                        </p>
                        <div className="arcane-table-wrap">
                            <table className="arcane-table">
                                <thead>
                                    <tr>
                                        <th>Module</th>
                                        <th>Permission</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>ArcaneVault</td>
                                        <td>Deposit / Release</td>
                                        <td><span className="badge-arcane badge-green">Authorized</span></td>
                                    </tr>
                                    <tr>
                                        <td>PaymentChannel</td>
                                        <td>Settle</td>
                                        <td><span className="badge-arcane badge-green">Authorized</span></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* ── Kill Switch Sidebar ────────────────────────────── */}
                <div style={{ display: 'grid', gap: '32px' }}>
                    <div className="glass-card" style={{ border: '1px solid rgba(255, 75, 75, 0.2)' }}>
                        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px', color: 'var(--neon-red)' }}>Emergency Revocation</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '32px' }}>
                            In case of suspicious behavior or logic failure, trigger the global Kill Switch to instantly freeze all agent permissions across the protocol.
                        </p>
                        <div style={{ display: 'flex', justifyContent: 'center', padding: '20px' }}>
                            <KillSwitch />
                        </div>
                    </div>

                    <div className="glass-card">
                        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px' }}>Audit Log</h3>
                        <ul style={{ listStyle: 'none' }}>
                            {[
                                { time: '10m ago', event: 'Spending limit updated', user: 'self' },
                                { time: '2h ago', event: 'Agent wallet verified', user: 'system' },
                                { time: '1d ago', event: 'Vault initialized', user: 'admin' }
                            ].map((log, i) => (
                                <li key={i} style={{ padding: '12px 0', borderBottom: i < 2 ? '1px solid var(--border-glass)' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <div style={{ fontSize: '13px', fontWeight: 600 }}>{log.event}</div>
                                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>by {log.user}</div>
                                    </div>
                                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono' }}>{log.time}</div>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}
