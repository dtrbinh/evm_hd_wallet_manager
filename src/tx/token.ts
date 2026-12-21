import { getAddress, isAddress, type TransactionRequest } from "ethers";
import type { Chain } from "../chains/types";
import { ERC20 } from "./erc20";

export type TokenInfo = { address: string | null; symbol: string; decimals: number };

/** The few provider methods this module needs, so tests can supply a small fake. */
export type ChainReader = {
  getCode(address: string): Promise<string>;
  getBalance(address: string): Promise<bigint>;
  call(tx: TransactionRequest): Promise<string>;
};

export const nativeToken = (chain: Chain): TokenInfo => ({ address: null, symbol: chain.symbol, decimals: chain.decimals });

/** Reads symbol and decimals from the contract. Never assumes 6 decimals. */
export async function loadToken(provider: ChainReader, address: string): Promise<TokenInfo> {
  if (!isAddress(address)) throw new Error("Invalid token address");
  const checksummed = getAddress(address);
  const code = await provider.getCode(checksummed);
  if (code === "0x") throw new Error("Not a token: no contract at this address on this network");
  try {
    const [symbol] = ERC20.decodeFunctionResult("symbol", await provider.call({ to: checksummed, data: ERC20.encodeFunctionData("symbol") }));
    const [decimals] = ERC20.decodeFunctionResult("decimals", await provider.call({ to: checksummed, data: ERC20.encodeFunctionData("decimals") }));
    return { address: checksummed, symbol: String(symbol).slice(0, 12), decimals: Number(decimals) };
  } catch {
    throw new Error("Not a token: the contract does not answer symbol() and decimals()");
  }
}
