export type FeeSettings =
  | { kind: "eip1559"; maxFeePerGas: bigint; maxPriorityFeePerGas: bigint }
  | { kind: "legacy"; gasPrice: bigint };

export type RawFeeData = {
  gasPrice: bigint | null;
  maxFeePerGas: bigint | null;
  maxPriorityFeePerGas: bigint | null;
};

const bump = (v: bigint, percent: number) => (v * BigInt(100 + percent)) / 100n;

/** Choose EIP-1559 fees when the chain reports them, else legacy gasPrice. Bump is an integer percent. */
export function pickFees(fd: RawFeeData, bumpPercent = 10): FeeSettings {
  if (!Number.isInteger(bumpPercent) || bumpPercent < 0) throw new Error("Fee bump must be a non-negative integer percent");
  if (fd.maxFeePerGas !== null && fd.maxPriorityFeePerGas !== null) {
    return {
      kind: "eip1559",
      maxFeePerGas: bump(fd.maxFeePerGas, bumpPercent),
      maxPriorityFeePerGas: bump(fd.maxPriorityFeePerGas, bumpPercent),
    };
  }
  if (fd.gasPrice !== null) return { kind: "legacy", gasPrice: bump(fd.gasPrice, bumpPercent) };
  throw new Error("The node returned no fee data");
}

/** Actual fee paid, from the receipt (not the gas limit). */
export const txCost = (gasUsed: bigint, effectiveGasPrice: bigint): bigint => gasUsed * effectiveGasPrice;
