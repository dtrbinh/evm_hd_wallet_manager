import { getAddress, isAddress, type TransactionRequest } from "ethers";
import { ERC20 } from "./erc20";
import { txCost, type FeeSettings } from "./fees";
import type { TokenInfo } from "./token";

type Receipt = { status: number | null; gasUsed: bigint; gasPrice: bigint };

/** What we need from an ethers Wallet; a small fake satisfies it in tests. */
export type TxSigner = {
  address: string;
  estimateGas(tx: TransactionRequest): Promise<bigint>;
  sendTransaction(tx: TransactionRequest): Promise<{ hash: string; wait(confirms?: number, timeout?: number): Promise<Receipt | null> }>;
};

export type SendOptions = {
  fees?: FeeSettings;
  nonce?: number;
  timeoutMs?: number;
  onSent?: (hash: string) => void;
};

export type SendResult = { hash: string; gasUsed: bigint; fee: bigint };

/** One code path for native and ERC-20 transfers. Amount is in base units. */
export async function sendTransfer(
  signer: TxSigner,
  token: TokenInfo,
  to: string,
  amount: bigint,
  opts: SendOptions,
): Promise<SendResult> {
  if (!isAddress(to)) throw new Error("Invalid recipient address");
  if (amount <= 0n) throw new Error("Amount must be greater than 0");
  const recipient = getAddress(to);

  const tx: TransactionRequest =
    token.address === null
      ? { to: recipient, value: amount }
      : { to: token.address, data: ERC20.encodeFunctionData("transfer", [recipient, amount]) };

  if (opts.fees?.kind === "eip1559") {
    tx.type = 2;
    tx.maxFeePerGas = opts.fees.maxFeePerGas;
    tx.maxPriorityFeePerGas = opts.fees.maxPriorityFeePerGas;
  } else if (opts.fees?.kind === "legacy") {
    tx.type = 0;
    tx.gasPrice = opts.fees.gasPrice;
  }
  if (opts.nonce !== undefined) tx.nonce = opts.nonce;
  tx.gasLimit = await signer.estimateGas(tx);

  const sent = await signer.sendTransaction(tx);
  opts.onSent?.(sent.hash);
  const receipt = await sent.wait(1, opts.timeoutMs ?? 120_000);
  if (!receipt) throw new Error("No receipt returned for the transaction");
  if (receipt.status === 0) throw new Error("Transaction reverted on-chain");
  return { hash: sent.hash, gasUsed: receipt.gasUsed, fee: txCost(receipt.gasUsed, receipt.gasPrice) };
}
