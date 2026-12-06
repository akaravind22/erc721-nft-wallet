import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import { getNFTOwner, transferNFT } from "../contract";

/**
 * NFTDetails modal/panel component:
 * - Displays full NFT details, attributes, verified ownerOf(), tokenURI(), and mint tx hash.
 * - Allows the current owner to transfer the NFT on-chain using safeTransferFrom().
 */
function NFTDetails({ nft, walletAddress, onClose, onTransferred }) {
  const [liveOwner, setLiveOwner] = useState(nft?.owner || "");
  const [transferTo, setTransferTo] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [transferStatus, setTransferStatus] = useState("");
  const [transferError, setTransferError] = useState("");
  const [transferSuccess, setTransferSuccess] = useState("");

  useEffect(() => {
    if (!nft) return;
    setLiveOwner(nft.owner);
    setTransferTo("");
    setTransferError("");
    setTransferSuccess("");

    // Re-read ownerOf directly from the blockchain when opening details
    getNFTOwner(nft.tokenId)
      .then((onChainOwner) => setLiveOwner(onChainOwner))
      .catch(() => {});
  }, [nft]);

  if (!nft) return null;

  const isCurrentOwner =
    walletAddress &&
    liveOwner &&
    walletAddress.toLowerCase() === liveOwner.toLowerCase();

  async function handleTransfer(e) {
    e.preventDefault();
    setTransferError("");
    setTransferSuccess("");

    if (!ethers.isAddress(transferTo.trim())) {
      setTransferError("Please enter a valid recipient Ethereum address.");
      return;
    }
    if (transferTo.trim() === ethers.ZeroAddress) {
      setTransferError("Cannot transfer to the zero address.");
      return;
    }

    try {
      setTransferring(true);
      const txHash = await transferNFT(
        walletAddress,
        transferTo.trim(),
        nft.tokenId,
        setTransferStatus
      );
      const updatedOwner = await getNFTOwner(nft.tokenId);
      setLiveOwner(updatedOwner);
      setTransferSuccess(`Transferred successfully! Tx Hash: ${txHash}`);
      setTransferStatus("");
      setTransferTo("");
      if (onTransferred) {
        await onTransferred();
      }
    } catch (err) {
      setTransferError(err.message || "Transfer failed.");
      setTransferStatus("");
    } finally {
      setTransferring(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Details for NFT #${nft.tokenId}`}
    >
      <div className="modal-card card">
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close details"
        >
          ✕
        </button>

        <div className="details-grid">
          <div className="details-media">
            <img
              src={nft.metadata?.image || "/placeholder-nft.png"}
              alt={nft.metadata?.name || `NFT #${nft.tokenId}`}
              className="details-image"
              onError={(e) => {
                e.currentTarget.src = "/placeholder-nft.png";
              }}
            />
          </div>

          <div className="details-info">
            <span className="collection-label">{nft.collectionName}</span>
            <h2>{nft.metadata?.name || `DecodeLabs NFT #${nft.tokenId}`}</h2>
            <span className="token-pill">Token ID: #{nft.tokenId}</span>

            <p className="details-description">
              {nft.metadata?.description || "No description available."}
            </p>

            {nft.metadataError && (
              <div className="alert alert-warning">{nft.metadataError}</div>
            )}

            <div className="details-fields">
              <div>
                <span className="meta-label">On-Chain Owner (ownerOf)</span>
                <p className="mono-value">{liveOwner}</p>
              </div>
              <div>
                <span className="meta-label">Metadata URI (tokenURI)</span>
                <p className="mono-value uri-wrap">{nft.tokenURI}</p>
              </div>
              <div>
                <span className="meta-label">Mint Transaction Hash</span>
                <p className="mono-value uri-wrap">
                  {nft.txHash || "Discovered from on-chain state"}
                </p>
              </div>
            </div>

            {nft.metadata?.attributes && nft.metadata.attributes.length > 0 && (
              <div className="attributes-section">
                <span className="meta-label">Attributes</span>
                <div className="attributes-grid">
                  {nft.metadata.attributes.map((attr, idx) => (
                    <div key={idx} className="attribute-chip">
                      <span className="attr-type">
                        {attr.trait_type || "Trait"}
                      </span>
                      <span className="attr-value">
                        {String(attr.value ?? "")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isCurrentOwner && (
              <form onSubmit={handleTransfer} className="transfer-box">
                <span className="meta-label">
                  Transfer Ownership (safeTransferFrom)
                </span>
                <div className="lookup-row">
                  <input
                    type="text"
                    placeholder="Recipient address (0x...)"
                    value={transferTo}
                    onChange={(e) => setTransferTo(e.target.value)}
                    disabled={transferring}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={transferring}
                  >
                    {transferring ? "Transferring..." : "Transfer"}
                  </button>
                </div>
                {transferStatus && (
                  <p className="muted-text">{transferStatus}</p>
                )}
                {transferError && (
                  <div className="alert alert-error">{transferError}</div>
                )}
                {transferSuccess && (
                  <div className="alert alert-success">{transferSuccess}</div>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default NFTDetails;
