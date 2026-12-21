"use client";
import { explorerLink, shortAddr } from "../lib/addr";
import { toCsv } from "../lib/csv";
import { appStore } from "../state/store";
import { useAppState } from "../state/useAppState";
import { Button } from "./ui/Button";
import { Icon } from "./ui/Icon";
import { Badge } from "./ui/Pill";
import { Table, Td, Th } from "./ui/Table";

export function HistoryView() {
  const history = useAppState((s) => s.history);
  const chains = useAppState((s) => s.chains);

  const exportCsv = () => {
    const rows = history.map((h) => ({
      time: new Date(h.time).toISOString(),
      chainId: h.chainId,
      token: h.token,
      from: h.from,
      to: h.to,
      amount: h.amount,
      status: h.status,
      hash: h.hash ?? "",
      error: h.error ?? "",
    }));
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "evm-hd-history.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="glow-cyan font-display text-xl font-bold uppercase tracking-widest">History</h1>
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" onClick={exportCsv} disabled={history.length === 0}><Icon name="download" size={16} /> Export CSV</Button>
          <Button variant="ghost" onClick={() => appStore.clearHistory()} disabled={history.length === 0}>Clear</Button>
        </div>
      </div>
      <p className="text-xs text-muted">Kept in memory for this session only. Nothing is stored on disk.</p>
      {history.length === 0 ? (
        <p className="border border-line p-6 text-center text-sm text-muted">No transfers yet.</p>
      ) : (
        <Table caption="Transfer history">
          <thead><tr><Th>Time</Th><Th>From</Th><Th>To</Th><Th className="text-right">Amount</Th><Th>Status</Th></tr></thead>
          <tbody>
            {[...history].reverse().map((h, i) => {
              const link = h.hash ? explorerLink(chains.find((c) => c.id === h.chainId)?.explorer, "tx", h.hash) : null;
              return (
                <tr key={`${h.time}-${i}`}>
                  <Td>{new Date(h.time).toLocaleTimeString()}</Td>
                  <Td>{shortAddr(h.from)}</Td>
                  <Td>{shortAddr(h.to)}</Td>
                  <Td className="text-right">{h.amount} {h.token}</Td>
                  <Td>
                    <Badge tone={h.status === "ok" ? "green" : h.status === "unconfirmed" ? "amber" : "red"}>{h.status}</Badge>
                    {link && <a href={link} target="_blank" rel="noopener noreferrer" aria-label="Open in explorer" className="ml-1 inline-grid size-11 place-items-center text-cyan"><Icon name="external" size={14} /></a>}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </div>
  );
}
