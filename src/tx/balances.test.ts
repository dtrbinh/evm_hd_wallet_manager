import { getAddress } from "ethers";
import { describe, expect, it } from "vitest";
import { BUILTIN_CHAINS } from "../chains/builtin";
import { fetchBalances } from "./balances";
import { fakeProvider } from "./fakeProvider";
import { loadToken, nativeToken } from "./token";

const A = (n: number) => getAddress("0x" + n.toString(16).padStart(40, "0"));
const USDT = A(0xabc);

describe("nativeToken", () => {
  it("takes symbol and decimals from the chain, not constants", () => {
    const bsc = BUILTIN_CHAINS.find((c) => c.id === 56)!;
    expect(nativeToken(bsc)).toEqual({ address: null, symbol: "BNB", decimals: 18 });
  });
});

describe("loadToken", () => {
  it("reads decimals and symbol from the contract (18-decimals USDT, as on BSC)", async () => {
    const { provider } = fakeProvider({ decimals: 18, symbol: "USDT" });
    expect(await loadToken(provider, USDT)).toEqual({ address: USDT, symbol: "USDT", decimals: 18 });
  });
  it("reads 6 decimals when the contract says 6 (Polygon)", async () => {
    const { provider } = fakeProvider({ decimals: 6 });
    expect((await loadToken(provider, USDT)).decimals).toBe(6);
  });
  it("rejects an address with no contract code", async () => {
    const { provider } = fakeProvider({ code: "0x" });
    await expect(loadToken(provider, USDT)).rejects.toThrow(/not a token/i);
  });
  it("rejects a malformed address", async () => {
    const { provider } = fakeProvider();
    await expect(loadToken(provider, "0x123")).rejects.toThrow(/address/i);
  });
});

describe("fetchBalances", () => {
  it("returns native balances in order", async () => {
    const { provider } = fakeProvider({ balances: { [A(1)]: 5n, [A(2)]: 7n } });
    const out = await fetchBalances(provider, { address: null, symbol: "ETH", decimals: 18 }, [A(1), A(2), A(3)]);
    expect(out.map((r) => r.balance)).toEqual([5n, 7n, 0n]);
  });
  it("returns token balances via balanceOf", async () => {
    const { provider } = fakeProvider({ balances: { [A(1)]: 123n } });
    const out = await fetchBalances(provider, { address: USDT, symbol: "USDT", decimals: 18 }, [A(1)]);
    expect(out[0].balance).toBe(123n);
  });
  it("isolates a failing address instead of failing the whole call", async () => {
    const { provider } = fakeProvider({ balances: { [A(1)]: 1n }, failFor: [A(2)] });
    const out = await fetchBalances(provider, { address: null, symbol: "ETH", decimals: 18 }, [A(1), A(2)]);
    expect(out[0]).toMatchObject({ address: A(1), balance: 1n });
    expect(out[1]).toMatchObject({ address: A(2), balance: null });
    expect(out[1].error).toMatch(/rpc down/);
  });
  it("never runs more calls at once than the concurrency limit", async () => {
    const { provider, stats } = fakeProvider({ delayMs: 5 });
    const addrs = Array.from({ length: 12 }, (_, i) => A(i + 1));
    await fetchBalances(provider, { address: null, symbol: "ETH", decimals: 18 }, addrs, 3);
    expect(stats.maxInFlight).toBeLessThanOrEqual(3);
    expect(stats.maxInFlight).toBeGreaterThan(1);
  });
});
