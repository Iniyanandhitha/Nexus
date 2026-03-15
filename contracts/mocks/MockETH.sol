// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MockETH
 * @notice Mock ERC-20 token for ETH with 18 decimals (matching WETH).
 */
contract MockETH is ERC20, Ownable {
    constructor() ERC20("Ethereum", "ETH") Ownable(msg.sender) {
        _mint(msg.sender, 100000000 * 10**18); // Mint 100M ETH to deployer
    }

    function decimals() public view virtual override returns (uint8) {
        return 18;
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
