import { JsonRpcProvider, Network, type Provider } from "ethers";
import { BUILTIN_CHAINS } from "../chains/builtin";
import { fetchChainlist } from "../chains/chainlist";
import { connectToChain } from "../chains/connect";
import type { Chain } from "../chains/types";
import { createIdleLock } from "../lib/idle";
import { fetchBalances } from "../tx/balances";
import { createHistory, type HistoryEntry } from "../tx/history";
import { nativeToken, type TokenInfo } from "../tx/token";
import { createVault, type Vault } from "../wallet/vault";

export type View = "wallets" | "send" | "receive" | "history" | "settings";
export type WalletRow = { index: number; address: string; native: bigint | null; token: bigint | null; loading: boolean; error?: string };
export type Conn = { status: "idle" | "connecting" | "ready" | "error"; url?: string; error?: string };
export type Settings = { idleMinutes: number; feeBumpPercent: number };

export type AppState = {
  chain: Chain;
  chains: Chain[];
  token: TokenInfo;
  vault: Vault | null;
  wallets: WalletRow[];
  provider: Provider | null;
  conn: Conn;
  view: View;
  settings: Settings;
  idleWarning: number | null;
  history: HistoryEntry[];
};

export type Deps = {
  connect(chain: Chain): Promise<{ provider: Provider; url: string }>;
  idle: { start: typeof createIdleLock };
};

export const MAX_WALLETS = 100;

export function validateRange(from: number, to: number): string | null {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0) return "Wallet index must be a whole number, 0 or more";
  if (to < from) return "'From' must not be greater than 'To'";
  if (to - from + 1 > MAX_WALLETS) return `At most ${MAX_WALLETS} wallets at a time`;
  return null;
}

const DEFAULT_CHAIN = BUILTIN_CHAINS.find((c) => c.id === 137)!;

export function createAppStore(deps: Deps) {
  const history = createHistory();
  let state: AppState = {
    chain: DEFAULT_CHAIN,
    chains: BUILTIN_CHAINS,
    token: nativeToken(DEFAULT_CHAIN),
    vault: null,
    wallets: [],
    provider: null,
    conn: { status: "idle" },
    view: "wallets",
    settings: { idleMinutes: 10, feeBumpPercent: 10 },
    idleWarning: null,
    history: [],
  };
  const listeners = new Set<() => void>();
  let idle: ReturnType<typeof createIdleLock> | null = null;
  let connectSeq = 0;

  const set = (patch: Partial<AppState>) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  };
  const blank = (rows: WalletRow[]): WalletRow[] => rows.map((w) => ({ ...w, native: null, token: null, loading: false, error: undefined }));

  const store = {
    getState: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    setView: (view: View) => set({ view }),
    touch: () => idle?.touch(),
    extendSession: () => {
      idle?.extend();
      set({ idleWarning: null });
    },

    async loadChains() {
      const chains = await fetchChainlist();
      const known = new Set(BUILTIN_CHAINS.map((c) => c.id));
      set({ chains: [...BUILTIN_CHAINS, ...chains.filter((c) => !known.has(c.id))] });
    },

    async setChain(chain: Chain) {
      const seq = ++connectSeq;
      set({ chain, token: nativeToken(chain), wallets: blank(state.wallets), provider: null, conn: { status: "connecting" } });
      try {
        const { provider, url } = await deps.connect(chain);
        if (seq !== connectSeq) return;
        set({ provider, conn: { status: "ready", url } });
      } catch (e) {
        if (seq !== connectSeq) return;
        set({ conn: { status: "error", error: e instanceof Error ? e.message : String(e) } });
      }
    },

    setToken(token: TokenInfo) {
      set({ token, wallets: state.wallets.map((w) => ({ ...w, token: null, error: undefined })) });
    },

    setSettings(patch: Partial<Settings>) {
      set({ settings: { ...state.settings, ...patch } });
    },

    unlock(mnemonic: string, range: { from: number; to: number }): { ok: true } | { ok: false; error: string } {
      const rangeError = validateRange(range.from, range.to);
      if (rangeError) return { ok: false, error: rangeError };
      let vault: Vault;
      try {
        vault = createVault(mnemonic);
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : "Could not open the wallet" };
      }
      const wallets: WalletRow[] = [];
      for (let i = range.from; i <= range.to; i++) {
        wallets.push({ index: i, address: vault.address(i), native: null, token: null, loading: false });
      }
      idle?.stop();
      idle = deps.idle.start({
        timeoutMs: state.settings.idleMinutes * 60_000,
        warnMs: 30_000,
        onWarn: (s) => set({ idleWarning: s }),
        onLock: () => store.lock(),
      });
      set({ vault, wallets, view: "wallets", idleWarning: null });
      return { ok: true };
    },

    lock() {
      idle?.stop();
      idle = null;
      state.vault?.lock();
      set({ vault: null, wallets: [], idleWarning: null, view: "wallets" });
    },

    async refreshBalances() {
      const { provider, wallets, token } = state;
      if (!provider || wallets.length === 0) return;
      set({ wallets: wallets.map((w) => ({ ...w, loading: true, error: undefined })) });
      const addresses = wallets.map((w) => w.address);
      const [native, tok] = await Promise.all([
        fetchBalances(provider, nativeToken(state.chain), addresses),
        token.address ? fetchBalances(provider, token, addresses) : Promise.resolve(null),
      ]);
      if (state.provider !== provider || state.token !== token) return; // chain/token changed while loading
      set({
        wallets: state.wallets.map((w, i) => ({
          ...w,
          loading: false,
          native: native[i]?.balance ?? null,
          token: tok ? (tok[i]?.balance ?? null) : null,
          error: native[i]?.error ?? tok?.[i]?.error,
        })),
      });
    },

    addHistory(entry: HistoryEntry) {
      history.add(entry);
      set({ history: history.all() });
    },
    clearHistory() {
      history.clear();
      set({ history: [] });
    },
  };
  return store;
}

export type AppStore = ReturnType<typeof createAppStore>;

export const appStore = createAppStore({
  connect: (chain) => connectToChain(chain, (url, c) => new JsonRpcProvider(url, c.id, { staticNetwork: Network.from(c.id) })),
  idle: { start: createIdleLock },
});
