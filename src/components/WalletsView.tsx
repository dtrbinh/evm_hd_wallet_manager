"use client";
import { useEffect, useMemo, useState } from "react";
import { KNOWN_USDT } from "../chains/builtin";
import { explorerLink, shortAddr } from "../lib/addr";
import { formatAmount } from "../lib/amount";
import { appStore, type WalletRow } from "../state/store";
import { useAppState } from "../state/useAppState";
import { loadToken, nativeToken } from "../tx/token";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { Icon } from "./ui/Icon";
import { Input } from "./ui/Input";
import { Skeleton } from "./ui/Skeleton";
import { Table, Td, Th } from "./ui/Table";
import { useToast } from "./ui/Toast";
import { cn } from "./ui/cn";

type SortKey = "index" | "native" | "token";

export function WalletsView() {
  const wallets = useAppState((s) => s.wallets);
  const chain = useAppState((s) => s.chain);
  const token = useAppState((s) => s.token);
  const provider = useAppState((s) => s.provider);
  const toast = useToast();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "index", dir: 1 });
  const [custom, setCustom] = useState("");
  const [customError, setCustomError] = useState<string>();
  const [loadingToken, setLoadingToken] = useState(false);

  useEffect(() => {
    if (provider) void appStore.refreshBalances();
  }, [provider, token]);

  const usdt = KNOWN_USDT[chain.id];
  const isNative = token.address === null;
  const loading = wallets.some((w) => w.loading);

  const rows = useMemo(() => {
    const val = (w: WalletRow) => (sort.key === "index" ? w.index : (w[sort.key] ?? null));
    return [...wallets].sort((a, b) => {
      const x = val(a), y = val(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [wallets, sort]);

  const total = (k: "native" | "token") => wallets.reduce((s, w) => s + (w[k] ?? 0n), 0n);
  const toggle = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }));

  const pickToken = async (address: string) => {
    if (!provider) return;
    setLoadingToken(true);
    setCustomError(undefined);
    try {
      appStore.setToken(await loadToken(provider, address));
      setCustom("");
    } catch (e) {
      setCustomError(e instanceof Error ? e.message : "Could not load token");
    } finally {
      setLoadingToken(false);
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Address copied", "success");
    } catch {
      toast("Copy failed", "error");
    }
  };

  const ariaSort = (k: SortKey) => (sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : "none");

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Kpi label="Wallets" value={String(wallets.length)} />
        <Kpi label={`Total ${chain.symbol}`} value={formatAmount(total("native"), chain.decimals)} loading={loading} />
        <Kpi label={isNative ? "Token" : `Total ${token.symbol}`} value={isNative ? "—" : formatAmount(total("token"), token.decimals)} loading={loading} />
      </div>

      <Card>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Token">
            <Chip active={isNative} onClick={() => appStore.setToken(nativeToken(chain))}>{chain.symbol} (native)</Chip>
            {usdt && <Chip active={token.address?.toLowerCase() === usdt.toLowerCase()} onClick={() => void pickToken(usdt)}>USDT</Chip>}
            {!isNative && token.address?.toLowerCase() !== usdt?.toLowerCase() && <Chip active>{token.symbol}</Chip>}
            <Button variant="ghost" onClick={() => void appStore.refreshBalances()} loading={loading} className="ml-auto">
              <Icon name="refresh" size={16} /> Refresh
            </Button>
          </div>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void pickToken(custom.trim());
            }}
          >
            <div className="min-w-0 flex-1">
              <Input label="Custom ERC-20 address" placeholder="0x…" value={custom} onChange={(e) => setCustom(e.target.value)} error={customError} spellCheck={false} autoComplete="off" />
            </div>
            <Button type="submit" variant="ghost" loading={loadingToken} disabled={!custom.trim()}>Load</Button>
          </form>
        </div>
      </Card>

      <Table caption="Derived wallets">
        <thead>
          <tr>
            <Th aria-sort={ariaSort("index")}><SortBtn onClick={() => toggle("index")} active={sort.key === "index"}>#</SortBtn></Th>
            <Th>Address</Th>
            <Th aria-sort={ariaSort("native")} className="text-right"><SortBtn onClick={() => toggle("native")} active={sort.key === "native"}>{chain.symbol}</SortBtn></Th>
            <Th aria-sort={ariaSort("token")} className="text-right"><SortBtn onClick={() => toggle("token")} active={sort.key === "token"}>{isNative ? "Token" : token.symbol}</SortBtn></Th>
            <Th><span className="sr-only">Actions</span></Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => {
            const link = explorerLink(chain.explorer, "address", w.address);
            return (
              <tr key={w.index} className="border-t border-line/60">
                <Td className="font-mono text-muted">{w.index}</Td>
                <Td className="font-mono"><span className="hidden lg:inline">{w.address}</span><span className="lg:hidden">{shortAddr(w.address)}</span></Td>
                <Td className="text-right font-mono">{w.loading ? <Skeleton className="ml-auto h-4 w-16" /> : w.error ? <span title={w.error} className="text-red">error</span> : w.native === null ? "—" : formatAmount(w.native, chain.decimals)}</Td>
                <Td className="text-right font-mono">{isNative ? "—" : w.loading ? <Skeleton className="ml-auto h-4 w-16" /> : w.token === null ? "—" : formatAmount(w.token, token.decimals)}</Td>
                <Td>
                  <div className="flex justify-end">
                    <IconBtn label={`Copy address of wallet ${w.index}`} icon="copy" onClick={() => void copy(w.address)} />
                    {link && (
                      <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Open wallet ${w.index} in explorer`} className="grid size-11 place-items-center text-muted hover:text-cyan">
                        <Icon name="external" size={16} />
                      </a>
                    )}
                    <IconBtn label={`Refresh wallet ${w.index}`} icon="refresh" onClick={() => void appStore.refreshBalances(w.index)} />
                  </div>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}

export const IconBtn = ({ label, icon, onClick }: { label: string; icon: "copy" | "refresh" | "x"; onClick(): void }) => (
  <button type="button" aria-label={label} onClick={onClick} className="grid size-11 place-items-center text-muted hover:text-cyan">
    <Icon name={icon} size={16} />
  </button>
);

function Kpi({ label, value, loading }: { label: string; value: string; loading?: boolean }) {
  return (
    <Card>
      <p className="font-display text-[11px] uppercase tracking-[0.18em] text-muted">{label}</p>
      <div className="mt-1 break-all font-mono text-xl text-cyan">{loading ? <Skeleton className="h-6 w-24" /> : value}</div>
    </Card>
  );
}

const Chip = ({ active, onClick, children }: { active?: boolean; onClick?(): void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} aria-pressed={!!active} className={cn("min-h-11 border px-3 font-mono text-xs", active ? "border-cyan bg-cyan/15 text-cyan" : "border-line hover:border-cyan/60")}>
    {children}
  </button>
);

const SortBtn = ({ onClick, active, children }: { onClick(): void; active: boolean; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} className={cn("inline-flex min-h-11 items-center gap-1 uppercase", active && "text-cyan")}>
    {children}
    <Icon name="chevron" size={12} />
  </button>
);
