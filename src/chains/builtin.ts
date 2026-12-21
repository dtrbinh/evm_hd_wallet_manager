import type { Chain } from "./types";

const c = (id: number, name: string, symbol: string, rpc: string[], explorer: string, testnet = false): Chain => ({
  id,
  name,
  symbol,
  decimals: 18,
  rpc,
  explorer,
  testnet,
});

export const BUILTIN_CHAINS: Chain[] = [
  c(1, "Ethereum", "ETH", ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com"], "https://etherscan.io"),
  c(56, "BNB Smart Chain", "BNB", ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.binance.org"], "https://bscscan.com"),
  c(137, "Polygon", "POL", ["https://polygon-bor-rpc.publicnode.com", "https://polygon-rpc.com"], "https://polygonscan.com"),
  c(42161, "Arbitrum One", "ETH", ["https://arbitrum-one-rpc.publicnode.com"], "https://arbiscan.io"),
  c(10, "Optimism", "ETH", ["https://optimism-rpc.publicnode.com"], "https://optimistic.etherscan.io"),
  c(8453, "Base", "ETH", ["https://base-rpc.publicnode.com", "https://mainnet.base.org"], "https://basescan.org"),
  c(11155111, "Sepolia", "ETH", ["https://ethereum-sepolia-rpc.publicnode.com", "https://rpc.sepolia.org"], "https://sepolia.etherscan.io", true),
  c(97, "BNB Smart Chain Testnet", "tBNB", ["https://bsc-testnet-rpc.publicnode.com", "https://data-seed-prebsc-1-s1.binance.org:8545"], "https://testnet.bscscan.com", true),
  c(80002, "Polygon Amoy", "POL", ["https://polygon-amoy-bor-rpc.publicnode.com", "https://rpc-amoy.polygon.technology"], "https://amoy.polygonscan.com", true),
];

/** Well-known USDT contracts. Decimals and symbol are always read from the contract, never assumed. */
export const KNOWN_USDT: Record<number, string> = {
  1: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
  137: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
  56: "0x55d398326f99059fF775485246999027B3197955",
  43114: "0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7",
  250: "0x049d68029688eAbF473097a2fC38ef61633A3C7A",
  42161: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
  10: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
  8453: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  11155111: "0x7169D38820dfd117C3FA1f22a697dBA58d90BA06",
  80002: "0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582",
  97: "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd",
  421614: "0xf08A50178dfcDe18524640EA6618a1f965821715",
  11155420: "0x5fd84259d66Cd46123540766Be93DFE6D43130D7",
};
