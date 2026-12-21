import { ERC20 } from "./erc20";
import type { ChainReader, TokenInfo } from "./token";

export type BalanceResult = { address: string; balance: bigint | null; error?: string };

async function one(provider: ChainReader, token: TokenInfo, address: string): Promise<BalanceResult> {
  try {
    if (token.address === null) return { address, balance: await provider.getBalance(address) };
    const raw = await provider.call({ to: token.address, data: ERC20.encodeFunctionData("balanceOf", [address]) });
    const [balance] = ERC20.decodeFunctionResult("balanceOf", raw);
    return { address, balance: balance as bigint };
  } catch (e) {
    return { address, balance: null, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Fetches balances with a bounded number of in-flight calls; one failure never fails the batch. */
export async function fetchBalances(
  provider: ChainReader,
  token: TokenInfo,
  addresses: string[],
  concurrency = 5,
): Promise<BalanceResult[]> {
  const results: BalanceResult[] = new Array(addresses.length);
  let next = 0;
  const worker = async () => {
    while (next < addresses.length) {
      const i = next++;
      results[i] = await one(provider, token, addresses[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, addresses.length)) }, worker));
  return results;
}
