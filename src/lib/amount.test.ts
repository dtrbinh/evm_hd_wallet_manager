import { describe, expect, it } from "vitest";
import { AmountError, formatAmount, parseAmount } from "./amount";

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof AmountError ? e.code : "other";
  }
  return "none";
};

describe("parseAmount", () => {
  it("parses exactly for 18 decimals", () => {
    expect(parseAmount("0.1", 18)).toBe(100000000000000000n);
  });
  it("parses for 6 decimals", () => {
    expect(parseAmount("1", 6)).toBe(1000000n);
    expect(parseAmount("1.5", 6)).toBe(1500000n);
  });
  it("is exact where floats are not (0.1 + 0.2 style inputs)", () => {
    expect(parseAmount("0.30000000000000004", 18)).toBe(300000000000000040n);
  });
  it("trims whitespace", () => {
    expect(parseAmount("  2 ", 6)).toBe(2000000n);
  });
  it("rejects empty input", () => {
    expect(code(() => parseAmount("", 6))).toBe("empty");
    expect(code(() => parseAmount("   ", 6))).toBe("empty");
  });
  it("rejects zero and negatives", () => {
    expect(code(() => parseAmount("0", 6))).toBe("nonpositive");
    expect(code(() => parseAmount("0.000", 6))).toBe("nonpositive");
    expect(code(() => parseAmount("-1", 6))).toBe("nonpositive");
  });
  it("rejects comma decimals, exponents and text", () => {
    for (const bad of ["1,5", "abc", "1e-7", "1.", ".5", "1.2.3", "0x10"]) {
      expect(code(() => parseAmount(bad, 6))).toBe("format");
    }
  });
  it("rejects more fraction digits than the token supports", () => {
    expect(code(() => parseAmount("0.1234567", 6))).toBe("precision");
    expect(code(() => parseAmount("1.5", 0))).toBe("precision");
  });
});

describe("formatAmount", () => {
  it("formats whole and fractional values", () => {
    expect(formatAmount(1500000n, 6)).toBe("1.5");
    expect(formatAmount(10n ** 18n, 18)).toBe("1");
    expect(formatAmount(0n, 18)).toBe("0");
  });
  it("shows dust as a lower bound instead of zero", () => {
    expect(formatAmount(1n, 18, 6)).toBe("<0.000001");
  });
  it("truncates, never rounds up, past maxFraction", () => {
    expect(formatAmount(1999999999999999999n, 18, 6)).toBe("1.999999");
  });
  it("handles zero decimals", () => {
    expect(formatAmount(42n, 0)).toBe("42");
  });
});
