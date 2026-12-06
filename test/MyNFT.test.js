const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("MyNFT (DecodeLabs NFT Collection)", function () {
  let MyNFT;
  let myNFT;
  let owner;
  let addr1;
  let addr2;

  const SAMPLE_URI_1 = "ipfs://QmSampleHashOne111111111111111111111111111";
  const SAMPLE_URI_2 = "ipfs://QmSampleHashTwo222222222222222222222222222";
  const SAMPLE_URI_3 = "https://example.com/metadata/3.json";

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    MyNFT = await ethers.getContractFactory("MyNFT");
    myNFT = await MyNFT.deploy();
    await myNFT.waitForDeployment();
  });

  describe("Deployment", function () {
    it("1. Should deploy the contract with a valid address", async function () {
      const address = await myNFT.getAddress();
      expect(ethers.isAddress(address)).to.equal(true);
      expect(address).to.not.equal(ethers.ZeroAddress);
    });

    it("2. Should set the correct NFT collection name", async function () {
      expect(await myNFT.name()).to.equal("DecodeLabs NFT Collection");
    });

    it("3. Should set the correct NFT symbol", async function () {
      expect(await myNFT.symbol()).to.equal("DLNFT");
    });

    it("4. Should set the contract deployer as the owner", async function () {
      expect(await myNFT.owner()).to.equal(owner.address);
    });
  });

  describe("Minting", function () {
    it("5. Should successfully mint an NFT to a receiver address", async function () {
      const tx = await myNFT.safeMint(addr1.address, SAMPLE_URI_1);
      await tx.wait();
      expect(await myNFT.balanceOf(addr1.address)).to.equal(1n);
    });

    it("6. Should start Token IDs from 1", async function () {
      await myNFT.safeMint(addr1.address, SAMPLE_URI_1);
      expect(await myNFT.ownerOf(1)).to.equal(addr1.address);
      await expect(myNFT.ownerOf(0)).to.be.revertedWithCustomError(
        myNFT,
        "ERC721NonexistentToken"
      );
    });

    it("7. Should increment Token ID after each successful mint", async function () {
      await myNFT.safeMint(addr1.address, SAMPLE_URI_1);
      await myNFT.safeMint(addr2.address, SAMPLE_URI_2);
      await myNFT.safeMint(addr1.address, SAMPLE_URI_3);

      expect(await myNFT.ownerOf(1)).to.equal(addr1.address);
      expect(await myNFT.ownerOf(2)).to.equal(addr2.address);
      expect(await myNFT.ownerOf(3)).to.equal(addr1.address);
      expect(await myNFT.totalMinted()).to.equal(3n);
    });

    it("8. Should return the correct receiver via ownerOf()", async function () {
      await myNFT.safeMint(addr1.address, SAMPLE_URI_1);
      expect(await myNFT.ownerOf(1)).to.equal(addr1.address);
    });

    it("9. Should return the correct metadata URI via tokenURI()", async function () {
      await myNFT.safeMint(addr1.address, SAMPLE_URI_1);
      await myNFT.safeMint(addr2.address, SAMPLE_URI_2);

      expect(await myNFT.tokenURI(1)).to.equal(SAMPLE_URI_1);
      expect(await myNFT.tokenURI(2)).to.equal(SAMPLE_URI_2);
    });

    it("10. Should emit the standard ERC-721 Transfer event on mint", async function () {
      await expect(myNFT.safeMint(addr1.address, SAMPLE_URI_1))
        .to.emit(myNFT, "Transfer")
        .withArgs(ethers.ZeroAddress, addr1.address, 1n);
    });

    it("18. Should keep all minted Token IDs unique", async function () {
      const mintedIds = new Set();
      for (let i = 0; i < 5; i++) {
        const tx = await myNFT.safeMint(addr1.address, `ipfs://QmToken${i}`);
        const receipt = await tx.wait();
        const transferLog = receipt.logs.find(
          (log) => log.fragment && log.fragment.name === "Transfer"
        );
        const tokenId = transferLog.args.tokenId.toString();
        expect(mintedIds.has(tokenId)).to.equal(false);
        mintedIds.add(tokenId);
      }
      expect(mintedIds.size).to.equal(5);
    });
  });

  describe("Access Control & Validation", function () {
    it("11. Should reject minting from a non-owner account", async function () {
      await expect(
        myNFT.connect(addr1).safeMint(addr1.address, SAMPLE_URI_1)
      )
        .to.be.revertedWithCustomError(myNFT, "OwnableUnauthorizedAccount")
        .withArgs(addr1.address);
    });

    it("12. Should reject minting to the zero address", async function () {
      await expect(
        myNFT.safeMint(ethers.ZeroAddress, SAMPLE_URI_1)
      ).to.be.revertedWith("MyNFT: cannot mint to zero address");
    });

    it("13. Should reject minting with an empty metadata URI", async function () {
      await expect(myNFT.safeMint(addr1.address, "")).to.be.revertedWith(
        "MyNFT: metadata URI cannot be empty"
      );
    });

    it("14. Should revert ownerOf() for a nonexistent Token ID", async function () {
      await expect(myNFT.ownerOf(999))
        .to.be.revertedWithCustomError(myNFT, "ERC721NonexistentToken")
        .withArgs(999n);
    });

    it("15. Should revert tokenURI() for a nonexistent Token ID", async function () {
      await expect(myNFT.tokenURI(999))
        .to.be.revertedWithCustomError(myNFT, "ERC721NonexistentToken")
        .withArgs(999n);
    });
  });

  describe("Transfers & Ownership Updates", function () {
    it("16. Should transfer an NFT correctly between accounts", async function () {
      await myNFT.safeMint(addr1.address, SAMPLE_URI_1);

      await expect(
        myNFT
          .connect(addr1)
          ["safeTransferFrom(address,address,uint256)"](
            addr1.address,
            addr2.address,
            1n
          )
      )
        .to.emit(myNFT, "Transfer")
        .withArgs(addr1.address, addr2.address, 1n);

      expect(await myNFT.ownerOf(1)).to.equal(addr2.address);
    });

    it("17. Should update NFT balances after transfer", async function () {
      await myNFT.safeMint(addr1.address, SAMPLE_URI_1);
      expect(await myNFT.balanceOf(addr1.address)).to.equal(1n);
      expect(await myNFT.balanceOf(addr2.address)).to.equal(0n);

      await myNFT
        .connect(addr1)
        .transferFrom(addr1.address, addr2.address, 1n);

      expect(await myNFT.balanceOf(addr1.address)).to.equal(0n);
      expect(await myNFT.balanceOf(addr2.address)).to.equal(1n);
    });
  });
});
