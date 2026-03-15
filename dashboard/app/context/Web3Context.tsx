"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { ethers } from "ethers";
import addresses from "../../public/deployed-addresses.json";

const getABI = async (contractName: string) => {
    const response = await fetch(`/abis/${contractName}.sol/${contractName}.json`);
    const data = await response.json();
    return data.abi;
};

interface Web3ContextType {
    address: string | null;
    isConnected: boolean;
    connectWallet: () => Promise<void>;
    provider: ethers.BrowserProvider | null;
    signer: ethers.JsonRpcSigner | null;
    contracts: {
        registry: ethers.Contract | null;
        vault: ethers.Contract | null;
        killSwitch: ethers.Contract | null;
        eth: ethers.Contract | null;
    };
    notify: (message: string, type?: "info" | "success" | "error") => void;
}

declare global {
    interface Window {
        ethereum?: any;
    }
}

const Web3Context = createContext<Web3ContextType>({
    address: null,
    isConnected: false,
    connectWallet: async () => { },
    provider: null,
    signer: null,
    contracts: {
        registry: null,
        vault: null,
        killSwitch: null,
        eth: null,
    },
    notify: () => { },
});

export const Web3Provider = ({ children }: { children: ReactNode }) => {
    const [address, setAddress] = useState<string | null>(null);
    const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
    const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);
    const [contracts, setContracts] = useState<Web3ContextType["contracts"]>({
        registry: null,
        vault: null,
        killSwitch: null,
        eth: null,
    });

    const [toasts, setToasts] = useState<{ id: number; message: string; type: string }[]>([]);

    const notify = (message: string, type: "info" | "success" | "error" = "info") => {
        const id = Date.now();
        setToasts((prev) => [...prev, { id, message, type }]);
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 5000);
    };

    const connectWallet = async () => {
        const eth = (window as any).ethereum;
        if (typeof eth !== "undefined") {
            try {
                const _provider = new ethers.BrowserProvider(eth);
                const _signer = await _provider.getSigner();
                const _address = await _signer.getAddress();

                setProvider(_provider);
                setSigner(_signer);
                setAddress(_address);

                // Load contracts
                const registryABI = await getABI("AgentRegistry");
                const vaultABI = await getABI("ArcaneVault");
                const ksABI = await getABI("KillSwitch");
                const ethABI = await getABI("MockETH");

                setContracts({
                    registry: new ethers.Contract((addresses as any).AgentRegistry, registryABI, _signer),
                    vault: new ethers.Contract((addresses as any).ArcaneVault, vaultABI, _signer),
                    killSwitch: new ethers.Contract((addresses as any).KillSwitch, ksABI, _signer),
                    eth: new ethers.Contract((addresses as any).MockETH, ethABI, _signer),
                });
                notify("Wallet connected successfully", "success");
            } catch (error) {
                console.error("User denied account access or error occurred:", error);
                notify("Failed to connect wallet", "error");
            }
        } else {
            alert("Please install MetaMask!");
        }
    };

    useEffect(() => {
        const eth = (window as any).ethereum;
        const checkConnection = async () => {
            if (typeof eth !== "undefined") {
                const accounts = await eth.request({ method: "eth_accounts" });
                if (accounts.length > 0) {
                    connectWallet();
                }
            }
        };
        checkConnection();

        if (eth) {
            eth.on("accountsChanged", (accounts: string[]) => {
                if (accounts.length > 0) {
                    setAddress(accounts[0]);
                    notify("Account changed", "info");
                } else {
                    setAddress(null);
                    setSigner(null);
                    notify("Wallet disconnected", "info");
                }
            });
        }
    }, []);

    return (
        <Web3Context.Provider value={{ address, isConnected: !!address, connectWallet, provider, signer, contracts, notify }}>
            {children}
            <div style={{ position: "fixed", bottom: "24px", right: "24px", zIndex: 9999, display: "grid", gap: "12px" }}>
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className="fade-in"
                        style={{
                            padding: "12px 20px",
                            background: toast.type === "success" ? "rgba(52, 211, 153, 0.95)" : toast.type === "error" ? "rgba(255, 75, 75, 0.95)" : "rgba(190, 102, 255, 0.95)",
                            color: "#fff",
                            borderRadius: "8px",
                            fontSize: "13px",
                            fontWeight: 600,
                            boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
                            backdropFilter: "blur(10px)",
                            border: "1px solid rgba(255,255,255,0.1)",
                            minWidth: "220px",
                            display: "flex",
                            alignItems: "center",
                            gap: "10px"
                        }}
                    >
                        <span style={{ fontSize: '18px' }}>{toast.type === "success" ? "✓" : toast.type === "error" ? "✕" : "ℹ"}</span>
                        {toast.message}
                    </div>
                ))}
            </div>
        </Web3Context.Provider>
    );
};

export const useWeb3 = () => useContext(Web3Context);
