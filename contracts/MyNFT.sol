// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MyNFT
 * @dev ERC-721 NFT Smart Contract for the DecodeLabs NFT Collection (DLNFT).
 *
 * Key features:
 * - Uses OpenZeppelin ERC721 for standard NFT ownership and transfer rules.
 * - Uses ERC721URIStorage to link each Token ID to an off-chain metadata URI (e.g., IPFS).
 * - Uses Ownable so only the contract owner (deployer) can mint new NFTs.
 * - Token IDs start at 1 and increment sequentially so every NFT has a unique ID.
 */
contract MyNFT is ERC721, ERC721URIStorage, Ownable {
    // Tracks the next Token ID to be minted. Starts at 1 (Token ID 0 is not used).
    uint256 private _nextTokenId = 1;

    /**
     * @dev Initializes the ERC-721 collection name, symbol, and sets the deployer as owner.
     */
    constructor()
        ERC721("DecodeLabs NFT Collection", "DLNFT")
        Ownable(msg.sender)
    {}

    /**
     * @dev Mints a new unique NFT to `to` with off-chain metadata stored at `uri`.
     *
     * Requirements:
     * - Caller must be the contract owner (`onlyOwner`).
     * - `to` cannot be the zero address.
     * - `uri` cannot be empty.
     *
     * Emits the standard ERC-721 {Transfer} event via `_safeMint`.
     */
    function safeMint(address to, string memory uri) public onlyOwner returns (uint256) {
        require(to != address(0), "MyNFT: cannot mint to zero address");
        require(bytes(uri).length > 0, "MyNFT: metadata URI cannot be empty");

        // Assign the current Token ID and increment for the next mint
        uint256 tokenId = _nextTokenId;
        _nextTokenId++;

        // Safely mint the NFT (checks if receiver contract supports ERC-721)
        _safeMint(to, tokenId);

        // Store the metadata URI on-chain mapped to this tokenId
        _setTokenURI(tokenId, uri);

        return tokenId;
    }

    /**
     * @dev Returns the total number of NFTs minted so far.
     */
    function totalMinted() public view returns (uint256) {
        return _nextTokenId - 1;
    }

    /**
     * @dev Returns the metadata URI for `tokenId`. Reverts if the token does not exist.
     * Required override because both ERC721 and ERC721URIStorage define `tokenURI`.
     */
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    /**
     * @dev Declares supported ERC-165 interfaces (ERC721, ERC721Metadata, ERC4906).
     * Required override because both ERC721 and ERC721URIStorage define `supportsInterface`.
     */
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
