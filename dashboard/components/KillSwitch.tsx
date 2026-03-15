"use client";

import { useState, useEffect } from "react";
import { useWeb3 } from "../app/context/Web3Context";

export default function KillSwitch() {
    const { contracts, isConnected, notify } = useWeb3();
    const [revoked, setRevoked] = useState(false);
    const [clicks, setClicks] = useState(0);
    const [loading, setLoading] = useState(false);

    // Check initial state
    useEffect(() => {
        const checkStatus = async () => {
            if (contracts.killSwitch) {
                try {
                    const isRevoked = await contracts.killSwitch.isRevoked(1);
                    setRevoked(isRevoked);
                } catch (err) {
                    console.error("Error checking kill-switch status:", err);
                }
            }
        };
        if (isConnected) checkStatus();
    }, [isConnected, contracts.killSwitch]);

    const handleRevoke = async () => {
        if (clicks === 0) {
            setClicks(1);
            setTimeout(() => setClicks(0), 3000); // Reset after 3s
        } else {
            if (!contracts.killSwitch) return;
            setLoading(true);
            try {
                const tx = await contracts.killSwitch.revokeAgent(1);
                notify("Revocation transaction submitted", "info");
                await tx.wait();
                setRevoked(true);
                setClicks(0);
                notify("PROTOCOL_REVOCATION_ACTIVE", "error");
            } catch (err) {
                console.error("Revocation failed:", err);
                notify("Revocation failed", "error");
            } finally {
                setLoading(false);
            }
        }
    };

    const handleRestore = async () => {
        if (!contracts.killSwitch) return;
        setLoading(true);
        try {
            const tx = await contracts.killSwitch.restoreAgent(1);
            notify("Restoration transaction submitted", "info");
            await tx.wait();
            setRevoked(false);
            notify("Protocol safety restored", "success");
        } catch (err) {
            console.error("Restoration failed:", err);
            notify("Restoration failed", "error");
        } finally {
            setLoading(false);
        }
    };

    if (!isConnected) return null;

    return (
        <div style={{ textAlign: 'center' }}>
            <button
                onClick={revoked ? handleRestore : handleRevoke}
                disabled={loading}
                className={`btn-arcane ${revoked ? 'btn-primary' : 'btn-outline'}`}
                style={{
                    width: '180px',
                    height: '180px',
                    borderRadius: '50%',
                    flexDirection: 'column',
                    border: revoked ? 'none' : '2px solid rgba(255, 75, 75, 0.3)',
                    background: revoked ? 'var(--grad-purple)' : 'transparent',
                    color: revoked ? '#fff' : 'var(--neon-red)',
                    boxShadow: revoked ? 'var(--shadow-purple)' : '0 0 30px rgba(255, 75, 75, 0.1)',
                    transition: 'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                    opacity: loading ? 0.7 : 1,
                    cursor: loading ? 'wait' : 'pointer'
                }}
            >
                <div style={{ fontSize: '48px', marginBottom: '8px' }}>
                    {loading ? '⏳' : revoked ? '🔓' : '🔒'}
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>
                    {loading ? 'Processing' : revoked ? 'Restore' : clicks === 1 ? 'Confirm?' : 'Revoke'}
                </div>
                {!revoked && !loading && (
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '8px' }}>
                        {clicks === 1 ? 'Click again to freeze' : 'Double-click to trigger'}
                    </div>
                )}
            </button>

            <div style={{ marginTop: '24px' }}>
                <span className={`badge-arcane ${revoked ? 'badge-red' : 'badge-green'}`} style={{ border: 'none' }}>
                    {revoked ? 'GLOBAL_REVOCATION_ACTIVE' : 'PROTOCOL_SAFE'}
                </span>
            </div>
        </div>
    );
}
