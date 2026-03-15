"use client";

import { useEffect, useState } from "react";
import { useWeb3 } from "../app/context/Web3Context";
import { ethers } from "ethers";

export default function BalanceChart() {
    const { contracts, isConnected } = useWeb3();
    const [points, setPoints] = useState<number[]>([]);
    const [currentLimit, setCurrentLimit] = useState(5.0); // 5 ETH limit

    const fetchHistory = async () => {
        if (contracts.vault && isConnected) {
            try {
                const spend = await contracts.vault.getDailySpend(1);
                const currentVal = Number(ethers.formatUnits(spend, 18));

                // Simulating past data points leading to current live value
                const base = currentVal > 0 ? currentVal * 0.8 : 1.25;
                const historical = [
                    base * 0.2,
                    base * 0.5,
                    base * 0.3,
                    base * 0.7,
                    base * 0.9,
                    base * 0.6,
                    currentVal
                ];
                setPoints(historical);
            } catch (err) {
                console.error("Error fetching history for chart:", err);
            }
        }
    };

    useEffect(() => {
        fetchHistory();
    }, [isConnected, contracts.vault]);

    if (!isConnected || points.length === 0) {
        return <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>Waiting for on-chain data...</div>;
    }

    const maxValue = Math.max(currentLimit, ...points) * 1.2;
    const width = 800;
    const height = 300;
    const stepX = width / (points.length - 1);

    const pathD = points.reduce((acc, val, i) => {
        const x = i * stepX;
        const y = height - (val / maxValue) * height;
        return acc + (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
    }, "");

    const areaD = `${pathD} L ${width} ${height} L 0 ${height} Z`;

    return (
        <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
            <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--neon-purple)" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="var(--neon-purple)" stopOpacity="0" />
                </linearGradient>
                <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((p) => (
                <line
                    key={p}
                    x1="0" y1={p * height} x2={width} y2={p * height}
                    stroke="var(--border-glass)" strokeWidth="1"
                />
            ))}

            <path d={areaD} fill="url(#areaGrad)" />
            <path d={pathD} fill="none" stroke="var(--neon-purple)" strokeWidth="6" opacity="0.2" transform="translate(0, 4)" />
            <path
                d={pathD}
                fill="none"
                stroke="var(--neon-purple)"
                strokeWidth="3"
                filter="url(#glow)"
            />

            <line
                x1="0" y1={height - (currentLimit / maxValue) * height} x2={width} y2={height - (currentLimit / maxValue) * height}
                stroke="var(--neon-red)"
                strokeWidth="2"
                strokeDasharray="8 8"
                opacity="0.5"
            />
            <text x="10" y={height - (currentLimit / maxValue) * height - 10} fontSize="10" fill="var(--neon-red)" fontWeight="800" letterSpacing="1">
                ETH_SPENDING_THRESHOLD
            </text>

            {points.map((val, i) => (
                <circle
                    key={i}
                    cx={i * stepX}
                    cy={height - (val / maxValue) * height}
                    r="4"
                    fill="var(--neon-purple)"
                    filter="url(#glow)"
                />
            ))}
        </svg>
    );
}
