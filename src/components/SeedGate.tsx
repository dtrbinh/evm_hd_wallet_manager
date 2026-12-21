"use client";
import { useState } from "react";
import { MAX_WALLETS, appStore } from "../state/store";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { Icon } from "./ui/Icon";
import { Input, Textarea } from "./ui/Input";

export function SeedGate({ demo = false }: { demo?: boolean }) {
  const [phrase, setPhrase] = useState("");
  const [reveal, setReveal] = useState(false);
  const [from, setFrom] = useState("0");
  const [to, setTo] = useState("9");
  const [error, setError] = useState<string>();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = appStore.unlock(phrase.trim().replace(/\s+/g, " "), { from: Number(from), to: Number(to) });
    if (r.ok) setPhrase(""); // never keep the phrase in the DOM or in component state
    else setError(r.error);
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8">
      <div>
        <h1 className="glow-cyan font-display text-2xl font-bold uppercase tracking-widest">Unlock vault</h1>
        <p className="mt-2 text-sm text-muted">
          Enter a recovery phrase to derive wallets. It stays in this tab&apos;s memory only and is wiped when you lock or the session idles out.
        </p>
      </div>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4" autoComplete="off">
          <div className="relative">
            <Textarea
              label="Recovery phrase"
              value={phrase}
              onChange={(e) => {
                setPhrase(e.target.value);
                setError(undefined);
              }}
              rows={3}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              error={error}
              hint="12 or 24 words separated by spaces"
              className={reveal ? "" : "[-webkit-text-security:disc]"}
            />
            <button
              type="button"
              onClick={() => setReveal((r) => !r)}
              aria-pressed={reveal}
              aria-label={reveal ? "Hide phrase" : "Show phrase"}
              className="absolute right-1 top-5 grid size-11 place-items-center text-muted hover:text-cyan"
            >
              <Icon name={reveal ? "eyeOff" : "eye"} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="From index" type="number" inputMode="numeric" min={0} value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input label="To index" type="number" inputMode="numeric" min={0} value={to} onChange={(e) => setTo(e.target.value)} hint={`Up to ${MAX_WALLETS} wallets`} />
          </div>
          {process.env.NODE_ENV !== "production" && demo && (
            <Button variant="ghost" onClick={() => import("../state/demo").then((m) => setPhrase(m.DEMO_MNEMONIC))}>
              Fill demo phrase
            </Button>
          )}
          <Button type="submit" disabled={!phrase.trim()}>
            <Icon name="lock" size={16} /> Derive wallets
          </Button>
        </form>
      </Card>
      <p className="flex gap-2 border border-amber/40 bg-amber/5 p-3 text-xs text-amber">
        <Icon name="shield" size={16} className="shrink-0" />
        Use a dedicated wallet and try testnets first. Never paste a phrase that holds funds you cannot afford to lose into any website you have not audited.
      </p>
    </div>
  );
}
