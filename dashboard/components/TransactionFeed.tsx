"use client";

import { useEffect, useState } from "react";
import { useWeb3 } from "../app/context/Web3Context";
import { ethers } from "ethers";

interface Transaction {
    id: string;
    type: string;
    service: string;
    merchant: string;
    amount: string;
    status: string;
    time: string;
}

export default function TransactionFeed({ filterType = "all" }: { filterType?: string }) {
    const { contracts, isConnected, provider } = useWeb3();
    const [txs, setTxs] = useState<Transaction[]>([]);
    const [filteredTxs, setFilteredTxs] = useState<Transaction[]>([]);

    useEffect(() => {
        if (filterType === "all") {
            setFilteredTxs(txs);
        } else {
            setFilteredTxs(txs.filter(tx => tx.status.toLowerCase() === filterType.toLowerCase()));
        }
    }, [txs, filterType]);

    useEffect(() => {
        const vault = contracts.vault;
        if (!vault || !isConnected || !provider) return;

        const fetchPastEvents = async () => {
            try {
                const filter = vault.filters.EscrowCreated();
                const events = await vault.queryFilter(filter, -1000);

                const formatted = await Promise.all(events.map(async (event: any) => {
                    const block = await event.getBlock();
                    const args = event.args;
                    return {
                        id: args.escrowId.toString(),
                        type: "Escrow Deposit",
                        service: "AI Service",
                        merchant: `${args.merchant.substring(0, 8)}...`,
                        amount: ethers.formatUnits(args.amount, 18), // ETH 18 decimals
                        status: "Active",
                        time: new Date(block.timestamp * 1000).toLocaleTimeString()
                    };
                }));

                setTxs(formatted.reverse());
            } catch (err) {
                console.error("Error fetching past events:", err);
            }
        };

        fetchPastEvents();

        vault.on("EscrowCreated", async (escrowId, agentId, merchant, amount, event) => {
            const block = await event.getBlock();
            const newTx = {
                id: escrowId.toString(),
                type: "Escrow Deposit",
                service: "AI Service",
                merchant: `${merchant.substring(0, 8)}...`,
                amount: ethers.formatUnits(amount, 18), // ETH 18 decimals
                status: "Active",
                time: new Date(block.timestamp * 1000).toLocaleTimeString()
            };
            setTxs(prev => [newTx, ...prev]);
        });

        return () => {
            vault.removeAllListeners("EscrowCreated");
        };
    }, [isConnected, contracts.vault, provider]);

    if (!isConnected) {
        return <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>Connect wallet to view live activity</div>;
    }

    return (
        <div className="arcane-table-wrap">
            <table className="arcane-table">
                <thead>
                    <tr>
                        <th>Transaction Type</th>
                        <th>Service / Context</th>
                        <th>Amount (ETH)</th>
                        <th>Status</th>
                        <th>Time</th>
                    </tr>
                </thead>
                <tbody>
                    {filteredTxs.length === 0 ? (
                        <tr>
                            <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                                No transactions match current filter
                            </td>
                        </tr>
                    ) : (
                        filteredTxs.map((tx) => (
                            <tr key={tx.id}>
                                <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <span style={{
                                            width: '32px',
                                            height: '32px',
                                            background: 'rgba(190, 102, 255, 0.1)',
                                            borderRadius: '8px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontSize: '14px'
                                        }}>
                                            ↘
                                        </span>
                                        <span style={{ fontWeight: 700 }}>{tx.type}</span>
                                    </div>
                                </td>
                                <td>
                                    <div>
                                        <div style={{ fontSize: '14px', fontWeight: 600 }}>{tx.service}</div>
                                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono' }}>{tx.merchant}</div>
                                    </div>
                                </td>
                                <td style={{ fontWeight: 700, fontFamily: 'JetBrains Mono' }}>
                                    {tx.amount}
                                </td>
                                <td>
                                    <span className="badge-arcane badge-purple">
                                        {tx.status}
                                    </span>
                                </td>
                                <td style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                                    {tx.time}
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
}
