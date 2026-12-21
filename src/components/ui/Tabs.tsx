import { useRef, type KeyboardEvent } from "react";
import { cn } from "./cn";

export type TabItem = { id: string; label: string };

export function Tabs({ label, tabs, value, onChange }: { label: string; tabs: TabItem[]; value: string; onChange(id: string): void }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const move = (from: number, delta: number) => {
    const next = (from + delta + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  };
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key === "ArrowRight") move(i, 1);
    else if (e.key === "ArrowLeft") move(i, -1);
    else if (e.key === "Home") move(i, -i);
    else if (e.key === "End") move(i, tabs.length - 1 - i);
    else return;
    e.preventDefault();
  };
  return (
    <div role="tablist" aria-label={label} className="flex border-b border-line">
      {tabs.map((t, i) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "min-h-11 cursor-pointer border-b-2 px-4 font-display text-xs font-bold uppercase tracking-widest transition-colors duration-200",
              active ? "border-cyan text-cyan" : "border-transparent text-muted hover:text-fg",
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
