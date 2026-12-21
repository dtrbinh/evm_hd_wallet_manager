import type { Chain } from "./types";

/** The slice of an ethers JsonRpcProvider the health check needs. */
export type RpcLike = {
  send(method: string, params: unknown[]): Promise<unknown>;
  getBlockNumber(): Promise<number>;
  destroy?(): void;
};

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });

/**
 * Try the chain's RPC endpoints in order and keep the first healthy one. An endpoint is only accepted
 * if it answers eth_chainId with the expected id, so a wrong or poisoned chainlist entry cannot be used.
 */
export async function connectToChain<P extends RpcLike>(
  chain: Chain,
  make: (url: string, chain: Chain) => P,
  timeoutMs = 6000,
): Promise<{ provider: P; url: string }> {
  const urls = chain.rpc.slice(0, 5);
  for (const url of urls) {
    const provider = make(url, chain);
    try {
      const id = await withTimeout(provider.send("eth_chainId", []), timeoutMs);
      if (typeof id !== "string" || parseInt(id, 16) !== chain.id) throw new Error("wrong chain id");
      await withTimeout(provider.getBlockNumber(), timeoutMs);
      return { provider, url };
    } catch {
      provider.destroy?.();
    }
  }
  throw new Error(`No working RPC for ${chain.name} (tried ${urls.length})`);
}
