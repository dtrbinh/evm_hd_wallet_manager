// ?demo mode: a simulated chain so every screen can be explored and screenshotted without an RPC or real funds.
import { getAddress, type Provider } from "ethers";
import type { Chain } from "../chains/types";
import { ERC20 } from "../tx/erc20";
import type { TxSigner } from "../tx/transfer";
import { appStore } from "./store";

export const DEMO_MNEMONIC = "test test test test test test test test test test test junk"; // public Hardhat test phrase

export const DEMO_CHAIN: Chain = {
  id: 31337,
  name: "Demo Net",
  symbol: "DEMO",
  decimals: 18,
  rpc: ["https://demo.invalid"],
  testnet: true,
};

export function enableDemo() {
  const native = new Map<string, bigint>();
  const nonces = new Map<string, number>();
  const key = (a: string) => getAddress(a);
  const seed = (a: string, n: number) => BigInt((parseInt(a.slice(2, 8), 16) % 90) + 10) * 10n ** BigInt(n);
  const nat = (a: string) => native.get(key(a)) ?? seed(a, 17);
  let counter = 0xabc000;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const tokens = new Map<string, bigint>();
  const tok = (a: string) => tokens.get(key(a)) ?? seed(a, 5);

  const provider = {
    getBalance: async (a: string) => (await wait(150), nat(a)),
    getCode: async () => "0x6001",
    getTransactionCount: async (a: string) => nonces.get(key(a)) ?? 0,
    getFeeData: async () => ({ gasPrice: 2_000_000_000n, maxFeePerGas: 3_000_000_000n, maxPriorityFeePerGas: 1_000_000_000n }),
    call: async (tx: { data?: string }) => {
      await wait(150);
      const p = ERC20.parseTransaction({ data: tx.data as string });
      if (!p) throw new Error("unsupported call");
      if (p.name === "symbol") return ERC20.encodeFunctionResult("symbol", ["dUSD"]);
      if (p.name === "decimals") return ERC20.encodeFunctionResult("decimals", [6]);
      return ERC20.encodeFunctionResult("balanceOf", [tok(p.args[0] as string)]);
    },
    destroy() {},
  } as unknown as Provider;

  const signerFor = (_v: unknown, index: number): TxSigner => {
    const address = appStore.getState().wallets.find((w) => w.index === index)?.address ?? "";
    return {
      address,
      estimateGas: async () => 21_000n,
      sendTransaction: async (tx) => {
        await wait(400);
        const n = nonces.get(key(address)) ?? 0;
        if (tx.nonce !== undefined && tx.nonce !== n) throw new Error("nonce too low");
        nonces.set(key(address), n + 1);
        const hash = `0x${(++counter * 7919 + n).toString(16).padStart(64, "0")}`;
        return {
          hash,
          wait: async () => {
            await wait(700);
            const gas = 21_000n * 2_000_000_000n;
            if (String(tx.to).toLowerCase() === "0x000000000000000000000000000000000000dead") return { status: 0, gasUsed: 21_000n, gasPrice: 2_000_000_000n };
            if (tx.data) {
              const p = ERC20.parseTransaction({ data: tx.data as string })!;
              const amt = p.args[1] as bigint;
              tokens.set(key(address), tok(address) - amt);
              tokens.set(key(p.args[0] as string), tok(p.args[0] as string) + amt);
              native.set(key(address), nat(address) - gas);
            } else {
              const amt = tx.value as bigint;
              native.set(key(address), nat(address) - amt - gas);
              native.set(key(tx.to as string), nat(tx.to as string) + amt);
            }
            return { status: 1, gasUsed: 21_000n, gasPrice: 2_000_000_000n };
          },
        };
      },
    };
  };

  appStore.configure({ connect: async () => ({ provider, url: "demo://local" }), signerFor });
  appStore.setChains([DEMO_CHAIN, ...appStore.getState().chains]);
  void appStore.setChain(DEMO_CHAIN);
}
