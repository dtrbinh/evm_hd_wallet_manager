import { getAddress } from "ethers";
import { describe, expect, it, vi } from "vitest";
import { ERC20 } from "./erc20";
import { sendTransfer, type TxSigner } from "./transfer";

const FROM = getAddress("0x" + "11".repeat(20));
const TO = getAddress("0x" + "22".repeat(20));
const TOKEN = getAddress("0x" + "33".repeat(20));
const gwei = (n: number) => BigInt(n) * 10n ** 9n;

function fakeSigner(over: { receipt?: { status: number | null; gasUsed: bigint; gasPrice: bigint } | null; waitError?: Error; estimate?: bigint } = {}) {
  const sent: Array<Record<string, unknown>> = [];
  const signer: TxSigner = {
    address: FROM,
    estimateGas: vi.fn(async () => over.estimate ?? 50000n),
    sendTransaction: vi.fn(async (tx) => {
      sent.push(tx as Record<string, unknown>);
      return {
        hash: "0xhash",
        wait: async () => {
          if (over.waitError) throw over.waitError;
          return over.receipt === undefined ? { status: 1, gasUsed: 21000n, gasPrice: gwei(30) } : over.receipt;
        },
      };
    }),
  };
  return { signer, sent };
}

describe("sendTransfer", () => {
  it("sends native value with no calldata and reports the real fee from the receipt", async () => {
    const { signer, sent } = fakeSigner();
    const res = await sendTransfer(signer, { address: null, symbol: "ETH", decimals: 18 }, TO, 10n ** 17n, {});
    expect(sent[0]).toMatchObject({ to: TO, value: 10n ** 17n });
    expect(sent[0].data).toBeUndefined();
    expect(res).toEqual({ hash: "0xhash", gasUsed: 21000n, fee: 21000n * gwei(30) });
  });

  it("encodes an ERC-20 transfer with the exact base-unit amount (18 decimals, as BSC USDT)", async () => {
    const { signer, sent } = fakeSigner();
    const amount = 1234567890123456789n;
    await sendTransfer(signer, { address: TOKEN, symbol: "USDT", decimals: 18 }, TO, amount, {});
    expect(sent[0].to).toBe(TOKEN);
    expect(sent[0].value).toBeUndefined();
    const parsed = ERC20.parseTransaction({ data: sent[0].data as string })!;
    expect(parsed.name).toBe("transfer");
    expect(parsed.args[0]).toBe(TO);
    expect(parsed.args[1]).toBe(amount);
  });

  it("applies EIP-1559 fees, the explicit nonce, and the estimated gas limit", async () => {
    const { signer, sent } = fakeSigner({ estimate: 65000n });
    await sendTransfer(signer, { address: null, symbol: "ETH", decimals: 18 }, TO, 1n, {
      fees: { kind: "eip1559", maxFeePerGas: gwei(40), maxPriorityFeePerGas: gwei(2) },
      nonce: 7,
    });
    expect(sent[0]).toMatchObject({ type: 2, maxFeePerGas: gwei(40), maxPriorityFeePerGas: gwei(2), nonce: 7, gasLimit: 65000n });
    expect(sent[0].gasPrice).toBeUndefined();
  });

  it("applies legacy gasPrice", async () => {
    const { signer, sent } = fakeSigner();
    await sendTransfer(signer, { address: null, symbol: "BNB", decimals: 18 }, TO, 1n, { fees: { kind: "legacy", gasPrice: gwei(3) } });
    expect(sent[0]).toMatchObject({ type: 0, gasPrice: gwei(3) });
    expect(sent[0].maxFeePerGas).toBeUndefined();
  });

  it("calls onSent with the hash as soon as it is broadcast", async () => {
    const { signer } = fakeSigner();
    const onSent = vi.fn();
    await sendTransfer(signer, { address: null, symbol: "ETH", decimals: 18 }, TO, 1n, { onSent });
    expect(onSent).toHaveBeenCalledWith("0xhash");
  });

  it("throws when the receipt reports failure", async () => {
    const { signer } = fakeSigner({ receipt: { status: 0, gasUsed: 21000n, gasPrice: gwei(1) } });
    await expect(sendTransfer(signer, { address: null, symbol: "ETH", decimals: 18 }, TO, 1n, {})).rejects.toThrow(/reverted|failed/i);
  });

  it("surfaces a wait timeout instead of hanging", async () => {
    const { signer } = fakeSigner({ waitError: new Error("timeout exceeded") });
    await expect(sendTransfer(signer, { address: null, symbol: "ETH", decimals: 18 }, TO, 1n, { timeoutMs: 10 })).rejects.toThrow(/timeout/i);
  });

  it("rejects a bad recipient, a zero amount, and a missing receipt before spending anything", async () => {
    const { signer } = fakeSigner({ receipt: null });
    const tok = { address: null, symbol: "ETH", decimals: 18 };
    await expect(sendTransfer(signer, tok, "0x123", 1n, {})).rejects.toThrow(/address/i);
    await expect(sendTransfer(signer, tok, TO, 0n, {})).rejects.toThrow(/amount/i);
    expect(signer.sendTransaction).not.toHaveBeenCalled();
    await expect(sendTransfer(signer, tok, TO, 1n, {})).rejects.toThrow(/receipt/i);
  });
});
