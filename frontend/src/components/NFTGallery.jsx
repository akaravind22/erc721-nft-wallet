import React, { useState } from "react";
import NFTCard from "./NFTCard";
import {
  getContractConfig,
  getNFTMetadata,
  getNFTOwner,
  getRememberedMintTxHash,
  getTokenURI,
} from "../contract";

/**
 * NFTGallery component:
 * - Displays minted NFTs in a responsive grid.
 * - Verifies ownerOf(tokenId) and tokenURI(tokenId) directly from the blockchain.
 * - Includes an on-chain Token ID Lookup tool to inspect any Token ID directly.
 * - Note: localStorage only remembers Token IDs for UI convenience; ownership always comes from ownerOf().
 */
function NFTGallery({
  nfts,
  loading,
  error,
  walletAddress,
  onRefresh,
  onSelectNFT,
  onGoToMint,
}) {
  const [filterMode, setFilterMode] = useState("all");
  const [lookupId, setLookupId] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  const visibleNFTs =
    filterMode === "mine" && walletAddress
      ? nfts.filter(
          (item) => item.owner.toLowerCase() === walletAddress.toLowerCase()
        )
      : nfts;

  async function handleLookup(e) {
    e.preventDefault();
    setLookupError("");
    if (!lookupId.trim()) {
      setLookupError("Please enter a Token ID (e.g., 1).");
      return;
    }

    try {
      setLookingUp(true);
      const owner = await getNFTOwner(lookupId.trim());
      const uri = await getTokenURI(lookupId.trim());
      let metadata = null;
      let metadataError = "";
      try {
        metadata = await getNFTMetadata(uri);
      } catch (err) {
        metadataError = err.message;
      }

      const config = getContractConfig();
      onSelectNFT({
        tokenId: lookupId.trim(),
        owner,
        tokenURI: uri,
        metadata,
        metadataError,
        collectionName: config.collectionName || "DecodeLabs NFT Collection",
        txHash: getRememberedMintTxHash(lookupId.trim()),
      });
    } catch (err) {
      setLookupError(err.message || "Could not look up Token ID.");
    } finally {
      setLookingUp(false);
    }
  }

  return (
    <section className="gallery-section">
      <div className="gallery-header card">
        <div>
          <span className="section-tag">On-Chain Collection</span>
          <h2>NFT Gallery</h2>
          <p className="muted-text">
            Every NFT&apos;s ownership (<code>ownerOf</code>) and metadata link (
            <code>tokenURI</code>) are verified directly on the Ethereum smart
            contract. Local storage only caches minted Token IDs for
            convenience, not ownership truth.
          </p>
        </div>

        <div className="gallery-controls">
          <div className="filter-pills">
            <button
              type="button"
              className={`pill-btn ${filterMode === "all" ? "active" : ""}`}
              onClick={() => setFilterMode("all")}
            >
              All Minted ({nfts.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${filterMode === "mine" ? "active" : ""}`}
              onClick={() => setFilterMode("mine")}
              disabled={!walletAddress}
              title={
                walletAddress
                  ? "Show NFTs owned by connected wallet"
                  : "Connect wallet to filter by your address"
              }
            >
              My Owned NFTs
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh On-Chain"}
          </button>
        </div>
      </div>

      <form onSubmit={handleLookup} className="lookup-bar card">
        <div className="lookup-input-group">
          <label htmlFor="lookupTokenId" className="meta-label">
            Direct On-Chain Token Lookup (<code>ownerOf</code> &amp;{" "}
            <code>tokenURI</code>)
          </label>
          <div className="lookup-row">
            <input
              id="lookupTokenId"
              type="text"
              placeholder="Enter Token ID (e.g. 1)"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={lookingUp}
            >
              {lookingUp ? "Querying..." : "Verify Token"}
            </button>
          </div>
          {lookupError && (
            <div className="alert alert-error" role="alert">
              {lookupError}
            </div>
          )}
        </div>
      </form>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading-state card">
          <span className="spinner large" aria-hidden="true" />
          <p>Loading NFTs and verifying on-chain ownership...</p>
        </div>
      ) : visibleNFTs.length === 0 ? (
        <div className="empty-state card">
          <h3>
            {filterMode === "mine"
              ? "No NFTs owned by this wallet yet"
              : "No NFTs minted on this contract yet"}
          </h3>
          <p className="muted-text">
            {filterMode === "mine"
              ? "Mint an NFT to your address or switch to All Minted."
              : "Head over to the Mint NFT tab to create your first ERC-721 collectible."}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onGoToMint}
          >
            Mint Your First NFT
          </button>
        </div>
      ) : (
        <div className="nft-grid">
          {visibleNFTs.map((nft) => (
            <NFTCard
              key={nft.tokenId}
              nft={nft}
              onViewDetails={onSelectNFT}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default NFTGallery;
