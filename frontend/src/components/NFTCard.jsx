import React from "react";

/**
 * NFTCard component:
 * Displays a summary card for a single on-chain verified NFT.
 */
function NFTCard({ nft, onViewDetails }) {
  const shortOwner = nft.owner
    ? `${nft.owner.slice(0, 6)}...${nft.owner.slice(-4)}`
    : "Unknown";

  return (
    <article className="card nft-card">
      <div className="nft-card-media">
        <img
          src={nft.metadata?.image || "/placeholder-nft.png"}
          alt={nft.metadata?.name || `NFT #${nft.tokenId}`}
          className="nft-card-image"
          onError={(e) => {
            e.currentTarget.src = "/placeholder-nft.png";
          }}
        />
        <span className="token-badge">Token #{nft.tokenId}</span>
      </div>

      <div className="nft-card-body">
        <span className="collection-label">{nft.collectionName}</span>
        <h3 className="nft-card-title">
          {nft.metadata?.name || `DecodeLabs NFT #${nft.tokenId}`}
        </h3>

        {nft.metadataError && (
          <p className="card-warning">{nft.metadataError}</p>
        )}

        <div className="nft-card-owner">
          <span className="meta-label">Owner</span>
          <span className="mono-value" title={nft.owner}>
            {shortOwner}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-full"
          onClick={() => onViewDetails(nft)}
        >
          View Details
        </button>
      </div>
    </article>
  );
}

export default NFTCard;
