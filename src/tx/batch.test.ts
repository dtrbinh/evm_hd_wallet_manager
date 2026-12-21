import { getAddress } from "ethers";
import { describe, expect, it, vi } from "vitest";
import { runBatch, validateBatch, type BatchItem } from "./batch";
import type { sendTransfer, TxSigner } from "./transfer";

const addr = (n: number) => getAddress("0x" + n.toString(16).padStart(40, "0"));
const NATIVE = { address: null, symbol: "ETH", decimals: 18 };
const signerAt = (n: number): TxSigner => ({ address: addr(n) } as TxSigner);
const item = (from: number, to: number, amount = 1n, index = from * 100 + to): BatchItem => ({ index, from: signerAt(from), to: addr(to), amount });

/** A tiny chain: nonce state advances only when a send really lands (or when the test says it was broadcast). */
function chain(start: Record<number, number>, behaviour: { fail?: Set<number>; failButConsumes?: Set<number>; delayMs?: number } = {}) {
  const nonces = new Map(Object.entries(start).map(([k, v]) => [addr(Number(k)), v]));
  const log: Array<{ index: string; nonce: number }> = [];
  const live = { now: 0, max: 0 };
  const send = vi.fn(async (signer: TxSigner, _t: unknown, to: string, _a: bigint, opts: { nonce?: number; onSent?: (h: string) => void }) => {
    live.now++;
    live.max = Math.max(live.max, live.now);
    try {
      if (behaviour.delayMs) await new Promise((r) => setTimeout(r, behaviour.delayMs));
      const key = `${signer.address}>${to}`;
      const id = [...behaviour.fail ?? [], ...behaviour.failButConsumes ?? []].find((n) => to === addr(n));
      log.push({ index: key, nonce: opts.nonce! });
      if (opts.nonce !== nonces.get(signer.address)) throw new Error(`nonce too ${opts.nonce! > nonces.get(signer.address)! ? "high (stuck)" : "low"}`);
      if (id !== undefined && behaviour.fail?.has(id)) throw new Error("reverted");
      nonces.set(signer.address, opts.nonce! + 1);
      if (id !== undefined && behaviour.failButConsumes?.has(id)) throw new Error("timeout after broadcast");
      opts.onSent?.("0xh" + log.length);
      return { hash: "0xh" + log.length, gasUsed: 21000n, fee: 5n };
    } finally {
      live.now--;
    }
  });
  return { send: send as unknown as typeof sendTransfer, getNonce: async (a: string) => nonces.get(getAddress(a))!, log, live, nonces };
}

describe("runBatch", () => {
  it("gives the same sender consecutive nonces, in order", async () => {
    const c = chain({ 1: 10 });
    const res = await runBatch([item(1, 2), item(1, 3), item(1, 4)], NATIVE, { ...c, onUpdate: () => {} });
    expect(res.map((r) => r.status)).toEqual(["ok", "ok", "ok"]);
    expect(c.log.map((l) => l.nonce)).toEqual([10, 11, 12]);
  });

  it("runs different senders in parallel", async () => {
    const c = chain({ 1: 0, 2: 0 }, { delayMs: 10 });
    await runBatch([item(1, 9), item(2, 9)], NATIVE, { ...c, onUpdate: () => {} });
    expect(c.live.max).toBe(2);
  });

  it("a reverted tx does not burn a nonce: the next one re-reads the chain and still lands", async () => {
    const c = chain({ 1: 10 }, { fail: new Set([3]) });
    const res = await runBatch([item(1, 2), item(1, 3), item(1, 4)], NATIVE, { ...c, onUpdate: () => {} });
    expect(res.map((r) => r.status)).toEqual(["ok", "failed", "ok"]);
    expect(res[1].error).toMatch(/reverted/);
    expect(c.log.map((l) => l.nonce)).toEqual([10, 11, 11]);
  });

  it("when a failed tx did consume its nonce (broadcast then timed out), the next uses the advanced nonce", async () => {
    const c = chain({ 1: 10 }, { failButConsumes: new Set([3]) });
    const res = await runBatch([item(1, 2), item(1, 3), item(1, 4)], NATIVE, { ...c, onUpdate: () => {} });
    expect(res.map((r) => r.status)).toEqual(["ok", "failed", "ok"]);
    expect(c.log.map((l) => l.nonce)).toEqual([10, 11, 12]);
  });

  it("reports pending for everything first, then sent and done per item, in the caller's index space", async () => {
    const c = chain({ 1: 0 });
    const events: Array<[number, string]> = [];
    await runBatch([item(1, 2, 1n, 40), item(1, 3, 1n, 41)], NATIVE, { ...c, onUpdate: (r) => events.push([r.index, r.state]) });
    expect(events.slice(0, 2)).toEqual([[40, "pending"], [41, "pending"]]);
    expect(events.filter(([, s]) => s === "done").map(([i]) => i)).toEqual([40, 41]);
    expect(events.some(([, s]) => s === "sent")).toBe(true);
  });

  it("abort skips everything not yet started", async () => {
    const c = chain({ 1: 0 });
    const ac = new AbortController();
    const res = await runBatch([item(1, 2), item(1, 3), item(1, 4)], NATIVE, {
      ...c,
      signal: ac.signal,
      onUpdate: (r) => {
        if (r.state === "done" && r.status === "ok") ac.abort();
      },
    });
    expect(res.map((r) => r.status)).toEqual(["ok", "skipped", "skipped"]);
  });

  it("returns results in the input order", async () => {
    const c = chain({ 1: 0, 2: 0 }, { delayMs: 3 });
    const res = await runBatch([item(1, 9, 1n, 5), item(2, 9, 1n, 6), item(1, 8, 1n, 7)], NATIVE, { ...c, onUpdate: () => {} });
    expect(res.map((r) => r.index)).toEqual([5, 6, 7]);
  });
});

describe("validateBatch", () => {
  const bal = (pairs: Array<[number, bigint]>) => new Map(pairs.map(([n, v]) => [addr(n).toLowerCase(), v]));
  const gas = 10n;

  it("accepts a funded batch", () => {
    expect(validateBatch([item(1, 2, 5n), item(1, 3, 5n)], NATIVE, bal([[1, 100n]]), gas)).toEqual([]);
  });
  it("flags native balance that cannot cover amounts plus gas for every tx", () => {
    const errs = validateBatch([item(1, 2, 45n), item(1, 3, 45n)], NATIVE, bal([[1, 100n]]), gas);
    expect(errs.join(" ")).toMatch(/insufficient/i);
  });
  it("for tokens, the gas reserve is not charged against the token balance", () => {
    const tok = { address: addr(0xabc), symbol: "USDT", decimals: 18 };
    expect(validateBatch([item(1, 2, 50n), item(1, 3, 50n)], tok, bal([[1, 100n]]), gas)).toEqual([]);
  });
  it("flags zero amounts, malformed receivers, duplicates and unknown balances", () => {
    const bad: BatchItem = { index: 9, from: signerAt(1), to: "0x123", amount: 1n };
    expect(validateBatch([item(1, 2, 0n)], NATIVE, bal([[1, 100n]]), gas).join()).toMatch(/amount/i);
    expect(validateBatch([bad], NATIVE, bal([[1, 100n]]), gas).join()).toMatch(/address/i);
    expect(validateBatch([item(1, 2), item(1, 2)], NATIVE, bal([[1, 100n]]), gas).join()).toMatch(/duplicate/i);
    expect(validateBatch([item(1, 2)], NATIVE, bal([]), gas).join()).toMatch(/balance/i);
  });
  it("rejects an empty batch", () => {
    expect(validateBatch([], NATIVE, bal([]), gas).join()).toMatch(/no transfers/i);
  });
});

describe("runBatch after-broadcast outcomes and concurrency", () => {
  const stub = (err: string) =>
    (async (_s: TxSigner, _t: unknown, _to: string, _a: bigint, opts: { onSent?: (h: string) => void }) => {
      opts.onSent?.("0xabc");
      throw new Error(err);
    }) as unknown as typeof sendTransfer;

  it("keeps the hash and calls a wait timeout 'unconfirmed', not 'failed'", async () => {
    const [r] = await runBatch([item(1, 2)], NATIVE, { send: stub("timeout waiting for receipt"), getNonce: async () => 0, onUpdate: () => {} });
    expect(r).toMatchObject({ status: "unconfirmed", hash: "0xabc" });
  });

  it("keeps the hash of a reverted transaction and calls it 'failed'", async () => {
    const [r] = await runBatch([item(1, 2)], NATIVE, { send: stub("Transaction reverted on-chain"), getNonce: async () => 0, onUpdate: () => {} });
    expect(r).toMatchObject({ status: "failed", hash: "0xabc" });
  });

  it("limits how many senders run at once", async () => {
    const c = chain({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }, { delayMs: 10 });
    await runBatch([1, 2, 3, 4, 5, 6].map((n) => item(n, 9)), NATIVE, { ...c, onUpdate: () => {}, concurrency: 2 });
    expect(c.live.max).toBe(2);
  });
});
