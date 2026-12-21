import { isAddress } from "ethers";
import type { FeeSettings } from "./fees";
import type { TokenInfo } from "./token";
import type { sendTransfer, TxSigner } from "./transfer";

export type BatchItem = { index: number; from: TxSigner; to: string; amount: bigint };
export type ItemResult = { index: number; status: "ok" | "failed" | "unconfirmed" | "skipped"; hash?: string; fee?: bigint; error?: string };
export type BatchUpdate = Omit<ItemResult, "status"> & { state: "pending" | "sent" | "done"; status?: ItemResult["status"] };

export type BatchDeps = {
  send: typeof sendTransfer;
  getNonce(address: string): Promise<number>;
  onUpdate(update: BatchUpdate): void;
  fees?: FeeSettings;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** How many senders run at once (default 5), so public RPCs are not flooded. */
  concurrency?: number;
};

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Runs transfers. Items of one sender go out in order with a managed nonce; senders run in parallel.
 * After any failure the next nonce is re-read from the chain, so a revert never leaves a gap
 * and a broadcast-then-timeout never causes a duplicate nonce.
 */
export async function runBatch(items: BatchItem[], token: TokenInfo, deps: BatchDeps): Promise<ItemResult[]> {
  const results = new Map<number, ItemResult>();
  for (const it of items) deps.onUpdate({ index: it.index, state: "pending" });

  const groups = new Map<string, BatchItem[]>();
  for (const it of items) {
    const key = it.from.address.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }

  const finish = (r: ItemResult) => {
    results.set(r.index, r);
    deps.onUpdate({ ...r, state: "done" });
  };

  const runSender = async (queue: BatchItem[]) => {
    let nonce: number | null = null;
    let nonceError: string | null = null;
    try {
      nonce = await deps.getNonce(queue[0].from.address);
    } catch (e) {
      nonceError = `Could not read nonce: ${message(e)}`;
    }
    for (const it of queue) {
      if (deps.signal?.aborted) {
        finish({ index: it.index, status: "skipped" });
        continue;
      }
      if (nonce === null) {
        finish({ index: it.index, status: "failed", error: nonceError ?? "Nonce unavailable" });
        continue;
      }
      let sentHash: string | undefined;
      try {
        const res = await deps.send(it.from, token, it.to, it.amount, {
          fees: deps.fees,
          nonce,
          timeoutMs: deps.timeoutMs,
          onSent: (hash) => {
            sentHash = hash;
            deps.onUpdate({ index: it.index, state: "sent", hash });
          },
        });
        nonce += 1;
        finish({ index: it.index, status: "ok", hash: res.hash, fee: res.fee });
      } catch (e) {
        // After broadcast the hash is kept. A revert is final; anything else (timeout, RPC error) is unknown, not failed.
        const reverted = message(e).startsWith("Transaction reverted");
        finish({ index: it.index, status: sentHash && !reverted ? "unconfirmed" : "failed", hash: sentHash, error: message(e) });
        try {
          nonce = await deps.getNonce(it.from.address);
        } catch (re) {
          nonce = null;
          nonceError = `Could not re-read nonce after a failure: ${message(re)}`;
        }
      }
    }
  };

  const queues = [...groups.values()];
  let next = 0;
  const worker = async () => {
    while (next < queues.length) await runSender(queues[next++]);
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(deps.concurrency ?? 5, queues.length)) }, worker));
  return items.map((it) => results.get(it.index) ?? { index: it.index, status: "skipped" as const });
}

/** Human-readable problems that must be fixed before any funds move. Empty array means OK. */
export function validateBatch(
  items: BatchItem[],
  token: TokenInfo,
  balances: Map<string, bigint>,
  gasReserve: bigint,
): string[] {
  if (items.length === 0) return ["No transfers to send"];
  const errors: string[] = [];
  const seen = new Set<string>();
  const totals = new Map<string, { sum: bigint; count: bigint }>();

  for (const it of items) {
    const from = it.from.address.toLowerCase();
    if (it.amount <= 0n) errors.push(`Transfer ${it.index}: amount must be greater than 0`);
    if (!isAddress(it.to)) errors.push(`Transfer ${it.index}: invalid receiver address`);
    const key = `${from}>${it.to.toLowerCase()}`;
    if (seen.has(key)) errors.push(`Transfer ${it.index}: duplicate of an earlier transfer to the same address`);
    seen.add(key);
    const t = totals.get(from) ?? { sum: 0n, count: 0n };
    totals.set(from, { sum: t.sum + it.amount, count: t.count + 1n });
  }

  for (const [from, t] of totals) {
    const balance = balances.get(from);
    if (balance === undefined) {
      errors.push(`Balance of ${from} is unknown; refresh balances first`);
      continue;
    }
    const need = token.address === null ? t.sum + gasReserve * t.count : t.sum;
    if (balance < need) errors.push(`Insufficient balance for ${from}: needs ${need} base units, has ${balance}`);
  }
  return errors;
}
