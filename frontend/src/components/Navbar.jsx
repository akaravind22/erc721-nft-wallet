import React from "react";

/**
 * Top navigation bar for DecodeLabs NFT Studio.
 * Displays brand logo, page tabs (Home, Mint NFT, My NFTs), network indicator, and wallet button.
 */
function Navbar({
  activeTab,
  setActiveTab,
  walletAddress,
  isOwner,
  isSupportedNetwork,
  onConnectClick,
}) {
  const shortAddress = walletAddress
    ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
    : null;

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button
          type="button"
          className="brand"
          onClick={() => setActiveTab("home")}
        >
          <span className="brand-icon" aria-hidden="true">
            ◆
          </span>
          <span className="brand-text">
            <strong>DecodeLabs</strong> NFT Studio
          </span>
        </button>

        <nav className="nav-links" aria-label="Main navigation">
          <button
            type="button"
            className={`nav-link ${activeTab === "home" ? "active" : ""}`}
            onClick={() => setActiveTab("home")}
          >
            Home
          </button>
          <button
            type="button"
            className={`nav-link ${activeTab === "mint" ? "active" : ""}`}
            onClick={() => setActiveTab("mint")}
          >
            Mint NFT
          </button>
          <button
            type="button"
            className={`nav-link ${activeTab === "gallery" ? "active" : ""}`}
            onClick={() => setActiveTab("gallery")}
          >
            My NFTs
          </button>
        </nav>

        <div className="nav-actions">
          {walletAddress ? (
            <div className="wallet-pill">
              <span
                className={`status-dot ${
                  isSupportedNetwork ? "online" : "warning"
                }`}
                title={
                  isSupportedNetwork
                    ? "Connected to Hardhat Local (31337)"
                    : "Wrong Network"
                }
              />
              <span className="mono-address" title={walletAddress}>
                {shortAddress}
              </span>
              {isOwner && <span className="owner-badge">Owner</span>}
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onConnectClick}
            >
              Connect Wallet
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
