import { describe, expect, it } from "vitest";
import { createHistory, type HistoryEntry } from "./history";

const entry = (n: number): HistoryEntry => ({
  time: n,
  chainId: 1,
  token: "ETH",
  from: "0xa",
  to: "0xb",
  amount: "1",
  status: "ok",
  hash: "0x" + n,
});

describe("createHistory", () => {
  it("keeps entries in insertion order and hands out copies", () => {
    const h = createHistory();
    h.add(entry(1));
    h.add(entry(2));
    const all = h.all();
    expect(all.map((e) => e.time)).toEqual([1, 2]);
    all.pop();
    expect(h.all()).toHaveLength(2);
  });
  it("clear() empties it", () => {
    const h = createHistory();
    h.add(entry(1));
    h.clear();
    expect(h.all()).toEqual([]);
  });
  it("is capped so a long session cannot grow without bound", () => {
    const h = createHistory(3);
    for (let i = 1; i <= 5; i++) h.add(entry(i));
    expect(h.all().map((e) => e.time)).toEqual([3, 4, 5]);
  });
});
