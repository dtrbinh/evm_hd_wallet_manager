import type { ReactNode } from "react";
import { cn } from "./cn";

type Tone = "cyan" | "magenta" | "green" | "amber" | "red" | "muted";

const TONES: Record<Tone, string> = {
  cyan: "border-cyan/50 text-cyan bg-cyan/10",
  magenta: "border-magenta/50 text-magenta bg-magenta/10",
  green: "border-green/50 text-green bg-green/10",
  amber: "border-amber/50 text-amber bg-amber/10",
  red: "border-red/50 text-red bg-red/10",
  muted: "border-line text-muted bg-raised",
};

/** Rounded status chip (network, session timer). */
export function Pill({ tone = "cyan", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs", TONES[tone], className)}>
      {children}
    </span>
  );
}

/** Square tag for per-item status (pending/sent/done/failed). */
export function Badge({ tone = "muted", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider", TONES[tone], className)}>
      {children}
    </span>
  );
}
