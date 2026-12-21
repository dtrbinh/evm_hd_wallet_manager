import { BUILTIN_CHAINS } from "./builtin";
import type { Chain } from "./types";

const CHAINLIST_URL = "https://chainlist.org/rpcs.json";
const TESTNET_WORDS = ["test", "sepolia", "goerli", "holesky", "amoy", "devnet", "mumbai", "ropsten", "kovan", "rinkeby"];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isHttps = (u: unknown): u is string => {
  if (typeof u !== "string") return false;
  try {
    return new URL(u).protocol === "https:";
  } catch {
    return false;
  }
};

function iconUrl(icon: unknown): string | undefined {
  if (typeof icon !== "string" || icon === "") return undefined;
  if (/^[a-z0-9_-]+$/i.test(icon)) return `https://icons.llamao.fi/icons/chains/rsz_${icon}.jpg`;
  return isHttps(icon) ? icon : undefined;
}

/** Turn untrusted chainlist JSON into safe Chain records. Output strings are still escaped by React at render. */
export function sanitizeChainlist(raw: unknown): Chain[] {
  if (!Array.isArray(raw)) return [];
  const out: Chain[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = item.chainId;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) continue;
    const native = item.nativeCurrency;
    if (!isRecord(native) || typeof native.symbol !== "string" || !Number.isInteger(native.decimals) || (native.decimals as number) < 0 || (native.decimals as number) > 36) continue;
    const rpc = (Array.isArray(item.rpc) ? item.rpc : [])
      .map((r) => (isRecord(r) ? r.url : r))
      .filter(isHttps);
    if (rpc.length === 0) continue;
    const name = String(item.name ?? `Chain ${id}`).slice(0, 64);
    const explorers = Array.isArray(item.explorers) ? item.explorers : [];
    const explorer = explorers.map((e) => (isRecord(e) ? e.url : undefined)).find(isHttps);
    out.push({
      id,
      name,
      symbol: native.symbol.slice(0, 12),
      decimals: native.decimals as number,
      rpc,
      explorer,
      icon: iconUrl(item.icon),
      testnet: TESTNET_WORDS.some((w) => name.toLowerCase().includes(w)),
    });
  }
  return out;
}

export function searchChains(chains: Chain[], query: string, includeTestnets: boolean): Chain[] {
  const q = query.trim().toLowerCase();
  return chains.filter(
    (c) => (includeTestnets || !c.testnet) && (q === "" || c.name.toLowerCase().includes(q) || String(c.id) === q),
  );
}

/** Falls back to the built-in list on any failure so the app still works offline. */
export async function fetchChainlist(signal?: AbortSignal): Promise<Chain[]> {
  try {
    const res = await fetch(CHAINLIST_URL, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const chains = sanitizeChainlist(await res.json());
    return chains.length > 0 ? chains : BUILTIN_CHAINS;
  } catch {
    return BUILTIN_CHAINS;
  }
}
