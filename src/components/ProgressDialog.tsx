"use client";
import { useEffect, useRef, useState } from "react";
import { explorerLink, shortAddr } from "../lib/addr";
import { formatAmount } from "../lib/amount";
import { appStore } from "../state/store";
import { useAppState } from "../state/useAppState";
import { runBatch, type BatchItem, type BatchUpdate, type ItemResult } from "../tx/batch";
import type { FeeSettings } from "../tx/fees";
import { sendTransfer } from "../tx/transfer";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { Icon } from "./ui/Icon";
import { Progress } from "./ui/Progress";
import { Table, Td, Th } from "./ui/Table";

type Row = { state: BatchUpdate["state"]; status?: ItemResult["status"]; hash?: string; fee?: bigint; error?: string };

export function ProgressDialog({ items, fees, onClose }: { items: BatchItem[]; fees: FeeSettings; onClose(): void }) {
  const chain = useAppState((s) => s.chain);
  const token = useAppState((s) => s.token);
  const [rows, setRows] = useState<Record<number, Row>>({});
  const [finished, setFinished] = useState(false);
  const abort = useRef(new AbortController());
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const provider = appStore.getState().provider;
    if (!provider) return;
    void runBatch(items, token, {
      send: sendTransfer,
      getNonce: (a) => provider.getTransactionCount(a, "pending"),
      onUpdate: (u) => setRows((r) => ({ ...r, [u.index]: { ...r[u.index], ...u } })),
      fees,
      signal: abort.current.signal,
    }).then((results) => {
      for (const r of results) {
        const it = items.find((x) => x.index === r.index)!;
        if (r.status === "skipped") continue;
        appStore.addHistory({
          time: Date.now(),
          chainId: chain.id,
          token: token.symbol,
          from: it.from.address,
          to: it.to,
          amount: formatAmount(it.amount, token.decimals, token.decimals),
          hash: r.hash,
          status: r.status === "ok" ? "ok" : "failed",
          error: r.error,
        });
      }
      setFinished(true);
      void appStore.refreshBalances();
    });
  }, [items, fees, token, chain.id]);

  const all = Object.values(rows);
  const done = all.filter((r) => r.state === "done").length;
  const ok = all.filter((r) => r.status === "ok").length;
  const failed = all.filter((r) => r.status === "failed").length;
  const feeTotal = all.reduce((s, r) => s + (r.fee ?? 0n), 0n);

  return (
    <Dialog open onClose={onClose} title={finished ? "Transfers finished" : "Sending…"} dismissible={finished}>
      <div className="flex flex-col gap-4">
        <Progress value={done} max={items.length} label="Transfers completed" />
        <Table caption="Transfer progress">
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
                    <span className={r?.status === "ok" ? "text-green" : r?.status === "failed" ? "text-red" : r?.state === "sent" ? "text-cyan" : "text-muted"}>
                      {r?.status === "ok" ? "done" : r?.status === "failed" ? "failed" : r?.status === "skipped" ? "skipped" : (r?.state ?? "pending")}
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
        </Table>
        {finished && (
          <p className="font-mono text-xs text-muted" role="status">
            {ok} ok · {failed} failed · {items.length - ok - failed} skipped · fees {formatAmount(feeTotal, chain.decimals)} {chain.symbol}
          </p>
        )}
        <div className="flex justify-end gap-2">
          {!finished && <Button variant="danger" onClick={() => abort.current.abort()}>Abort remaining</Button>}
          {finished && <Button onClick={onClose}>Close</Button>}
        </div>
      </div>
    </Dialog>
  );
}
