import { isAddress } from "ethers";
import { AmountError, parseAmount } from "./amount";

export type ReceiverRow = { to: string; amount: bigint };

/** One receiver per line: "address, amount" or "address amount" (amount optional when a default exists). Extra text is an error, never ignored. */
export function parseReceiverLines(text: string, defaultAmount: bigint | null, decimals: number): { rows: ReceiverRow[]; errors: string[] } {
  const rows: ReceiverRow[] = [];
  const errors: string[] = [];
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line, i) => {
      const where = `Line ${i + 1}`;
      const parts = line.split(/\s*[\s,;]\s*/).filter(Boolean);
      if (parts.length > 2) return void errors.push(`${where}: unexpected text after the amount`);
      const [addr, amt] = parts;
      if (!isAddress(addr)) return void errors.push(`${where}: invalid address`);
      if (amt === undefined) {
        if (defaultAmount === null) return void errors.push(`${where}: no amount (set a default amount or add one to the line)`);
        return void rows.push({ to: addr, amount: defaultAmount });
      }
      try {
        rows.push({ to: addr, amount: parseAmount(amt, decimals) });
      } catch (e) {
        errors.push(`${where}: ${e instanceof AmountError ? e.message : "invalid amount"}`);
      }
    });
  return { rows, errors };
}
