import React, { useState } from "react";
import { ethers } from "ethers";
import {
  isValidMetadataURI,
  resolveImageUrl,
  safeMintNFT,
} from "../contract";

/**
 * MintNFT component:
 * - Collects Receiver Address, NFT Name, Description, Image URI, and Metadata URI.
 * - Supports live NFT preview before minting.
 * - Validates inputs and checks that connected wallet is the contract owner.
 * - Calls safeMint() via Ethers.js v6, waits for confirmation, and displays verified on-chain results.
 */
function MintNFT({
  walletAddress,
  isSupportedNetwork,
  isOwner,
  contractOwner,
  onMintSuccess,
  onConnectClick,
}) {
  const [receiver, setReceiver] = useState("");
  const [name, setName] = useState("DecodeLabs Digital Art #1");
  const [description, setDescription] = useState(
    "A unique digital collectible created using the ERC-721 standard."
  );
  const [imageURI, setImageURI] = useState("/placeholder-nft.png");
  const [metadataURI, setMetadataURI] = useState("");

  const [previewData, setPreviewData] = useState(null);
  const [formError, setFormError] = useState("");
  const [mintStatus, setMintStatus] = useState("");
  const [isMinting, setIsMinting] = useState(false);
  const [mintResult, setMintResult] = useState(null);

  const generatedMetadataObject = {
    name: name.trim() || "Untitled NFT",
    description: description.trim() || "No description provided.",
    image: imageURI.trim() || "/placeholder-nft.png",
    attributes: [
      { trait_type: "Collection", value: "DecodeLabs NFT Collection" },
      { trait_type: "Category", value: "Digital Art" },
      { trait_type: "Creator", value: "DecodeLabs" },
    ],
  };

  function validateInputs() {
    if (!walletAddress) {
      return "Wallet not connected. Please connect your MetaMask wallet first.";
    }
    if (!isSupportedNetwork) {
      return "Wrong network. Please switch MetaMask to Hardhat Local (Chain ID 31337).";
    }
    if (!isOwner) {
      return `Connected wallet is not the contract owner. Only ${
        contractOwner || "the contract deployer"
      } can mint NFTs.`;
    }
    if (!receiver.trim() || !ethers.isAddress(receiver.trim())) {
      return "Please enter a valid Ethereum receiver address (0x...).";
    }
    if (receiver.trim() === ethers.ZeroAddress) {
      return "Receiver address cannot be the zero address (0x000...000).";
    }
    if (!name.trim()) {
      return "NFT Name cannot be empty.";
    }
    if (!description.trim()) {
      return "NFT Description cannot be empty.";
    }
    if (!metadataURI.trim()) {
      return "Metadata URI cannot be empty. Paste an ipfs:// URI, https:// URL, or generate a local JSON URI.";
    }
    if (!isValidMetadataURI(metadataURI)) {
      return "Invalid metadata URI format. Accepted formats: ipfs://..., https://..., http://..., /..., placeholder://..., or data:application/json...";
    }
    return "";
  }

  function handlePreview(e) {
    e.preventDefault();
    setFormError("");
    if (!name.trim() || !description.trim()) {
      setFormError("Enter an NFT name and description to preview.");
      return;
    }
    setPreviewData({
      name: name.trim(),
      description: description.trim(),
      image: resolveImageUrl(imageURI),
      metadataURI: metadataURI.trim() || "(Not set yet)",
      receiver: receiver.trim() || walletAddress || "Not specified",
    });
  }

  function handleGenerateLocalURI() {
    const jsonString = JSON.stringify(generatedMetadataObject);
    const dataUri = `data:application/json;utf8,${encodeURIComponent(jsonString)}`;
    setMetadataURI(dataUri);
    setFormError("");
  }

  function handleUsePlaceholderURI() {
    const safeSlug = encodeURIComponent(name.trim() || "DecodeLabs Art #1");
    setMetadataURI(`placeholder://${safeSlug}`);
    if (!imageURI.trim()) {
      setImageURI("/placeholder-nft.png");
    }
    setFormError("");
  }

  async function handleMint(e) {
    e.preventDefault();
    setFormError("");
    setMintResult(null);

    const validationError = validateInputs();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    try {
      setIsMinting(true);
      setMintStatus("Preparing transaction...");

      const result = await safeMintNFT(receiver, metadataURI, (statusMsg) => {
        setMintStatus(statusMsg);
      });

      setMintResult({
        ...result,
        previewName: name.trim(),
        previewDescription: description.trim(),
        previewImage: resolveImageUrl(imageURI),
      });
      setMintStatus("");

      if (onMintSuccess) {
        await onMintSuccess(result);
      }
    } catch (err) {
      setFormError(err.message || "Minting failed.");
      setMintStatus("");
    } finally {
      setIsMinting(false);
    }
  }

  return (
    <div className="mint-layout">
      <section className="card mint-form-card">
        <div className="card-header">
          <span className="section-tag">ERC-721 SafeMint</span>
          <h2>Mint a New NFT</h2>
          <p className="muted-text">
            Only the contract owner can call <code>safeMint()</code>. Metadata
            JSON is stored off-chain while the metadata URI and ownership live
            on the Ethereum blockchain.
          </p>
        </div>

        {!walletAddress && (
          <div className="alert alert-warning">
            <span>Connect MetaMask to mint an NFT.</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onConnectClick}
            >
              Connect Wallet
            </button>
          </div>
        )}

        {walletAddress && isSupportedNetwork && !isOwner && (
          <div className="alert alert-error">
            Connected wallet is <strong>not</strong> the contract owner. Switch
            to the deployer account (
            <code>{contractOwner}</code>) in MetaMask to mint.
          </div>
        )}

        <form onSubmit={handleMint} className="mint-form" noValidate>
          <div className="form-group">
            <div className="label-row">
              <label htmlFor="receiver">Receiver Address *</label>
              {walletAddress && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => setReceiver(walletAddress)}
                >
                  Use My Address
                </button>
              )}
            </div>
            <input
              id="receiver"
              type="text"
              placeholder="0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
              value={receiver}
              onChange={(e) => setReceiver(e.target.value)}
              disabled={isMinting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="nftName">NFT Name *</label>
            <input
              id="nftName"
              type="text"
              placeholder="DecodeLabs Digital Art #1"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isMinting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="nftDescription">NFT Description *</label>
            <textarea
              id="nftDescription"
              rows="3"
              placeholder="Describe your digital collectible..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isMinting}
            />
          </div>

          <div className="form-group">
            <div className="label-row">
              <label htmlFor="imageURI">NFT Image URI</label>
              <button
                type="button"
                className="text-btn"
                onClick={() => setImageURI("/placeholder-nft.png")}
              >
                Use Placeholder Image
              </button>
            </div>
            <input
              id="imageURI"
              type="text"
              placeholder="ipfs://YOUR_IMAGE_CID or /placeholder-nft.png"
              value={imageURI}
              onChange={(e) => setImageURI(e.target.value)}
              disabled={isMinting}
            />
          </div>

          <div className="form-group">
            <div className="label-row">
              <label htmlFor="metadataURI">Metadata URI *</label>
              <div className="inline-helper-btns">
                <button
                  type="button"
                  className="text-btn"
                  onClick={handleGenerateLocalURI}
                  title="Encodes the Name, Description, and Image URI above into an ERC-721 JSON data URI for local testing"
                >
                  Encode Local JSON URI
                </button>
                <button
                  type="button"
                  className="text-btn"
                  onClick={handleUsePlaceholderURI}
                >
                  Use Placeholder URI
                </button>
              </div>
            </div>
            <input
              id="metadataURI"
              type="text"
              placeholder="ipfs://YOUR_METADATA_CID or https://..."
              value={metadataURI}
              onChange={(e) => setMetadataURI(e.target.value)}
              disabled={isMinting}
            />
            <small className="field-hint">
              For IPFS: upload the JSON below to an IPFS pinning tool and paste{" "}
              <code>ipfs://CID</code>. For local testing, click{" "}
              <strong>Encode Local JSON URI</strong> or{" "}
              <strong>Use Placeholder URI</strong>.
            </small>
          </div>

          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}

          {isMinting && mintStatus && (
            <div className="alert alert-info">
              <span className="spinner" aria-hidden="true" />
              <span>{mintStatus}</span>
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handlePreview}
              disabled={isMinting}
            >
              Preview NFT
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isMinting}
            >
              {isMinting ? "Minting NFT..." : "Mint NFT"}
            </button>
          </div>
        </form>
      </section>

      <aside className="mint-side-column">
        <section className="card preview-card">
          <span className="section-tag">Live Preview</span>
          <h3>NFT Preview</h3>

          <div className="preview-box">
            <img
              src={
                previewData
                  ? previewData.image
                  : resolveImageUrl(imageURI)
              }
              alt={name || "NFT Preview"}
              className="preview-image"
              onError={(e) => {
                e.currentTarget.src = "/placeholder-nft.png";
              }}
            />
            <div className="preview-meta">
              <div className="preview-collection">
                DecodeLabs NFT Collection (DLNFT)
              </div>
              <h4>{previewData ? previewData.name : name || "Untitled NFT"}</h4>
              <p className="muted-text">
                {previewData
                  ? previewData.description
                  : description || "Enter a description..."}
              </p>
              <div className="preview-row">
                <span className="meta-label">Receiver:</span>
                <span className="mono-truncate">
                  {previewData
                    ? previewData.receiver
                    : receiver || "Not entered"}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="card json-card">
          <span className="section-tag">Off-Chain Metadata</span>
          <h3>ERC-721 JSON Template</h3>
          <p className="muted-text">
            Save this JSON and upload to IPFS (without putting API secrets in
            frontend code), then paste the resulting <code>ipfs://</code> URI.
          </p>
          <pre className="code-block">
            {JSON.stringify(generatedMetadataObject, null, 2)}
          </pre>
        </section>

        {mintResult && (
          <section className="card mint-success-card" aria-live="polite">
            <span className="badge-success">Mint Confirmed On-Chain</span>
            <h3>NFT Minted Successfully!</h3>
            <div className="success-details">
              <div>
                <span className="meta-label">Token ID</span>
                <p className="mono-value highlight-id">#{mintResult.tokenId}</p>
              </div>
              <div>
                <span className="meta-label">Receiver Address</span>
                <p className="mono-value">{mintResult.receiver}</p>
              </div>
              <div>
                <span className="meta-label">Verified ownerOf({mintResult.tokenId})</span>
                <p className="mono-value">{mintResult.owner}</p>
              </div>
              <div>
                <span className="meta-label">Verified tokenURI({mintResult.tokenId})</span>
                <p className="mono-value uri-wrap">{mintResult.tokenURI}</p>
              </div>
              <div>
                <span className="meta-label">Transaction Hash</span>
                <p className="mono-value uri-wrap">
                  {mintResult.transactionHash}
                </p>
              </div>
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}

export default MintNFT;
