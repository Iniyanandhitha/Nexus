// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MockBTC
 * @notice Mock ERC-20 token for BTC with 8 decimals (matching WBTC).
 */
contract MockBTC is ERC20, Ownable {
    constructor() ERC20("Bitcoin", "BTC") Ownable(msg.sender) {
        _mint(msg.sender, 21000000 * 10**8); // Mint 21M BTC to deployer
    }

    function decimals() public view virtual override returns (uint8) {
        return 8;
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
