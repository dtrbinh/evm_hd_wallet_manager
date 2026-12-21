export type HistoryEntry = {
  time: number;
  chainId: number;
  token: string;
  from: string;
  to: string;
  amount: string;
  hash?: string;
  status: "ok" | "failed" | "unconfirmed";
  error?: string;
};

/** In-memory only: history is never written to disk or storage. */
export function createHistory(max = 1000) {
  let entries: HistoryEntry[] = [];
  return {
    add(e: HistoryEntry) {
      entries = [...entries, e].slice(-max);
    },
    all: (): HistoryEntry[] => [...entries],
    clear() {
      entries = [];
    },
  };
}
