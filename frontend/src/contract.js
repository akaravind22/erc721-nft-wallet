import { ethers } from "ethers";
import contractData from "./contractData.json";

export const EXPECTED_CHAIN_ID = 31337n;
export const EXPECTED_CHAIN_HEX = "0x7a69";
export const LOCAL_RPC_URL = "http://127.0.0.1:8545";

const IPFS_GATEWAYS = [
  "https://ipfs.io/ipfs/",
  "https://dweb.link/ipfs/",
];

/**
 * Returns metadata about the deployed contract exported by scripts/deploy.js.
 */
export function getContractConfig() {
  if (!contractData || !contractData.address || !contractData.abi) {
    throw new Error(
      "Contract deployment data is missing. Run 'npx hardhat run scripts/deploy.js --network localhost' first."
    );
  }
  if (!ethers.isAddress(contractData.address) || contractData.address === ethers.ZeroAddress) {
    throw new Error("Deployed contract address is missing or invalid.");
  }
  return contractData;
}

/**
 * Validates that MetaMask (window.ethereum) is installed and returns a BrowserProvider.
 */
export function getBrowserProvider() {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error(
      "MetaMask is not installed. Please install the MetaMask browser extension to continue."
    );
  }
  return new ethers.BrowserProvider(window.ethereum);
}

/**
 * Converts low-level Ethers / MetaMask / RPC errors into beginner-friendly messages.
 */
export function parseContractError(error) {
  if (!error) return "An unknown blockchain error occurred.";

  const msg = String(error.shortMessage || error.reason || error.message || error);
  const lower = msg.toLowerCase();

  if (error.code === 4001 || error.code === "ACTION_REJECTED" || lower.includes("user rejected")) {
    return "Transaction was rejected in MetaMask by the user.";
  }
  if (lower.includes("ownableunauthorizedaccount") || lower.includes("caller is not the owner")) {
    return "Access denied: Only the contract owner wallet can mint new NFTs.";
  }
  if (lower.includes("erc721nonexistenttoken")) {
    return "NFT does not exist on-chain for the requested Token ID.";
  }
  if (lower.includes("cannot mint to zero address")) {
    return "Invalid receiver: Cannot mint an NFT to the zero address (0x000...000).";
  }
  if (lower.includes("metadata uri cannot be empty")) {
    return "Metadata URI cannot be empty.";
  }
  if (
    lower.includes("failed to fetch") ||
    lower.includes("could not detect network") ||
    lower.includes("econnrefused") ||
    lower.includes("network error")
  ) {
    return "RPC connection failed. Make sure the local Hardhat node is running on http://127.0.0.1:8545.";
  }
  if (lower.includes("contract not deployed")) {
    return msg;
  }
  return msg;
}

/**
 * Safely parses a Token ID into a positive BigInt (never uses Number for large IDs).
 */
export function parseTokenId(tokenId) {
  if (typeof tokenId === "bigint") {
    if (tokenId <= 0n) throw new Error("Token ID must be 1 or greater.");
    return tokenId;
  }
  const str = String(tokenId ?? "").trim();
  if (!/^\d+$/.test(str)) {
    throw new Error("Invalid Token ID. Please enter a positive whole number.");
  }
  const id = BigInt(str);
  if (id <= 0n) {
    throw new Error("Token ID must be 1 or greater.");
  }
  return id;
}

/**
 * Validates whether a URI uses a supported format (IPFS, HTTP/HTTPS, local path, placeholder, or data URI).
 */
export function isValidMetadataURI(uri) {
  if (!uri || typeof uri !== "string") return false;
  const trimmed = uri.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("ipfs://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("placeholder://") ||
    trimmed.startsWith("data:application/json")
  );
}

/**
 * Resolves an image URI (ipfs://, http(s)://, local path, placeholder://) into a browser-loadable URL.
 */
export function resolveImageUrl(uri) {
  if (!uri || typeof uri !== "string") return "/placeholder-nft.png";
  const trimmed = uri.trim();
  if (!trimmed || trimmed.startsWith("placeholder://")) {
    return "/placeholder-nft.png";
  }
  if (trimmed.startsWith("ipfs://")) {
    const cidPath = trimmed.slice("ipfs://".length).replace(/^ipfs\//, "");
    return `${IPFS_GATEWAYS[0]}${cidPath}`;
  }
  return trimmed;
}

/**
 * Prompts MetaMask to connect and verifies the user is on Hardhat Local (Chain ID 31337).
 */
export async function connectWallet() {
  const provider = getBrowserProvider();
  try {
    await provider.send("eth_requestAccounts", []);
    const signer = await provider.getSigner();
    const address = await signer.getAddress();
    const network = await provider.getNetwork();

    return {
      provider,
      signer,
      address,
      chainId: network.chainId,
      isSupportedNetwork: network.chainId === EXPECTED_CHAIN_ID,
    };
  } catch (err) {
    throw new Error(parseContractError(err));
  }
}

/**
 * Asks MetaMask to switch to (or add) the Hardhat Local network (Chain ID 31337).
 */
export async function switchToHardhatNetwork() {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("MetaMask is not installed.");
  }
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: EXPECTED_CHAIN_HEX }],
    });
  } catch (switchError) {
    if (switchError.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: EXPECTED_CHAIN_HEX,
            chainName: "Hardhat Local",
            rpcUrls: [LOCAL_RPC_URL],
            nativeCurrency: {
              name: "ETH",
              symbol: "ETH",
              decimals: 18,
            },
          },
        ],
      });
    } else {
      throw new Error(parseContractError(switchError));
    }
  }
}

/**
 * Returns the currently authorized wallet address if already connected, otherwise null.
 */
export async function getConnectedAddress() {
  if (typeof window === "undefined" || !window.ethereum) {
    return null;
  }
  try {
    const provider = getBrowserProvider();
    const accounts = await provider.send("eth_accounts", []);
    return accounts && accounts.length > 0 ? ethers.getAddress(accounts[0]) : null;
  } catch {
    return null;
  }
}

/**
 * Creates an Ethers.js v6 Contract instance for MyNFT and verifies bytecode exists on-chain.
 */
export async function getNFTContract(needsSigner = false) {
  const config = getContractConfig();

  let provider;
  let runner;

  if (typeof window !== "undefined" && window.ethereum) {
    provider = getBrowserProvider();
    const network = await provider.getNetwork();
    if (network.chainId !== EXPECTED_CHAIN_ID) {
      throw new Error(
        `Wrong network detected (Chain ID: ${network.chainId.toString()}). Please switch MetaMask to Hardhat Local (Chain ID: 31337).`
      );
    }
    runner = needsSigner ? await provider.getSigner() : provider;
  } else {
    if (needsSigner) {
      throw new Error("MetaMask is required to sign transactions.");
    }
    provider = new ethers.JsonRpcProvider(LOCAL_RPC_URL);
    runner = provider;
  }

  let code;
  try {
    code = await provider.getCode(config.address);
  } catch (err) {
    throw new Error(parseContractError(err));
  }

  if (!code || code === "0x") {
    throw new Error(
      `Contract not deployed at ${config.address} on Hardhat Local. Run 'npx hardhat run scripts/deploy.js --network localhost' and refresh.`
    );
  }

  return new ethers.Contract(config.address, config.abi, runner);
}

/**
 * Reads the contract owner address directly from the smart contract.
 */
export async function getContractOwner() {
  const contract = await getNFTContract(false);
  return await contract.owner();
}

/**
 * Mints an NFT via safeMint(receiver, metadataURI), waits for confirmation,
 * extracts the Token ID from the Transfer event, and verifies ownerOf + tokenURI.
 */
export async function safeMintNFT(receiver, metadataURI, onStatusChange) {
  if (!receiver || !ethers.isAddress(receiver)) {
    throw new Error("Invalid receiver Ethereum address.");
  }
  if (receiver === ethers.ZeroAddress) {
    throw new Error("Receiver address cannot be the zero address.");
  }
  if (!isValidMetadataURI(metadataURI)) {
    throw new Error(
      "Invalid metadata URI. Use ipfs://..., https://..., http://..., /..., placeholder://..., or a JSON data URI."
    );
  }

  const contract = await getNFTContract(true);
  const signerAddress = await contract.runner.getAddress();
  const contractOwner = await contract.owner();

  if (signerAddress.toLowerCase() !== contractOwner.toLowerCase()) {
    throw new Error(
      `Connected wallet (${signerAddress}) is not the contract owner (${contractOwner}). Only the contract owner can mint NFTs.`
    );
  }

  try {
    if (onStatusChange) onStatusChange("Waiting for MetaMask signature confirmation...");
    const tx = await contract.safeMint(receiver.trim(), metadataURI.trim());

    if (onStatusChange) onStatusChange(`Transaction submitted (${tx.hash}). Waiting for block confirmation...`);
    const receipt = await tx.wait();

    if (!receipt || receipt.status !== 1) {
      throw new Error("Minting transaction failed on-chain.");
    }

    // Extract newly created Token ID from the emitted ERC-721 Transfer event
    let mintedTokenId = null;
    for (const log of receipt.logs) {
      try {
        const parsed = contract.interface.parseLog(log);
        if (parsed && parsed.name === "Transfer") {
          mintedTokenId = parsed.args.tokenId;
          break;
        }
      } catch {
        // Ignore unrelated logs
      }
    }

    if (mintedTokenId === null) {
      throw new Error("Mint succeeded, but the Transfer event Token ID could not be parsed.");
    }

    const tokenIdStr = mintedTokenId.toString();

    // Verify ownership and metadata URI directly from the blockchain
    const verifiedOwner = await contract.ownerOf(mintedTokenId);
    const verifiedTokenURI = await contract.tokenURI(mintedTokenId);

    // Save in local convenience cache (NOT ownership truth)
    rememberMintedTokenId(tokenIdStr, receipt.hash);

    return {
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      tokenId: tokenIdStr,
      receiver: ethers.getAddress(receiver.trim()),
      owner: verifiedOwner,
      tokenURI: verifiedTokenURI,
    };
  } catch (err) {
    throw new Error(parseContractError(err));
  }
}

/**
 * Calls ownerOf(tokenId) on-chain to verify the true NFT owner.
 */
export async function getNFTOwner(tokenId) {
  const id = parseTokenId(tokenId);
  const contract = await getNFTContract(false);
  try {
    return await contract.ownerOf(id);
  } catch (err) {
    throw new Error(parseContractError(err));
  }
}

/**
 * Calls tokenURI(tokenId) on-chain to retrieve the NFT metadata URI.
 */
export async function getTokenURI(tokenId) {
  const id = parseTokenId(tokenId);
  const contract = await getNFTContract(false);
  try {
    return await contract.tokenURI(id);
  } catch (err) {
    throw new Error(parseContractError(err));
  }
}

/**
 * Calls balanceOf(address) on-chain and returns the count as a string.
 */
export async function getNFTBalance(address) {
  if (!address || !ethers.isAddress(address)) {
    throw new Error("Invalid Ethereum address for balance lookup.");
  }
  const contract = await getNFTContract(false);
  try {
    const bal = await contract.balanceOf(address);
    return bal.toString();
  } catch (err) {
    throw new Error(parseContractError(err));
  }
}

/**
 * Transfers an NFT owned by `from` to `to` using safeTransferFrom.
 */
export async function transferNFT(from, to, tokenId, onStatusChange) {
  if (!ethers.isAddress(to) || to === ethers.ZeroAddress) {
    throw new Error("Invalid recipient address.");
  }
  const id = parseTokenId(tokenId);
  const contract = await getNFTContract(true);
  try {
    if (onStatusChange) onStatusChange("Confirm transfer in MetaMask...");
    const tx = await contract["safeTransferFrom(address,address,uint256)"](from, to.trim(), id);
    if (onStatusChange) onStatusChange("Waiting for transfer confirmation...");
    const receipt = await tx.wait();
    return receipt.hash;
  } catch (err) {
    throw new Error(parseContractError(err));
  }
}

/**
 * Fetches and parses ERC-721 JSON metadata from ipfs://, http(s)://, local path, placeholder://, or data URI.
 */
export async function getNFTMetadata(metadataURI) {
  if (!metadataURI || typeof metadataURI !== "string") {
    throw new Error("Metadata URI is missing.");
  }
  const trimmed = metadataURI.trim();

  // 1. Handle built-in placeholder:// demo URIs
  if (trimmed.startsWith("placeholder://")) {
    const label = decodeURIComponent(trimmed.slice("placeholder://".length)) || "DecodeLabs Demo NFT";
    return {
      name: label,
      description:
        "Local demonstration NFT using a placeholder URI. Replace with an IPFS CID for production metadata.",
      image: "/placeholder-nft.png",
      attributes: [
        { trait_type: "Collection", value: "DecodeLabs NFT Collection" },
        { trait_type: "Storage", value: "Local Placeholder URI" },
      ],
    };
  }

  // 2. Handle inline data:application/json URIs (UTF-8 or base64)
  if (trimmed.startsWith("data:application/json")) {
    try {
      const commaIndex = trimmed.indexOf(",");
      if (commaIndex === -1) throw new Error("Malformed data URI.");
      const header = trimmed.slice(0, commaIndex);
      const payload = trimmed.slice(commaIndex + 1);
      const jsonText = header.includes(";base64")
        ? atob(payload)
        : decodeURIComponent(payload);
      const data = JSON.parse(jsonText);
      return normalizeMetadata(data);
    } catch {
      throw new Error("Failed to parse inline JSON metadata URI.");
    }
  }

  // 3. Handle IPFS URIs using public gateways with fallback
  if (trimmed.startsWith("ipfs://")) {
    const cidPath = trimmed.slice("ipfs://".length).replace(/^ipfs\//, "");
    let lastError = null;
    for (const gateway of IPFS_GATEWAYS) {
      try {
        const response = await fetch(`${gateway}${cidPath}`, {
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();
        return normalizeMetadata(data);
      } catch (err) {
        lastError = err;
      }
    }
    throw new Error(
      `IPFS gateway unavailable or metadata could not be loaded for ${trimmed} (${lastError?.message || "network error"}).`
    );
  }

  // 4. Handle HTTPS, HTTP, and local relative paths
  try {
    const response = await fetch(trimmed, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while loading metadata.`);
    }
    const data = await response.json();
    return normalizeMetadata(data);
  } catch (err) {
    throw new Error(`Metadata could not be loaded from ${trimmed}: ${err.message}`);
  }
}

function normalizeMetadata(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Metadata JSON must be a valid object.");
  }
  return {
    name: data.name || "Untitled NFT",
    description: data.description || "No description provided.",
    image: resolveImageUrl(data.image),
    rawImage: data.image || "",
    attributes: Array.isArray(data.attributes) ? data.attributes : [],
  };
}

function getCacheKey() {
  const config = getContractConfig();
  return `decodelabs_minted_tokens_${config.address.toLowerCase()}`;
}

/**
 * Stores a Token ID and optional mint txHash in localStorage strictly as a UI convenience cache.
 * Ownership is NEVER trusted from localStorage—it is always verified on-chain via ownerOf().
 */
export function rememberMintedTokenId(tokenId, txHash = "") {
  if (typeof window === "undefined") return;
  try {
    const key = getCacheKey();
    const existing = JSON.parse(window.localStorage.getItem(key) || "{}");
    existing[String(tokenId)] = txHash || existing[String(tokenId)] || "";
    window.localStorage.setItem(key, JSON.stringify(existing));
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

export function getRememberedMintTxHash(tokenId) {
  if (typeof window === "undefined") return "";
  try {
    const key = getCacheKey();
    const existing = JSON.parse(window.localStorage.getItem(key) || "{}");
    return existing[String(tokenId)] || "";
  } catch {
    return "";
  }
}

/**
 * Discovers minted Token IDs by reading on-chain ERC-721 Transfer events from address(0),
 * supplemented by the local convenience cache, and returns sorted string Token IDs + mint txHashes.
 */
export async function getMintedTokenIds() {
  const contract = await getNFTContract(false);
  const txHashMap = {};
  const idSet = new Set();

  try {
    const filter = contract.filters.Transfer(ethers.ZeroAddress);
    const events = await contract.queryFilter(filter, 0, "latest");
    for (const ev of events) {
      const idStr = ev.args.tokenId.toString();
      idSet.add(idStr);
      txHashMap[idStr] = ev.transactionHash;
      rememberMintedTokenId(idStr, ev.transactionHash);
    }
  } catch (err) {
    console.warn("Could not query Transfer events, falling back to totalMinted/local cache:", err);
  }

  // Also check totalMinted() if events were truncated
  try {
    const total = await contract.totalMinted();
    for (let i = 1n; i <= total; i++) {
      idSet.add(i.toString());
    }
  } catch {
    // Ignore if totalMinted is unavailable
  }

  // Merge local convenience cache
  if (typeof window !== "undefined") {
    try {
      const cached = JSON.parse(window.localStorage.getItem(getCacheKey()) || "{}");
      for (const [id, hash] of Object.entries(cached)) {
        idSet.add(id);
        if (!txHashMap[id] && hash) txHashMap[id] = hash;
      }
    } catch {
      // Ignore cache read error
    }
  }

  const sortedIds = Array.from(idSet).sort((a, b) => {
    const ba = BigInt(a);
    const bb = BigInt(b);
    return ba < bb ? -1 : ba > bb ? 1 : 0;
  });

  return { tokenIds: sortedIds, txHashMap };
}
