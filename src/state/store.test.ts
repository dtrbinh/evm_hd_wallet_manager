import { describe, expect, it, vi } from "vitest";
import { BUILTIN_CHAINS } from "../chains/builtin";
import { fakeProvider } from "../tx/fakeProvider";
import { createAppStore, validateRange } from "./store";

const PHRASE = "test test test test test test test test test test test junk";
const make = () => createAppStore({ connect: vi.fn(async () => ({ provider: {} as never, url: "https://rpc" })), idle: { start: vi.fn(() => ({ touch() {}, extend() {}, stop() {} })) } as never });

describe("validateRange", () => {
  it("accepts from..to up to 100 wallets", () => {
    expect(validateRange(0, 9)).toBeNull();
    expect(validateRange(5, 104)).toBeNull();
  });
  it("rejects bad ranges", () => {
    expect(validateRange(-1, 5)).toMatch(/index/i);
    expect(validateRange(5, 2)).toMatch(/from/i);
    expect(validateRange(0, 100)).toMatch(/100/);
    expect(validateRange(0.5, 3)).toMatch(/index/i);
    expect(validateRange(0, 10_001)).toMatch(/100/);
  });
});

describe("app store", () => {
  it("starts locked on Polygon with no wallets", () => {
    const s = make().getState();
    expect(s.vault).toBeNull();
    expect(s.wallets).toEqual([]);
    expect(s.chain.id).toBe(137);
    expect(s.token).toEqual({ address: null, symbol: "POL", decimals: 18 });
  });

  it("unlock derives the requested range and exposes addresses only", () => {
    const store = make();
    const res = store.unlock(PHRASE, { from: 0, to: 2 });
    expect(res).toEqual({ ok: true });
    const s = store.getState();
    expect(s.wallets.map((w) => w.index)).toEqual([0, 1, 2]);
    expect(s.wallets[0].address).toBe("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
    expect(JSON.stringify(s.wallets)).not.toMatch(/0x[0-9a-fA-F]{64}/);
  });

  it("returns an error and stays locked for a bad phrase, without echoing it", () => {
    const store = make();
    const res = store.unlock("definitely not valid words here nope nope nope nope nope nope", { from: 0, to: 1 });
    expect(res.ok).toBe(false);
    expect(JSON.stringify(res)).not.toContain("nope");
    expect(store.getState().vault).toBeNull();
  });

  it("returns an error for a bad range", () => {
    const res = make().unlock(PHRASE, { from: 3, to: 1 });
    expect(res.ok).toBe(false);
  });

  it("lock() drops the vault and wallets and notifies subscribers", () => {
    const store = make();
    store.unlock(PHRASE, { from: 0, to: 1 });
    const vault = store.getState().vault!;
    const seen: boolean[] = [];
    store.subscribe(() => seen.push(store.getState().vault === null));
    store.lock();
    expect(store.getState().vault).toBeNull();
    expect(store.getState().wallets).toEqual([]);
    expect(() => vault.address(0)).toThrow(/locked/i);
    expect(seen).toContain(true);
  });

  it("changing chain resets the token to native and clears balances", async () => {
    const store = make();
    store.unlock(PHRASE, { from: 0, to: 1 });
    const bsc = BUILTIN_CHAINS.find((c) => c.id === 56)!;
    await store.setChain(bsc);
    const s = store.getState();
    expect(s.chain.id).toBe(56);
    expect(s.token).toEqual({ address: null, symbol: "BNB", decimals: 18 });
    expect(s.wallets.every((w) => w.native === null && w.token === null)).toBe(true);
    expect(s.conn.status).toBe("ready");
  });

  it("surfaces a connection failure on setChain instead of throwing", async () => {
    const store = createAppStore({ connect: vi.fn(async () => { throw new Error("No working RPC for X"); }), idle: { start: vi.fn() } as never });
    await store.setChain(BUILTIN_CHAINS[0]);
    expect(store.getState().conn).toMatchObject({ status: "error", error: "No working RPC for X" });
  });
});

describe("store safety", () => {
  it("ignores a token load that finishes after the network changed", async () => {
    const slow = fakeProvider({ delayMs: 20 }).provider;
    const s = createAppStore({ connect: vi.fn(async () => ({ provider: slow as never, url: "https://rpc" })), idle: { start: vi.fn(() => ({ touch() {}, extend() {}, stop() {} })) } as never });
    await s.setChain(BUILTIN_CHAINS[0]);
    const pending = s.loadToken("0xc2132D05D31c914a87C6611C10748AEb04B58e8F");
    await s.setChain(BUILTIN_CHAINS[1]);
    await expect(pending).rejects.toThrow(/network changed/i);
    expect(s.getState().token.address).toBeNull();
  });

  it("does not idle-lock while a batch is running, and lock() aborts it", () => {
    let onLock: () => void = () => {};
    const s = createAppStore({
      connect: vi.fn(async () => ({ provider: {} as never, url: "u" })),
      idle: { start: vi.fn((o: { onLock(): void }) => ((onLock = o.onLock), { touch() {}, extend() {}, stop() {} })) } as never,
    });
    s.unlock(PHRASE, { from: 0, to: 0 });
    const signal = s.beginBatch();
    onLock();
    expect(s.getState().vault).not.toBeNull();
    expect(signal.aborted).toBe(false);
    s.lock();
    expect(signal.aborted).toBe(true);
    s.unlock(PHRASE, { from: 0, to: 0 });
    s.endBatch();
    onLock();
    expect(s.getState().vault).toBeNull();
  });
});
