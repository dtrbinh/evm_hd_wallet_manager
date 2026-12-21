"use client";
import { useState, type ReactNode } from "react";
import { appStore, type View } from "../state/store";
import { useAppState } from "../state/useAppState";
import { NetworkPicker } from "./NetworkPicker";
import { Button } from "./ui/Button";
import { Icon, type IconName } from "./ui/Icon";
import { cn } from "./ui/cn";

const NAV: { id: View; label: string; icon: IconName }[] = [
  { id: "wallets", label: "Wallets", icon: "wallet" },
  { id: "send", label: "Send", icon: "send" },
  { id: "receive", label: "Receive", icon: "inbox" },
  { id: "history", label: "History", icon: "history" },
  { id: "settings", label: "Settings", icon: "settings" },
];

const DOT = { idle: "bg-muted", connecting: "bg-amber animate-pulse", ready: "bg-green", error: "bg-red" } as const;

export function Shell({ children }: { children: ReactNode }) {
  const chain = useAppState((s) => s.chain);
  const conn = useAppState((s) => s.conn);
  const view = useAppState((s) => s.view);
  const unlocked = useAppState((s) => s.vault !== null);
  const [picker, setPicker] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 py-2 backdrop-blur">
        <span className="glitch glow-cyan font-display text-sm font-black uppercase tracking-[0.25em] sm:text-base" data-text="EVM//HD">
          EVM//HD
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPicker(true)}
            aria-label={`Network: ${chain.name}. Change network`}
            className="flex min-h-11 max-w-[11rem] items-center gap-2 border border-line px-3 font-mono text-xs hover:border-cyan sm:max-w-none"
          >
            <span aria-hidden className={cn("size-2 shrink-0 rounded-full", DOT[conn.status])} />
            <span className="truncate">{chain.name}</span>
            <Icon name="chevron" size={14} />
          </button>
          {unlocked && (
            <Button variant="ghost" onClick={() => appStore.lock()} aria-label="Lock vault" className="px-3">
              <Icon name="lock" size={16} />
              <span className="hidden sm:inline">Lock</span>
            </Button>
          )}
        </div>
      </header>

      {conn.status === "error" && (
        <p role="alert" className="flex items-center gap-2 border-b border-red/40 bg-red/10 px-4 py-2 text-xs text-red">
          <Icon name="alert" size={14} /> {conn.error}
          <button className="ml-auto min-h-11 underline" onClick={() => void appStore.setChain(chain)}>
            Retry
          </button>
        </p>
      )}

      <div className="flex flex-1">
        {unlocked && (
          <nav aria-label="Main" className="hidden w-48 shrink-0 flex-col gap-1 border-r border-line p-3 md:flex">
            {NAV.map((n) => (
              <NavButton key={n.id} item={n} active={view === n.id} layout="rail" />
            ))}
          </nav>
        )}
        <main className={cn("min-w-0 flex-1", unlocked && "pb-20 md:pb-0")}>{children}</main>
      </div>

      {unlocked && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 backdrop-blur md:hidden">
          {NAV.map((n) => (
            <NavButton key={n.id} item={n} active={view === n.id} layout="tab" />
          ))}
        </nav>
      )}
      <NetworkPicker open={picker} onClose={() => setPicker(false)} />
    </div>
  );
}

function NavButton({ item, active, layout }: { item: (typeof NAV)[number]; active: boolean; layout: "rail" | "tab" }) {
  return (
    <button
      type="button"
      onClick={() => appStore.setView(item.id)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center transition-colors",
        layout === "rail" ? "gap-3 border-l-2 px-3 text-sm" : "flex-col justify-center gap-0.5 py-2 text-[11px]",
        active ? "border-cyan text-cyan" : "border-transparent text-muted hover:text-fg",
        layout === "rail" && active && "bg-cyan/10",
      )}
    >
      <Icon name={item.icon} size={layout === "rail" ? 18 : 20} />
      {item.label}
    </button>
  );
}
