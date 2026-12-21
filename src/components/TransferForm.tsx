"use client";
import { isAddress } from "ethers";
import { useState } from "react";
import { shortAddr } from "../lib/addr";
import { AmountError, formatAmount, parseAmount } from "../lib/amount";
import { appStore } from "../state/store";
import { useAppState } from "../state/useAppState";
import { validateBatch, type BatchItem } from "../tx/batch";
import type { FeeSettings } from "../tx/fees";
import { ProgressDialog } from "./ProgressDialog";
import { Badge } from "./ui/Pill";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { Dialog } from "./ui/Dialog";
import { Icon } from "./ui/Icon";
import { Input, Textarea } from "./ui/Input";
import { Table, Td, Th } from "./ui/Table";

type Mode = "send" | "receive";
type Plan = { items: BatchItem[]; fees: FeeSettings; errors: string[]; feeEstimate: bigint };

const NATIVE_GAS = 21_000n;
const TOKEN_GAS = 90_000n;

/** send: one wallet pays many receivers (one "address, amount" per line). receive: many wallets pay one address. */
export function TransferForm({ mode }: { mode: Mode }) {
  const wallets = useAppState((s) => s.wallets);
  const chain = useAppState((s) => s.chain);
  const token = useAppState((s) => s.token);
  const provider = useAppState((s) => s.provider);

  const [sender, setSender] = useState<number>(wallets[0]?.index ?? 0);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [lines, setLines] = useState("");
  const [receiver, setReceiver] = useState("");
  const [amount, setAmount] = useState("");
  const [useAll, setUseAll] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [running, setRunning] = useState<{ items: BatchItem[]; fees: FeeSettings } | null>(null);

  const isNative = token.address === null;
  const gasUnits = isNative ? NATIVE_GAS : TOKEN_GAS;

  const review = async () => {
    const problems: string[] = [];
    const specs: { from: number; to: string; amount: bigint | "all" }[] = [];
    let defaultAmount: bigint | null = null;
    const parse = (text: string, where: string): bigint | null => {
      try {
        return parseAmount(text, token.decimals);
      } catch (e) {
        problems.push(`${where}: ${e instanceof AmountError ? e.message : "invalid amount"}`);
        return null;
      }
    };

    if (mode === "send") {
      if (amount.trim()) defaultAmount = parse(amount, "Default amount");
      const rows = lines.split("\n").map((l) => l.trim()).filter(Boolean);
      rows.forEach((row, i) => {
        const [addr, amt] = row.split(/[\s,;]+/);
        if (!isAddress(addr ?? "")) return void problems.push(`Line ${i + 1}: invalid address`);
        const v = amt ? parse(amt, `Line ${i + 1}`) : defaultAmount;
        if (v === null) {
          if (!amt) problems.push(`Line ${i + 1}: no amount (set a default amount or add one to the line)`);
          return;
        }
        specs.push({ from: sender, to: addr, amount: v });
      });
    } else {
      if (!isAddress(receiver.trim())) problems.push("Receiver: invalid address");
      if (picked.size === 0) problems.push("Select at least one sending wallet");
      let v: bigint | "all" | null = "all";
      if (!useAll) v = parse(amount, "Amount");
      if (v !== null) for (const idx of picked) if (isAddress(receiver.trim())) specs.push({ from: idx, to: receiver.trim(), amount: v });
    }
    if (problems.length) return setErrors(problems);

    setBusy(true);
    try {
      const fees = await appStore.currentFees();
      const unitPrice = fees.kind === "eip1559" ? fees.maxFeePerGas : fees.gasPrice;
      const reserve = gasUnits * unitPrice;
      const byIndex = new Map(wallets.map((w) => [w.index, w]));
      const items: BatchItem[] = [];
      specs.forEach((sp, i) => {
        const w = byIndex.get(sp.from);
        if (!w) return;
        let amt: bigint;
        if (sp.amount === "all") {
          const bal = (isNative ? w.native : w.token) ?? 0n;
          amt = isNative ? (bal > reserve ? bal - reserve : 0n) : bal;
        } else amt = sp.amount;
        items.push({ index: i + 1, from: appStore.signerFor(sp.from), to: sp.to, amount: amt });
      });
      const balances = new Map<string, bigint>();
      for (const w of wallets) {
        const b = isNative ? w.native : w.token;
        if (b !== null) balances.set(w.address.toLowerCase(), b);
      }
      const errs = validateBatch(items, token, balances, reserve);
      if (!isNative) {
        // A token transfer still burns native currency for gas.
        const need = new Map<string, bigint>();
        for (const it of items) need.set(it.from.address.toLowerCase(), (need.get(it.from.address.toLowerCase()) ?? 0n) + reserve);
        for (const [addr, n] of need) {
          const have = wallets.find((w) => w.address.toLowerCase() === addr)?.native;
          if (have === null || have === undefined || have < n) errs.push(`${shortAddr(addr)} may not hold enough ${chain.symbol} for gas`);
        }
      }
      setPlan({ items, fees, errors: errs, feeEstimate: reserve * BigInt(items.length) });
      setConfirmText("");
      setErrors([]);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Could not prepare the transfers"]);
    } finally {
      setBusy(false);
    }
  };

  const confirmed = plan !== null && confirmText.trim().toLowerCase() === chain.name.toLowerCase();
  const toggle = (i: number) =>
    setPicked((p) => {
      const n = new Set(p);
      n.has(i) ? n.delete(i) : n.add(i);
      return n;
    });
  const bal = (i: number) => {
    const w = wallets.find((x) => x.index === i);
    const b = isNative ? w?.native : w?.token;
    return b == null ? "—" : formatAmount(b, token.decimals);
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 p-4 md:p-6">
      <h1 className="glow-cyan font-display text-xl font-bold uppercase tracking-widest">{mode === "send" ? "Multi-send" : "Receive"}</h1>
      <p className="text-sm text-muted">
        {mode === "send"
          ? `One wallet pays several receivers in ${token.symbol} on ${chain.name}.`
          : `Several wallets pay one address in ${token.symbol} on ${chain.name}.`}
      </p>

      <Card>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void review();
          }}
        >
          {mode === "send" ? (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="font-display text-[11px] uppercase tracking-[0.18em] text-muted">From wallet</span>
                <select value={sender} onChange={(e) => setSender(Number(e.target.value))} className="min-h-11 border bg-bg px-3 font-mono text-sm">
                  {wallets.map((w) => (
                    <option key={w.index} value={w.index}>#{w.index} {shortAddr(w.address)} · {bal(w.index)} {token.symbol}</option>
                  ))}
                </select>
              </label>
              <Textarea label="Receivers" rows={5} value={lines} onChange={(e) => setLines(e.target.value)} placeholder={"0xabc…, 0.5\n0xdef…, 1.25"} hint="One per line: address, amount. A line without an amount uses the default below." spellCheck={false} />
              <Input label="Default amount (optional)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.0" />
            </>
          ) : (
            <>
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1 font-display text-[11px] uppercase tracking-[0.18em] text-muted">Sending wallets</legend>
                <button type="button" className="min-h-11 self-start text-xs text-cyan underline" onClick={() => setPicked(picked.size === wallets.length ? new Set() : new Set(wallets.map((w) => w.index)))}>
                  {picked.size === wallets.length ? "Clear selection" : "Select all"}
                </button>
                <div className="max-h-56 overflow-y-auto border border-line">
                  {wallets.map((w) => (
                    <label key={w.index} className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line/60 px-3 font-mono text-xs last:border-b-0 hover:bg-raised">
                      <input type="checkbox" checked={picked.has(w.index)} onChange={() => toggle(w.index)} className="size-4 accent-cyan" />
                      <span>#{w.index}</span>
                      <span className="text-muted">{shortAddr(w.address)}</span>
                      <span className="ml-auto">{bal(w.index)} {token.symbol}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <Input label="Receiver address" value={receiver} onChange={(e) => setReceiver(e.target.value)} placeholder="0x…" spellCheck={false} autoComplete="off" />
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" checked={useAll} onChange={(e) => setUseAll(e.target.checked)} className="size-4 accent-cyan" />
                Send the whole balance{isNative ? " (minus estimated gas)" : ""}
              </label>
              {!useAll && <Input label={`Amount per wallet (${token.symbol})`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.0" />}
            </>
          )}
          {errors.length > 0 && (
            <ul role="alert" className="flex flex-col gap-1 text-xs text-red">
              {errors.map((er) => (
                <li key={er} className="flex gap-1.5"><Icon name="alert" size={14} className="shrink-0" />{er}</li>
              ))}
            </ul>
          )}
          <Button type="submit" loading={busy} disabled={!provider}>Review transfers</Button>
        </form>
      </Card>

      <Dialog open={plan !== null} onClose={() => setPlan(null)} title="Review transfers">
        {plan && (
          <div className="flex flex-col gap-4">
            <Table caption="Transfers to send">
              <thead>
                <tr><Th>#</Th><Th>From</Th><Th>To</Th><Th className="text-right">Amount</Th></tr>
              </thead>
              <tbody>
                {plan.items.map((it) => (
                  <tr key={it.index}>
                    <Td>{it.index}</Td>
                    <Td>{shortAddr(it.from.address)}</Td>
                    <Td>{shortAddr(it.to)}</Td>
                    <Td className="text-right">{formatAmount(it.amount, token.decimals)} {token.symbol}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <p className="font-mono text-xs text-muted">
              Estimated max fee: ~{formatAmount(plan.feeEstimate, chain.decimals)} {chain.symbol} ({plan.fees.kind === "eip1559" ? "EIP-1559" : "legacy"})
            </p>
            {chain.testnet ? <Badge tone="green">testnet</Badge> : <Badge tone="amber">mainnet · real funds</Badge>}
            {plan.errors.length > 0 && (
              <ul role="alert" className="flex flex-col gap-1 text-xs text-red">
                {plan.errors.map((er) => <li key={er}>{er}</li>)}
              </ul>
            )}
            <Input label={`Type "${chain.name}" to confirm`} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" spellCheck={false} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPlan(null)}>Cancel</Button>
              <Button disabled={!confirmed || plan.errors.length > 0} onClick={() => (setRunning({ items: plan.items, fees: plan.fees }), setPlan(null))}>
                Send {plan.items.length}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {running && <ProgressDialog items={running.items} fees={running.fees} onClose={() => setRunning(null)} />}
    </div>
  );
}
