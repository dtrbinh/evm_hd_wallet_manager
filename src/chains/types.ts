export type Chain = {
  id: number;
  name: string;
  symbol: string;
  decimals: number;
  rpc: string[];
  explorer?: string;
  icon?: string;
  testnet: boolean;
};
