export type AmountErrorCode = "empty" | "format" | "precision" | "nonpositive";

export class AmountError extends Error {
  constructor(
    public readonly code: AmountErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AmountError";
  }
}

const DECIMAL = /^\d+(\.\d+)?$/;

/** Parse a user-typed decimal string into base units. Never touches floats. */
export function parseAmount(input: string, decimals: number): bigint {
  const text = input.trim();
  if (text === "") throw new AmountError("empty", "Enter an amount");
  if (text.startsWith("-")) throw new AmountError("nonpositive", "Amount must be greater than 0");
  if (!DECIMAL.test(text)) throw new AmountError("format", "Use digits and a dot, e.g. 0.25");
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > decimals) {
    throw new AmountError("precision", `At most ${decimals} decimal places for this token`);
  }
  const value = BigInt(whole + fraction.padEnd(decimals, "0"));
  if (value === 0n) throw new AmountError("nonpositive", "Amount must be greater than 0");
  return value;
}

/** Format base units for display; truncates (never rounds up) past maxFraction. */
export function formatAmount(value: bigint, decimals: number, maxFraction = 6): string {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const fraction = (value % base).toString().padStart(decimals, "0").slice(0, maxFraction);
  const trimmed = fraction.replace(/0+$/, "");
  if (trimmed === "" && value !== 0n && whole === 0n) {
    return `<0.${"0".repeat(Math.max(maxFraction - 1, 0))}1`;
  }
  return trimmed === "" ? whole.toString() : `${whole}.${trimmed}`;
}
