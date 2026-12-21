import { describe, expect, it } from "vitest";
import { BUILTIN_CHAINS, KNOWN_USDT } from "./builtin";
import { sanitizeChainlist, searchChains } from "./chainlist";

const entry = (over: Record<string, unknown> = {}) => ({
  name: "Test Chain",
  chain: "TST",
  chainId: 1234,
  icon: "polygon",
  rpc: [{ url: "https://rpc.example.org", tracking: "none" }],
  nativeCurrency: { name: "Test", symbol: "TST", decimals: 18 },
  explorers: [{ name: "x", url: "https://scan.example.org" }],
  ...over,
});

describe("builtin chains", () => {
  it("covers the quick-access chains with native symbol and decimals", () => {
    const byId = new Map(BUILTIN_CHAINS.map((c) => [c.id, c]));
    expect(byId.get(137)?.symbol).toBe("POL");
    expect(byId.get(56)?.symbol).toBe("BNB");
    expect(byId.get(1)?.decimals).toBe(18);
    expect(byId.get(11155111)?.testnet).toBe(true);
    expect(byId.get(137)?.testnet).toBe(false);
  });
  it("maps USDT for BSC and Polygon (decimals are read on-chain later)", () => {
    expect(KNOWN_USDT[56]).toBe("0x55d398326f99059fF775485246999027B3197955");
    expect(KNOWN_USDT[137]).toBe("0xc2132D05D31c914a87C6611C10748AEb04B58e8F");
  });
});

describe("sanitizeChainlist", () => {
  it("keeps hostile names as inert strings (rendering escapes them)", () => {
    const [c] = sanitizeChainlist([entry({ name: "<img src=x onerror=alert(1)>" })]);
    expect(c.name).toBe("<img src=x onerror=alert(1)>");
  });
  it("drops non-https icons and javascript: icons, keeps https", () => {
    const out = sanitizeChainlist([
      entry({ chainId: 1, icon: "javascript:alert(1)" }),
      entry({ chainId: 2, icon: "http://evil.example/x.png" }),
      entry({ chainId: 3, icon: "https://ok.example/x.png" }),
    ]);
    expect(out.map((c) => c.icon)).toEqual([undefined, undefined, "https://ok.example/x.png"]);
  });
  it("turns chainlist icon slugs into https llamao URLs", () => {
    const [c] = sanitizeChainlist([entry({ icon: "polygon" })]);
    expect(c.icon).toBe("https://icons.llamao.fi/icons/chains/rsz_polygon.jpg");
  });
  it("keeps only https RPC urls and drops chains left with none", () => {
    const out = sanitizeChainlist([
      entry({ chainId: 1, rpc: [{ url: "http://insecure" }, { url: "https://ok.example" }, { url: "wss://ws.example" }] }),
      entry({ chainId: 2, rpc: [{ url: "http://insecure" }] }),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].rpc).toEqual(["https://ok.example"]);
  });
  it("drops entries without a valid chainId or native currency", () => {
    const out = sanitizeChainlist([
      entry({ chainId: undefined }),
      entry({ chainId: -5 }),
      entry({ chainId: 7, nativeCurrency: undefined }),
      entry({ chainId: 8 }),
    ]);
    expect(out.map((c) => c.id)).toEqual([8]);
  });
  it("truncates long names and symbols", () => {
    const [c] = sanitizeChainlist([entry({ name: "x".repeat(200), nativeCurrency: { symbol: "Y".repeat(40), decimals: 18 } })]);
    expect(c.name).toHaveLength(64);
    expect(c.symbol).toHaveLength(12);
  });
  it("returns [] for non-array input", () => {
    expect(sanitizeChainlist({} as unknown)).toEqual([]);
    expect(sanitizeChainlist(null)).toEqual([]);
  });
  it("flags testnets by name", () => {
    const out = sanitizeChainlist([entry({ chainId: 1, name: "Foo Sepolia" }), entry({ chainId: 2, name: "Foo Mainnet" })]);
    expect(out.map((c) => c.testnet)).toEqual([true, false]);
  });
});

describe("searchChains", () => {
  it("excludes testnets when asked and matches by name or id", () => {
    expect(searchChains(BUILTIN_CHAINS, "poly", false).every((c) => !c.testnet)).toBe(true);
    expect(searchChains(BUILTIN_CHAINS, "poly", false).map((c) => c.id)).toContain(137);
    expect(searchChains(BUILTIN_CHAINS, "poly", true).map((c) => c.id)).toContain(80002);
    expect(searchChains(BUILTIN_CHAINS, "56", true).map((c) => c.id)).toContain(56);
  });
});

describe("fetchChainlist", () => {
  it("falls back to the built-in list when the network fails", async () => {
    const { fetchChainlist } = await import("./chainlist");
    const original = globalThis.fetch;
    globalThis.fetch = (() => Promise.reject(new Error("offline"))) as typeof fetch;
    try {
      expect(await fetchChainlist()).toBe(BUILTIN_CHAINS);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe("sanitizeChainlist native decimals", () => {
  const mk = (decimals: unknown) => ({ chainId: 7, name: "X", nativeCurrency: { symbol: "X", decimals }, rpc: ["https://r.example"] });
  it("drops entries whose decimals are not a small non-negative integer", () => {
    for (const d of [18.5, -1, 1e9, 37, "18"]) expect(sanitizeChainlist([mk(d)])).toEqual([]);
    expect(sanitizeChainlist([mk(18)])).toHaveLength(1);
  });
});
