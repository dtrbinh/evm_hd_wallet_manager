import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

type Variant = "primary" | "ghost" | "danger";

const BASE =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 px-5 font-display text-xs font-bold uppercase tracking-widest transition-[filter,background-color,border-color] duration-200 disabled:cursor-not-allowed disabled:opacity-45";

const VARIANTS: Record<Variant, string> = {
  primary: "chamfer bg-cyan text-bg hover:brightness-110 active:brightness-95",
  danger: "chamfer bg-red text-bg hover:brightness-110 active:brightness-95",
  ghost: "border border-cyan/40 bg-transparent text-cyan hover:border-cyan hover:bg-cyan/10",
};

export function Button({
  variant = "primary",
  loading = false,
  className,
  disabled,
  children,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button
      type={type}
      className={cn(BASE, VARIANTS[variant], className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}
