"use client";
import { useEffect, useMemo, useState } from "react";
import { searchChains } from "../chains/chainlist";
import type { Chain } from "../chains/types";
import { appStore } from "../state/store";
import { useAppState } from "../state/useAppState";
import { Badge } from "./ui/Pill";
import { Dialog } from "./ui/Dialog";
import { Icon } from "./ui/Icon";
import { Input } from "./ui/Input";
import { cn } from "./ui/cn";

const POPULAR = [1, 56, 137, 42161, 10, 8453];

export function NetworkPicker({ open, onClose }: { open: boolean; onClose(): void }) {
  const chains = useAppState((s) => s.chains);
  const current = useAppState((s) => s.chain);
  const [q, setQ] = useState("");
  const [testnets, setTestnets] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (open) appStore.loadChains().catch(() => {});
  }, [open]);

  const popular = useMemo(() => POPULAR.map((id) => chains.find((c) => c.id === id)).filter((c): c is Chain => !!c), [chains]);
  const results = useMemo(() => searchChains(chains, q, testnets).slice(0, 60), [chains, q, testnets]);

  const pick = (c: Chain) => {
    void appStore.setChain(c);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title="Select network">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" aria-label="Popular networks" role="group">
          {popular.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => pick(c)}
              aria-pressed={c.id === current.id}
              className={cn(
                "min-h-11 border px-3 font-mono text-xs transition-colors",
                c.id === current.id ? "border-cyan bg-cyan/15 text-cyan" : "border-line text-fg hover:border-cyan/60",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
        <Input
          label="Search by name or chain ID"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(a + 1, results.length - 1)));
            else if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(a - 1, 0)));
            else if (e.key === "Enter" && results[active]) pick(results[active]);
          }}
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded
          aria-controls="chain-list"
          aria-activedescendant={results[active] ? `chain-${results[active].id}` : undefined}
        />
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={testnets} onChange={(e) => setTestnets(e.target.checked)} className="size-4 accent-cyan" />
          Show testnets
        </label>
        <ul id="chain-list" role="listbox" aria-label="Networks" className="max-h-64 overflow-y-auto border border-line">
          {results.length === 0 && <li className="p-3 text-sm text-muted">No network matches.</li>}
          {results.map((c, i) => (
            <li
              key={c.id}
              id={`chain-${c.id}`}
              role="option"
              aria-selected={c.id === current.id}
              onClick={() => pick(c)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-between gap-3 border-b border-line/60 px-3 py-2 text-sm last:border-b-0",
                i === active ? "bg-cyan/10" : "hover:bg-raised",
              )}
            >
              <span className="min-w-0 truncate">{c.name}</span>
              <span className="flex shrink-0 items-center gap-2 font-mono text-xs text-muted">
                {c.testnet && <Badge tone="amber">test</Badge>}
                {c.symbol} · {c.id}
              </span>
            </li>
          ))}
        </ul>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Icon name="globe" size={14} /> Network lists come from chainlist.org; unknown RPCs are checked against the chain ID before use.
        </p>
      </div>
    </Dialog>
  );
}
