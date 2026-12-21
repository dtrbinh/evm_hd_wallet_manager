import { describe, expect, it } from "vitest";
import { pickFees, txCost } from "./fees";

const gwei = (n: number) => BigInt(n) * 10n ** 9n;

describe("pickFees", () => {
  it("prefers EIP-1559 and bumps both fields by the percent, in integer math", () => {
    const fees = pickFees({ gasPrice: gwei(30), maxFeePerGas: gwei(40), maxPriorityFeePerGas: gwei(2) });
    expect(fees).toEqual({ kind: "eip1559", maxFeePerGas: gwei(44), maxPriorityFeePerGas: 2200000000n });
  });
  it("falls back to legacy gasPrice, bumped", () => {
    expect(pickFees({ gasPrice: gwei(10), maxFeePerGas: null, maxPriorityFeePerGas: null })).toEqual({
      kind: "legacy",
      gasPrice: gwei(11),
    });
  });
  it("uses legacy when only one of the EIP-1559 fields is present", () => {
    expect(pickFees({ gasPrice: gwei(10), maxFeePerGas: gwei(20), maxPriorityFeePerGas: null }).kind).toBe("legacy");
  });
  it("honours a custom bump, including 0", () => {
    expect(pickFees({ gasPrice: gwei(10), maxFeePerGas: null, maxPriorityFeePerGas: null }, 0)).toEqual({
      kind: "legacy",
      gasPrice: gwei(10),
    });
  });
  it("throws when the node returned no fee data at all", () => {
    expect(() => pickFees({ gasPrice: null, maxFeePerGas: null, maxPriorityFeePerGas: null })).toThrow(/fee/i);
  });
  it("rejects a negative bump", () => {
    expect(() => pickFees({ gasPrice: gwei(1), maxFeePerGas: null, maxPriorityFeePerGas: null }, -1)).toThrow();
  });
});

describe("txCost", () => {
  it("is gasUsed times the effective gas price", () => {
    expect(txCost(21000n, gwei(30))).toBe(630000000000000n);
  });
});
