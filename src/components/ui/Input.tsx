import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";
import { Icon } from "./Icon";

const FIELD =
  "min-h-11 w-full border bg-bg px-3 py-2.5 font-mono text-sm text-fg placeholder:text-muted/70 transition-colors duration-200 focus:border-cyan focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan/40";

type Common = { label: string; hint?: string; error?: string };

function Wrapper({ id, label, hint, error, children }: Common & { id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-display text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1.5 text-xs text-red">
          <Icon name="alert" size={14} />
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = (id: string, hint?: string, error?: string) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

export function Input({ label, hint, error, className, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(FIELD, error ? "border-red" : "border-line", className)}
        {...rest}
      />
    </Wrapper>
  );
}

export function Textarea({ label, hint, error, className, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(FIELD, "resize-y", error ? "border-red" : "border-line", className)}
        {...rest}
      />
    </Wrapper>
  );
}
