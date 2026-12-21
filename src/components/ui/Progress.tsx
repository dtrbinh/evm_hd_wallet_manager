export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-2 w-full bg-line">
      <div className="h-full bg-cyan transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}
