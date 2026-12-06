import React from "react";
import { EXPECTED_CHAIN_ID } from "../contract";

/**
 * WalletConnect component:
 * - Detects MetaMask and connects via Ethers.js BrowserProvider.
 * - Displays connected wallet address, chain ID, owner role, and NFT balance.
 * - Shows clear alerts for missing MetaMask or unsupported networks with a switch button.
 * - Allows users to disconnect/reset the UI connection.
 */
function WalletConnect({
  hasMetaMask,
  walletAddress,
  chainId,
  isSupportedNetwork,
  isOwner,
  contractOwner,
  nftBalance,
  connecting,
  walletError,
  onConnect,
  onDisconnect,
  onSwitchNetwork,
}) {
  return (
    <section className="wallet-banner card">
      <div className="wallet-banner-left">
        <div className="wallet-title-row">
          <span className="section-tag">Wallet &amp; Network Status</span>
          {chainId !== null && (
            <span
              className={`network-badge ${
                isSupportedNetwork ? "network-ok" : "network-bad"
              }`}
            >
              {isSupportedNetwork
                ? `Hardhat Local (Chain ID: ${chainId.toString()})`
                : `Unsupported Network (Chain ID: ${chainId.toString()})`}
            </span>
          )}
        </div>

        {!hasMetaMask ? (
          <p className="wallet-status-text error-inline">
            MetaMask extension was not detected in this browser. Install MetaMask
            to connect and mint NFTs.
          </p>
        ) : walletAddress ? (
          <div className="wallet-details-grid">
            <div>
              <span className="meta-label">Connected Wallet</span>
              <p className="mono-value" title={walletAddress}>
                {walletAddress}
              </p>
            </div>
            <div>
              <span className="meta-label">Role</span>
              <p className="role-value">
                {isOwner ? (
                  <span className="badge-success">Contract Owner (Can Mint)</span>
                ) : (
                  <span className="badge-muted">
                    Standard User (Receiver / Viewer)
                  </span>
                )}
              </p>
            </div>
            <div>
              <span className="meta-label">Owned DLNFT Balance</span>
              <p className="mono-value">{nftBalance} NFT(s)</p>
            </div>
            {contractOwner && (
              <div>
                <span className="meta-label">Contract Owner Address</span>
                <p className="mono-value" title={contractOwner}>
                  {contractOwner.slice(0, 8)}...{contractOwner.slice(-6)}
                </p>
              </div>
            )}
          </div>
        ) : (
          <p className="wallet-status-text">
            Connect your MetaMask wallet on the <strong>Hardhat Local</strong>{" "}
            network (Chain ID {EXPECTED_CHAIN_ID.toString()}) to mint or manage
            ERC-721 NFTs.
          </p>
        )}

        {walletError && (
          <div className="alert alert-error" role="alert">
            {walletError}
          </div>
        )}
      </div>

      <div className="wallet-banner-actions">
        {!walletAddress ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={onConnect}
            disabled={connecting || !hasMetaMask}
          >
            {connecting ? "Connecting..." : "Connect MetaMask"}
          </button>
        ) : (
          <>
            {!isSupportedNetwork && (
              <button
                type="button"
                className="btn btn-warning"
                onClick={onSwitchNetwork}
              >
                Switch to Hardhat Local
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onDisconnect}
            >
              Disconnect UI
            </button>
          </>
        )}
      </div>
    </section>
  );
}

export default WalletConnect;
