const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

/**
 * Deploys the MyNFT ERC-721 contract and exports the deployed address + ABI
 * to frontend/src/contractData.json so the React app always points to the
 * latest deployed contract.
 */
async function main() {
  // 1. Get the deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying MyNFT with account:", deployer.address);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Deployer balance (ETH):", hre.ethers.formatEther(balance));

  // 2. Deploy MyNFT.sol
  const MyNFT = await hre.ethers.getContractFactory("MyNFT");
  const myNFT = await MyNFT.deploy();

  // 3. Wait for deployment confirmation
  await myNFT.waitForDeployment();

  // 4-7. Read and display contract details
  const contractAddress = await myNFT.getAddress();
  const collectionName = await myNFT.name();
  const collectionSymbol = await myNFT.symbol();
  const contractOwner = await myNFT.owner();
  const network = await hre.ethers.provider.getNetwork();

  console.log("--------------------------------------------------");
  console.log("MyNFT deployed successfully!");
  console.log("Contract Address :", contractAddress);
  console.log("Collection Name  :", collectionName);
  console.log("Collection Symbol:", collectionSymbol);
  console.log("Contract Owner   :", contractOwner);
  console.log("Chain ID         :", network.chainId.toString());
  console.log("--------------------------------------------------");

  // 8. Export the contract ABI and deployed address to frontend/src/contractData.json
  const artifact = await hre.artifacts.readArtifact("MyNFT");
  const exportDir = path.join(__dirname, "..", "frontend", "src");
  fs.mkdirSync(exportDir, { recursive: true });

  const exportPath = path.join(exportDir, "contractData.json");
  const contractData = {
    address: contractAddress,
    chainId: Number(network.chainId),
    networkName: hre.network.name,
    collectionName,
    collectionSymbol,
    deployer: contractOwner,
    abi: artifact.abi,
  };

  fs.writeFileSync(exportPath, JSON.stringify(contractData, null, 2));
  console.log("Exported contract ABI and address to:", exportPath);
}

main().catch((error) => {
  console.error("Deployment failed:", error);
  process.exitCode = 1;
});
