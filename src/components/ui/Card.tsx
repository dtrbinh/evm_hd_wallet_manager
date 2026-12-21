import type { ReactNode } from "react";
import { cn } from "./cn";

export function Card({
  title,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("hud border border-line bg-surface/90 p-4 backdrop-blur-sm sm:p-5", className)}>
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-display text-sm font-bold uppercase tracking-[0.2em] text-fg">{title}</h2>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}
