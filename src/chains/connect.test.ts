import { describe, expect, it } from "vitest";
import { BUILTIN_CHAINS } from "./builtin";
import { connectToChain, type RpcLike } from "./connect";

const chain = { ...BUILTIN_CHAINS.find((c) => c.id === 56)!, rpc: ["https://a.example", "https://b.example", "https://c.example"] };

const rpc = (over: Partial<{ chainId: string; block: number; hang: boolean; fail: boolean }> = {}): RpcLike & { destroyed: boolean } => ({
  destroyed: false,
  send: async (method) => {
    if (over.hang) return new Promise(() => {});
    if (over.fail) throw new Error("connection refused");
    if (method === "eth_chainId") return over.chainId ?? "0x38";
    throw new Error("unexpected " + method);
  },
  getBlockNumber: async () => over.block ?? 100,
  destroy() {
    this.destroyed = true;
  },
});

describe("connectToChain", () => {
  it("uses the first healthy RPC", async () => {
    const made: string[] = [];
    const res = await connectToChain(chain, (url) => (made.push(url), rpc()));
    expect(res.url).toBe("https://a.example");
    expect(made).toEqual(["https://a.example"]);
  });
  it("skips an RPC that is down and cleans it up", async () => {
    const providers: Record<string, ReturnType<typeof rpc>> = { "https://a.example": rpc({ fail: true }), "https://b.example": rpc() };
    const res = await connectToChain(chain, (url) => providers[url]);
    expect(res.url).toBe("https://b.example");
    expect(providers["https://a.example"].destroyed).toBe(true);
  });
  it("rejects an RPC that answers for a different chain id", async () => {
    const providers: Record<string, ReturnType<typeof rpc>> = { "https://a.example": rpc({ chainId: "0x1" }), "https://b.example": rpc() };
    const res = await connectToChain(chain, (url) => providers[url]);
    expect(res.url).toBe("https://b.example");
  });
  it("gives up on a hanging RPC after the timeout", async () => {
    const providers: Record<string, ReturnType<typeof rpc>> = { "https://a.example": rpc({ hang: true }), "https://b.example": rpc() };
    const res = await connectToChain(chain, (url) => providers[url], 30);
    expect(res.url).toBe("https://b.example");
  });
  it("throws a clear error when none work", async () => {
    await expect(connectToChain(chain, () => rpc({ fail: true }), 30)).rejects.toThrow(/No working RPC for BNB Smart Chain/);
  });
  it("throws when the chain has no RPC endpoints", async () => {
    await expect(connectToChain({ ...chain, rpc: [] }, () => rpc())).rejects.toThrow(/No working RPC/);
  });
});
