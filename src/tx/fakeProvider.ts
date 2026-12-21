// Test-only helper: a minimal provider that speaks real ERC-20 ABI, so token code is tested against real encoding.
import { getAddress } from "ethers";
import { ERC20 } from "./erc20";
import type { ChainReader } from "./token";

export type FakeOpts = {
  symbol?: string;
  decimals?: number;
  code?: string;
  balances?: Record<string, bigint>;
  failFor?: string[];
  delayMs?: number;
};

export function fakeProvider(opts: FakeOpts = {}) {
  const { symbol = "USDT", decimals = 18, code = "0x6001", balances = {}, failFor = [], delayMs = 0 } = opts;
  const stats = { inFlight: 0, maxInFlight: 0 };
  const track = async <T>(fn: () => T): Promise<T> => {
    stats.inFlight++;
    stats.maxInFlight = Math.max(stats.maxInFlight, stats.inFlight);
    try {
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      return fn();
    } finally {
      stats.inFlight--;
    }
  };
  const bal = (a: string) => {
    if (failFor.includes(getAddress(a))) throw new Error("rpc down");
    return balances[getAddress(a)] ?? 0n;
  };
  const provider: ChainReader = {
    getCode: (a) => track(() => code),
    getBalance: (a) => track(() => bal(a as string)),
    call: (tx) =>
      track(() => {
        const data = tx.data as string;
        const parsed = ERC20.parseTransaction({ data });
        if (!parsed) throw new Error("unknown call");
        if (parsed.name === "symbol") return ERC20.encodeFunctionResult("symbol", [symbol]);
        if (parsed.name === "decimals") return ERC20.encodeFunctionResult("decimals", [decimals]);
        if (parsed.name === "balanceOf") return ERC20.encodeFunctionResult("balanceOf", [bal(parsed.args[0] as string)]);
        throw new Error("unsupported");
      }),
  };
  return { provider, stats };
}
