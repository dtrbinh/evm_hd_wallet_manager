import { JsonRpcProvider, Network, type Provider } from "ethers";
import { BUILTIN_CHAINS } from "../chains/builtin";
import { fetchChainlist } from "../chains/chainlist";
import { connectToChain } from "../chains/connect";
import type { Chain } from "../chains/types";
import { createIdleLock } from "../lib/idle";
import { fetchBalances } from "../tx/balances";
import { pickFees, type FeeSettings } from "../tx/fees";
import type { TxSigner } from "../tx/transfer";
import { createHistory, type HistoryEntry } from "../tx/history";
import { loadToken as readToken, nativeToken, type TokenInfo } from "../tx/token";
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
  /** Overrides how a signer is made (the ?demo mode swaps in a simulated one). */
  signerFor?(vault: Vault, index: number, provider: Provider): TxSigner;
};

export const MAX_WALLETS = 100;

export function validateRange(from: number, to: number): string | null {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0) return "Wallet index must be a whole number, 0 or more";
  if (to < from) return "'From' must not be greater than 'To'";
  if (to - from + 1 > MAX_WALLETS) return `At most ${MAX_WALLETS} wallets at a time`;
  return null;
}

const DEFAULT_CHAIN = BUILTIN_CHAINS.find((c) => c.id === 137)!;

export function createAppStore(initial: Deps) {
  let deps = initial;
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
  let batchDepth = 0;
  let batchAbort: AbortController | null = null;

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
    configure(patch: Partial<Deps>) {
      deps = { ...deps, ...patch };
    },
    setChains(chains: Chain[]) {
      set({ chains });
    },

    /** A signer for one wallet. The key is derived now and not kept anywhere. */
    signerFor(index: number): TxSigner {
      const { vault, provider } = state;
      if (!vault || !provider) throw new Error("Vault is locked or the network is not connected");
      return deps.signerFor ? deps.signerFor(vault, index, provider) : vault.signer(index, provider);
    },

    async currentFees(): Promise<FeeSettings> {
      if (!state.provider) throw new Error("Network is not connected");
      const fd = await state.provider.getFeeData();
      return pickFees(
        { gasPrice: fd.gasPrice, maxFeePerGas: fd.maxFeePerGas, maxPriorityFeePerGas: fd.maxPriorityFeePerGas },
        state.settings.feeBumpPercent,
      );
    },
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

    /** Marks a batch as running (pauses idle lock) and returns a signal that lock() aborts. */
    beginBatch(): AbortSignal {
      if (batchDepth++ === 0) batchAbort = new AbortController();
      return batchAbort!.signal;
    },
    endBatch() {
      if (batchDepth > 0 && --batchDepth === 0) batchAbort = null;
    },

    /** Reads a token from the current network and selects it; refuses if the network changed meanwhile. */
    async loadToken(address: string): Promise<TokenInfo> {
      const provider = state.provider;
      if (!provider) throw new Error("Network is not connected");
      const seq = connectSeq;
      const info = await readToken(provider, address);
      if (seq !== connectSeq) throw new Error("Network changed while loading the token");
      store.setToken(info);
      return info;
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
        // A running batch keeps the session alive; locking mid-send would orphan it.
        onLock: () => (batchDepth > 0 ? idle?.extend() : store.lock()),
      });
      set({ vault, wallets, view: "wallets", idleWarning: null });
      return { ok: true };
    },

    lock() {
      idle?.stop();
      idle = null;
      batchAbort?.abort();
      batchAbort = null;
      batchDepth = 0;
      state.vault?.lock();
      set({ vault: null, wallets: [], idleWarning: null, view: "wallets" });
    },

    async refreshBalances(only?: number) {
      const { provider, token } = state;
      const targets = state.wallets.filter((w) => only === undefined || w.index === only);
      if (!provider || targets.length === 0) return;
      const ids = new Set(targets.map((w) => w.index));
      set({ wallets: state.wallets.map((w) => (ids.has(w.index) ? { ...w, loading: true, error: undefined } : w)) });
      const addresses = targets.map((w) => w.address);
      const [native, tok] = await Promise.all([
        fetchBalances(provider, nativeToken(state.chain), addresses),
        token.address ? fetchBalances(provider, token, addresses) : Promise.resolve(null),
      ]);
      if (state.provider !== provider || state.token !== token) return; // chain/token changed while loading
      set({
        wallets: state.wallets.map((w) => {
          const i = targets.findIndex((t) => t.index === w.index);
          if (i < 0) return w;
          return {
            ...w,
            loading: false,
            native: native[i]?.balance ?? null,
            token: tok ? (tok[i]?.balance ?? null) : null,
            error: native[i]?.error ?? tok?.[i]?.error,
          };
        }),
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
