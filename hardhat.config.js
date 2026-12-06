require("@nomicfoundation/hardhat-toolbox");

/**
 * Hardhat 2 Configuration File
 *
 * - Uses Solidity 0.8.20 to match OpenZeppelin Contracts v5 and MyNFT.sol.
 * - Configures the local Hardhat network with Chain ID 31337 (MetaMask standard for Hardhat).
 * - Exposes localhost network at http://127.0.0.1:8545 for deploying to `npx hardhat node`.
 */
/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
  },
};
