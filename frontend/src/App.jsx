import React, { useCallback, useEffect, useState } from "react";
import Navbar from "./components/Navbar";
import WalletConnect from "./components/WalletConnect";
import MintNFT from "./components/MintNFT";
import NFTGallery from "./components/NFTGallery";
import NFTDetails from "./components/NFTDetails";
import {
  EXPECTED_CHAIN_ID,
  connectWallet,
  getBrowserProvider,
  getConnectedAddress,
  getContractConfig,
  getContractOwner,
  getMintedTokenIds,
  getNFTBalance,
  getNFTMetadata,
  getNFTOwner,
  getTokenURI,
  switchToHardhatNetwork,
} from "./contract";

/**
 * Main application component for DecodeLabs NFT Studio.
 */
function App() {
  const [activeTab, setActiveTab] = useState("home");
  const [hasMetaMask, setHasMetaMask] = useState(false);

  const [walletAddress, setWalletAddress] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [contractOwner, setContractOwner] = useState("");
  const [nftBalance, setNftBalance] = useState("0");
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState("");

  const [nfts, setNfts] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState("");
  const [selectedNFT, setSelectedNFT] = useState(null);

  let contractInfo = {
    address: "Not deployed",
    collectionName: "DecodeLabs NFT Collection",
    collectionSymbol: "DLNFT",
  };
  try {
    contractInfo = getContractConfig();
  } catch {
    // Handled gracefully in UI
  }

  const isSupportedNetwork = chainId === EXPECTED_CHAIN_ID;
  const isOwner =
    Boolean(walletAddress) &&
    Boolean(contractOwner) &&
    walletAddress.toLowerCase() === contractOwner.toLowerCase();

  const loadBlockchainState = useCallback(async (currentAddress) => {
    setGalleryLoading(true);
    setGalleryError("");

    try {
      const ownerAddr = await getContractOwner();
      setContractOwner(ownerAddr);

      if (currentAddress) {
        const balance = await getNFTBalance(currentAddress);
        setNftBalance(balance);
      } else {
        setNftBalance("0");
      }

      const { tokenIds, txHashMap } = await getMintedTokenIds();
      const loadedNFTs = [];

      for (const tokenId of tokenIds) {
        try {
          const owner = await getNFTOwner(tokenId);
          const tokenURI = await getTokenURI(tokenId);
          let metadata = null;
          let metadataError = "";
          try {
            metadata = await getNFTMetadata(tokenURI);
          } catch (metaErr) {
            metadataError = metaErr.message;
          }

          loadedNFTs.push({
            tokenId,
            owner,
            tokenURI,
            metadata,
            metadataError,
            collectionName:
              contractInfo.collectionName || "DecodeLabs NFT Collection",
            txHash: txHashMap[tokenId] || "",
          });
        } catch {
          // Token ID from local cache might not exist if node was reset; skip cleanly
        }
      }

      setNfts(loadedNFTs);
    } catch (err) {
      setGalleryError(err.message || "Unable to read contract state.");
    } finally {
      setGalleryLoading(false);
    }
  }, [contractInfo.collectionName]);

  const syncWalletConnection = useCallback(async () => {
    if (typeof window === "undefined" || !window.ethereum) {
      setHasMetaMask(false);
      await loadBlockchainState(null);
      return;
    }

    setHasMetaMask(true);
    try {
      const provider = getBrowserProvider();
      const network = await provider.getNetwork();
      setChainId(network.chainId);

      const address = await getConnectedAddress();
      setWalletAddress(address);

      if (network.chainId === EXPECTED_CHAIN_ID) {
        setWalletError("");
        await loadBlockchainState(address);
      } else {
        setWalletError(
          `Connected to Chain ID ${network.chainId.toString()}. Please switch MetaMask to Hardhat Local (Chain ID 31337).`
        );
      }
    } catch (err) {
      setWalletError(err.message || "Failed to read MetaMask state.");
    }
  }, [loadBlockchainState]);

  useEffect(() => {
    syncWalletConnection();

    if (typeof window === "undefined" || !window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      const next = accounts && accounts.length > 0 ? accounts[0] : null;
      setWalletAddress(next);
      setWalletError("");
      loadBlockchainState(next);
    };

    const handleChainChanged = () => {
      syncWalletConnection();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, [loadBlockchainState, syncWalletConnection]);

  async function handleConnect() {
    setWalletError("");
    try {
      setConnecting(true);
      const res = await connectWallet();
      setWalletAddress(res.address);
      setChainId(res.chainId);

      if (!res.isSupportedNetwork) {
        setWalletError(
          `Unsupported network (Chain ID: ${res.chainId.toString()}). Please switch to Hardhat Local (31337).`
        );
      } else {
        await loadBlockchainState(res.address);
      }
    } catch (err) {
      setWalletError(err.message || "Wallet connection failed.");
    } finally {
      setConnecting(false);
    }
  }

  function handleDisconnect() {
    setWalletAddress(null);
    setNftBalance("0");
    setWalletError("");
  }

  async function handleSwitchNetwork() {
    setWalletError("");
    try {
      await switchToHardhatNetwork();
      await syncWalletConnection();
    } catch (err) {
      setWalletError(err.message || "Could not switch network.");
    }
  }

  return (
    <div className="app-shell">
      <div className="bg-glow bg-glow-1" aria-hidden="true" />
      <div className="bg-glow bg-glow-2" aria-hidden="true" />

      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        walletAddress={walletAddress}
        isOwner={isOwner}
        isSupportedNetwork={isSupportedNetwork}
        onConnectClick={handleConnect}
      />

      <main className="main-container">
        <WalletConnect
          hasMetaMask={hasMetaMask}
          walletAddress={walletAddress}
          chainId={chainId}
          isSupportedNetwork={isSupportedNetwork}
          isOwner={isOwner}
          contractOwner={contractOwner}
          nftBalance={nftBalance}
          connecting={connecting}
          walletError={walletError}
          onConnect={handleConnect}
          onDisconnect={handleDisconnect}
          onSwitchNetwork={handleSwitchNetwork}
        />

        {activeTab === "home" && (
          <div className="home-view">
            <section className="hero card">
              <div className="hero-content">
                <span className="section-tag">
                  ERC-721 Standard • Ethereum Smart Contract
                </span>
                <h1>
                  Create, Mint &amp; Verify Unique Digital Collectibles on{" "}
                  <span className="gradient-text">DecodeLabs NFT Studio</span>
                </h1>
                <p className="hero-subtitle">
                  A beginner-friendly Web3 NFT Wallet &amp; Minting System built
                  with Solidity 0.8.20, OpenZeppelin ERC-721, Hardhat, Ethers.js
                  v6, and MetaMask. Every Token ID and owner address is
                  verified directly on-chain.
                </p>
                <div className="hero-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setActiveTab("mint")}
                  >
                    Mint an NFT
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setActiveTab("gallery")}
                  >
                    Explore NFT Gallery ({nfts.length})
                  </button>
                </div>
              </div>

              <div className="hero-stats-card">
                <img
                  src="/placeholder-nft.png"
                  alt="DecodeLabs Featured Artwork"
                  className="hero-artwork"
                />
                <div className="hero-contract-meta">
                  <div>
                    <span className="meta-label">Collection</span>
                    <p>{contractInfo.collectionName}</p>
                  </div>
                  <div>
                    <span className="meta-label">Symbol</span>
                    <p>{contractInfo.collectionSymbol}</p>
                  </div>
                  <div>
                    <span className="meta-label">Total Minted</span>
                    <p>{nfts.length}</p>
                  </div>
                  <div>
                    <span className="meta-label">Contract Address</span>
                    <p className="mono-value uri-wrap">{contractInfo.address}</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="concepts-grid">
              <article className="card concept-card">
                <span className="concept-step">01 • Minting</span>
                <h3>safeMint(to, uri)</h3>
                <p className="muted-text">
                  Only the contract owner can mint a new NFT. Each mint assigns
                  an incrementing unique Token ID starting at 1 and emits an
                  ERC-721 <code>Transfer</code> event.
                </p>
              </article>
              <article className="card concept-card">
                <span className="concept-step">02 • Ownership</span>
                <h3>ownerOf(tokenId)</h3>
                <p className="muted-text">
                  The blockchain is the single source of truth. Calling{" "}
                  <code>ownerOf()</code> queries the smart contract directly to
                  confirm who owns any Token ID.
                </p>
              </article>
              <article className="card concept-card">
                <span className="concept-step">03 • Metadata</span>
                <h3>tokenURI(tokenId)</h3>
                <p className="muted-text">
                  Images and JSON attributes stay off-chain (such as IPFS), while{" "}
                  <code>tokenURI()</code> stores the lightweight metadata pointer
                  on-chain.
                </p>
              </article>
            </section>
          </div>
        )}

        {activeTab === "mint" && (
          <MintNFT
            walletAddress={walletAddress}
            isSupportedNetwork={isSupportedNetwork}
            isOwner={isOwner}
            contractOwner={contractOwner}
            onMintSuccess={() => loadBlockchainState(walletAddress)}
            onConnectClick={handleConnect}
          />
        )}

        {activeTab === "gallery" && (
          <NFTGallery
            nfts={nfts}
            loading={galleryLoading}
            error={galleryError}
            walletAddress={walletAddress}
            onRefresh={() => loadBlockchainState(walletAddress)}
            onSelectNFT={setSelectedNFT}
            onGoToMint={() => setActiveTab("mint")}
          />
        )}
      </main>

      <footer className="footer">
        <p>
          DecodeLabs Blockchain Technology Project 4 • Local Hardhat Testnet
          NFTs are for educational demonstration only and hold no real-world
          monetary value.
        </p>
      </footer>

      <NFTDetails
        nft={selectedNFT}
        walletAddress={walletAddress}
        onClose={() => setSelectedNFT(null)}
        onTransferred={() => loadBlockchainState(walletAddress)}
      />
    </div>
  );
}

export default App;
