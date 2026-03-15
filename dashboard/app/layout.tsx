"use client";

import "./globals.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Web3Provider, useWeb3 } from "./context/Web3Context";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { cn } from "@/lib/utils";


function ArcaneSidebar() {
    const pathname = usePathname();
    const { address, isConnected, connectWallet } = useWeb3();

    const isActive = (path: string) => pathname === path;

    return (
        <aside className="sidebar">
            <div className="logo-container">
                <div className="logo-hex">A</div>
                <div className="logo-text">
                    <h1>ARCANE</h1>
                    <span>Protocol Control</span>
                </div>
            </div>

            <nav style={{ flex: 1 }}>
                <Link
                    href="/"
                    className={`nav-link ${isActive('/') ? 'active' : ''}`}
                >
                    <span style={{ fontSize: '18px' }}>◈</span>
                    Dashboard
                </Link>
                <Link
                    href="/transactions"
                    className={`nav-link ${isActive('/transactions') ? 'active' : ''}`}
                >
                    <span style={{ fontSize: '18px' }}>⬡</span>
                    Transactions
                </Link>
                <Link
                    href="/agents"
                    className={`nav-link ${isActive('/agents') ? 'active' : ''}`}
                >
                    <span style={{ fontSize: '18px' }}>◎</span>
                    Identity
                </Link>

                <div style={{ marginTop: '32px', marginBottom: '12px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '2px', paddingLeft: '20px' }}>
                        Configuration
                    </span>
                </div>

                <Link
                    href="/security"
                    className={`nav-link ${isActive('/security') ? 'active' : ''}`}
                >
                    <span style={{ fontSize: '18px' }}>⚡</span>
                    Security
                </Link>
                <Link
                    href="/settings"
                    className={`nav-link ${isActive('/settings') ? 'active' : ''}`}
                >
                    <span style={{ fontSize: '18px' }}>⚙</span>
                    Settings
                </Link>
            </nav>

            <div style={{ marginTop: '24px' }}>
                {isConnected ? (
                    <div style={{ padding: '16px', background: 'rgba(190, 102, 255, 0.05)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(190, 102, 255, 0.2)' }}>
                        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Connected Wallet</div>
                        <div style={{ fontSize: '13px', fontFamily: 'JetBrains Mono', color: 'var(--neon-purple)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {address}
                        </div>
                    </div>
                ) : (
                    <button
                        onClick={connectWallet}
                        className="btn-arcane btn-primary"
                        style={{ width: '100%', justifyContent: 'center' }}
                    >
                        Connect Wallet
                    </button>
                )}
            </div>

            <div style={{ marginTop: '24px', padding: '24px', background: 'rgba(255,255,255,0.02)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <span className="glow-purple" style={{ width: '8px', height: '8px', background: 'var(--neon-purple)', borderRadius: '50%' }}></span>
                    <span style={{ fontSize: '13px', fontWeight: 600 }}>Hardhat Node</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: "'JetBrains Mono', monospace" }}>
                    localhost:8545
                </div>
            </div>
        </aside>
    );
}

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" className={cn("font-sans", GeistSans.variable, GeistMono.variable)}>
            <head>
                <title>Arcane Protocol — Control Tower</title>
            </head>
            <body>
                <Web3Provider>
                    <div className="arcane-grid">
                        <ArcaneSidebar />
                        <main className="content">
                            {children}
                        </main>
                    </div>
                </Web3Provider>
            </body>
        </html>
    );
}
