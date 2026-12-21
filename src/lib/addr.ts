export const shortAddr = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

/** Explorer URLs are only built from https explorers (chain data is sanitised on load). */
export const explorerLink = (explorer: string | undefined, kind: "address" | "tx", value: string): string | null =>
  explorer && explorer.startsWith("https://") ? `${explorer.replace(/\/$/, "")}/${kind}/${value}` : null;
