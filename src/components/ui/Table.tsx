import type { ReactNode } from "react";

/** Horizontal scroll lives inside the table frame so the page itself never scrolls sideways. */
export function Table({ children, caption }: { children: ReactNode; caption: string }) {
  return (
    <div className="max-w-full overflow-x-auto border border-line">
      <table className="w-full min-w-[34rem] border-collapse text-left font-mono text-sm">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export const Th = ({ children, className = "", "aria-sort": ariaSort }: { children?: ReactNode; className?: string; "aria-sort"?: "ascending" | "descending" | "none" }) => (
  <th scope="col" aria-sort={ariaSort} className={`sticky top-0 bg-raised px-3 py-2.5 font-display text-[11px] font-medium uppercase tracking-[0.18em] text-muted ${className}`}>
    {children}
  </th>
);

export const Td = ({ children, className = "" }: { children?: ReactNode; className?: string }) => (
  <td className={`border-t border-line px-3 py-2.5 align-middle ${className}`}>{children}</td>
);
