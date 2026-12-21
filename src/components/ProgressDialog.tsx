"use client";
import { useEffect, useRef, useState } from "react";
import { explorerLink, shortAddr } from "../lib/addr";
import { formatAmount } from "../lib/amount";
import { appStore } from "../state/store";
import type { Chain } from "../chains/types";
import type { TokenInfo } from "../tx/token";
import { runBatch, type BatchItem, type BatchUpdate, type ItemResult } from "../tx/batch";
import type { FeeSettings } from "../tx/fees";
import { sendTransfer } from "../tx/transfer";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { Icon } from "./ui/Icon";
import { Progress } from "./ui/Progress";
import { Table, Td, Th } from "./ui/Table";

type Row = { state: BatchUpdate["state"]; status?: ItemResult["status"]; hash?: string; fee?: bigint; error?: string };

export function ProgressDialog({ items, fees, chain, token, onClose }: { items: BatchItem[]; fees: FeeSettings; chain: Chain; token: TokenInfo; onClose(): void }) {
  const [rows, setRows] = useState<Record<number, Row>>({});
  const [finished, setFinished] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const provider = appStore.getState().provider;
    const local = new AbortController();
    abort.current = local;
    if (!provider) {
      setFinished(true);
      return;
    }
    // While the batch runs the idle lock is paused; lock() (manual) aborts it through this signal.
    const storeSignal = appStore.beginBatch();
    storeSignal.addEventListener("abort", () => local.abort());
    void runBatch(items, token, {
      send: sendTransfer,
      getNonce: (a) => provider.getTransactionCount(a, "pending"),
      onUpdate: (u) => {
        setRows((r) => ({ ...r, [u.index]: { ...r[u.index], ...u } }));
        // Record each transfer the moment it settles, so a lock or crash cannot lose the record.
        if (u.state === "done" && u.status && u.status !== "skipped") {
          const it = items.find((x) => x.index === u.index)!;
          appStore.addHistory({
            time: Date.now(),
            chainId: chain.id,
            token: token.symbol,
            from: it.from.address,
            to: it.to,
            amount: formatAmount(it.amount, token.decimals, token.decimals),
            hash: u.hash,
            status: u.status,
            error: u.error,
          });
        }
      },
      fees,
      signal: local.signal,
    }).finally(() => {
      appStore.endBatch();
      setFinished(true);
      void appStore.refreshBalances();
    });
  }, [items, fees, token, chain.id]);

  const all = Object.values(rows);
  const done = all.filter((r) => r.state === "done").length;
  const ok = all.filter((r) => r.status === "ok").length;
  const failed = all.filter((r) => r.status === "failed").length;
  const unconfirmed = all.filter((r) => r.status === "unconfirmed").length;
  const feeTotal = all.reduce((s, r) => s + (r.fee ?? 0n), 0n);

  return (
    <Dialog open onClose={onClose} title={finished ? "Transfers finished" : "Sending…"} dismissible={finished}>
      <div className="flex flex-col gap-4">
        <Progress value={done} max={items.length} label="Transfers completed" />
        <div aria-live="polite"><Table caption="Transfer progress">
          <thead><tr><Th>#</Th><Th>To</Th><Th>Status</Th></tr></thead>
          <tbody>
            {items.map((it) => {
              const r = rows[it.index];
              const link = explorerLink(chain.explorer, "tx", r?.hash ?? "");
              return (
                <tr key={it.index}>
                  <Td>{it.index}</Td>
                  <Td>{shortAddr(it.to)}</Td>
                  <Td>
                    <span className={r?.status === "ok" ? "text-green" : r?.status === "failed" ? "text-red" : r?.status === "unconfirmed" ? "text-amber" : r?.state === "sent" ? "text-cyan" : "text-muted"}>
                      {r?.status === "ok" ? "done" : r?.status === "failed" ? "failed" : r?.status === "unconfirmed" ? "unconfirmed" : r?.status === "skipped" ? "skipped" : (r?.state ?? "pending")}
                    </span>
                    {r?.error && <span className="block max-w-56 truncate text-xs text-red" title={r.error}>{r.error}</span>}
                    {link && r?.hash && (
                      <a href={link} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex min-h-11 items-center text-cyan" aria-label={`Open transfer ${it.index} in explorer`}>
                        <Icon name="external" size={14} />
                      </a>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table></div>
        {finished && (
          <p className="font-mono text-xs text-muted" role="status">
            {ok} ok · {failed} failed · {unconfirmed} unconfirmed (check the explorer before retrying) · {items.length - ok - failed - unconfirmed} skipped · fees {formatAmount(feeTotal, chain.decimals)} {chain.symbol}
          </p>
        )}
        <div className="flex justify-end gap-2">
          {!finished && <Button variant="danger" onClick={() => abort.current?.abort()}>Abort remaining</Button>}
          {finished && <Button onClick={onClose}>Close</Button>}
        </div>
      </div>
    </Dialog>
  );
}
