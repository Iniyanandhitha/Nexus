"use client";

import { useState } from "react";
import TransactionFeed from "../../components/TransactionFeed";

export default function TransactionsPage() {
    const [filter, setFilter] = useState("all");

    return (
        <div className="fade-in">
            <header className="page-header" style={{ marginBottom: '40px' }}>
                <h2 className="page-title">
                    Transaction Ledger
                    <span>LIVE_FEED</span>
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
                    Comprehensive record of all ZK-escrow deposits, releases, and off-chain channel settlements.
                </p>
            </header>

            <div className="glass-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <button
                            onClick={() => setFilter("all")}
                            className={`btn-arcane ${filter === "all" ? "btn-primary" : "btn-outline"}`}
                            style={{ padding: '8px 16px', fontSize: '13px' }}
                        >
                            All Types
                        </button>
                        <button
                            onClick={() => setFilter("active")}
                            className={`btn-arcane ${filter === "active" ? "btn-primary" : "btn-outline"}`}
                            style={{ padding: '8px 16px', fontSize: '13px' }}
                        >
                            Active
                        </button>
                        <button
                            onClick={() => setFilter("released")}
                            className={`btn-arcane ${filter === "released" ? "btn-primary" : "btn-outline"}`}
                            style={{ padding: '8px 16px', fontSize: '13px' }}
                        >
                            Released
                        </button>
                    </div>
                </div>

                <TransactionFeed filterType={filter} />

                <div style={{ marginTop: '32px', display: 'flex', justifyContent: 'center' }}>
                    <button className="btn-arcane btn-outline">Load More Transactions</button>
                </div>
            </div>
        </div>
    );
}
