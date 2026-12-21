import { describe, expect, it } from "vitest";
import { parseReceiverLines } from "./receivers";

const A = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

describe("parseReceiverLines", () => {
  it("reads 'address, amount' and 'address amount'", () => {
    const r = parseReceiverLines(`${A}, 0.5\n${A} 2`, null, 18);
    expect(r.errors).toEqual([]);
    expect(r.rows.map((x) => x.amount)).toEqual([5n * 10n ** 17n, 2n * 10n ** 18n]);
  });
  it("uses the default amount when a line has none", () => {
    expect(parseReceiverLines(A, 7n, 6).rows[0].amount).toBe(7n);
  });
  it("rejects extra text instead of silently dropping it ('1,5' must not become 1)", () => {
    const r = parseReceiverLines(`${A}, 1,5`, null, 18);
    expect(r.rows).toEqual([]);
    expect(r.errors[0]).toMatch(/Line 1/);
  });
  it("rejects a bad address and a missing amount", () => {
    expect(parseReceiverLines("0x123, 1", null, 18).errors[0]).toMatch(/address/i);
    expect(parseReceiverLines(A, null, 18).errors[0]).toMatch(/amount/i);
  });
});
