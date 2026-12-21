# EVM HD Wallet Manager Cyberpunk Redesign Implementation Plan (Next.js)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the app as a Next.js (static export) + React + TypeScript app with a cyberpunk UI and fix the money-safety and security bugs.

**Architecture:** Pure-logic modules in `src/lib`, `src/chains`, `src/wallet`, `src/tx` (unit-tested, framework-free); UI is React client components in `src/components` (React escapes text by default; `dangerouslySetInnerHTML` is banned); one small store hook wires logic to UI. ethers v6 is the only chain library. Static export (`output: "export"`), no server, no CDN. Same stack as the owner's portfolio (Next.js, React, Tailwind).

**Tech Stack:** Next.js (App Router, static export; read `node_modules/next/dist/docs` before writing Next code), React, TypeScript (strict), Tailwind 4 with CSS tokens, ethers v6, Vitest + @testing-library/react, `next/font` self-hosted (Orbitron, JetBrains Mono), deploy to Vercel or GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-21-cyberpunk-redesign-design.md`

## Global Constraints

- Work only on branch `redesign-cyberpunk`; never push or deploy without the owner saying so.
- Money math is `bigint` + token decimals read from chain; no `parseFloat`/`Math.floor(x*10**n)` anywhere.
- No `innerHTML`/`dangerouslySetInnerHTML`, `eval`, CDN script/style/font, or `console.log` of keys/tx data. All wallet UI is `"use client"`.
- Seed phrase lives only in one in-memory vault object; private keys are derived at sign time and never stored on wallet records.
- Native symbol/decimals come from the chain; USDT/token decimals and symbol from `decimals()`/`symbol()`.
- Palette tokens: bg `#07070D`, surface `#0E0F1A`, line `#232647`, cyan `#00F0FF`, magenta `#FF2BD6`, green `#39FF88`, amber `#FFB000`, red `#FF3860`, text `#E6E8FF`. Fonts: Orbitron (headings), JetBrains Mono (numbers/addresses). `prefers-reduced-motion` disables all animation.
- UI must work at 375, 768, 1024, 1440 px with no horizontal page scroll; touch targets >= 44 px; visible focus rings.
- Tests/real sends use testnets only (Sepolia, BSC testnet, Polygon Amoy).

## Review Focus

- BSC USDT (18 decimals) vs Polygon USDT (6): amounts and balances correct on both.
- Amount strings like `0.1`, `1e-7`, `1,5`, `0`, `-1`, 19 decimal places: rejected or parsed exactly, never floated.
- Chainlist entry with `<img onerror>` in its name or a `javascript:`/`http:` icon: rendered as inert text, icon dropped.
- One failed tx in a batch must not break nonce order for the remaining ones of the same sender, and the UI must show per-tx status.
- Idle lock: after timeout no mnemonic, signer or wallet list remains reachable; sending is blocked until re-init.

---

### Task 1: Scaffold Next.js + TS + tooling

**Files:** Create `package.json`, `next.config.ts` (`output: "export"`, `trailingSlash: true`, `images.unoptimized`, `basePath` from env `NEXT_BASE_PATH`), `tsconfig.json`, `vitest.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`; Modify `.gitignore`.

**Interfaces:** Produces npm scripts `dev`, `build`, `test`, `typecheck`.

- [ ] **Step 1:** Move legacy `index.html`, `scripts/`, `styles/` to `legacy/` (kept until Task 12). Scaffold Next.js in place (TypeScript, App Router, Tailwind, `src/` dir); install `ethers@6`, dev `vitest jsdom @testing-library/react @testing-library/jest-dom`. Use Node from `~/.config/dev-env.sh` (`zsh -ic`).
- [ ] **Step 2:** Read the Next docs in `node_modules/next/dist/docs` (static export, client components, fonts) before writing config. Load Orbitron and JetBrains Mono through `next/font/google` (self-hosted at build time).
- [ ] **Step 3:** Placeholder page renders "boot". Run `npm run build` and `npm test -- --run`. Expected: static `out/` is produced; "no tests" tolerated.
- [ ] **Step 4:** Commit `chore: scaffold next.js`.

### Task 2: Amount math

**Files:** Create `src/lib/amount.ts`, `src/lib/amount.test.ts`.

**Interfaces:** Produces `parseAmount(input: string, decimals: number): bigint` (throws `AmountError` with `code: "empty"|"format"|"precision"|"nonpositive"`), `formatAmount(value: bigint, decimals: number, maxFraction = 6): string`.

- [ ] **Step 1:** Write failing tests: `parseAmount("0.1",18)===100000000000000000n`; `("1",6)===1000000n`; `("1.5",6)===1500000n`; `"0"`,`"-1"`→nonpositive; `"1,5"`,`"abc"`,`"1e-7"`→format; `"0.1234567"` with 6 decimals→precision; `formatAmount(1500000n,6)==="1.5"`, `(10n**18n,18)==="1"`, `(1n,18,6)==="0.000000"` shown as `"<0.000001"`.
- [ ] **Step 2:** Run `npx vitest run src/lib/amount.test.ts`; Expected FAIL.
- [ ] **Step 3:** Implement with string split on `.`, regex `^\d+(\.\d+)?$`, no float.
- [ ] **Step 4:** Run tests; Expected PASS. Commit `feat: exact amount math`.

### Task 3: Chains, USDT map, chainlist sanitising

**Files:** Create `src/chains/types.ts`, `src/chains/builtin.ts`, `src/chains/chainlist.ts`, `src/chains/chains.test.ts`.

**Interfaces:** `Chain = { id: number; name: string; symbol: string; decimals: number; rpc: string[]; explorer?: string; icon?: string; testnet: boolean }`; `BUILTIN_CHAINS: Chain[]` (Ethereum 1, BSC 56, Polygon 137, Arbitrum 42161, Optimism 10, Base 8453, Sepolia 11155111, BSC testnet 97, Polygon Amoy 80002); `KNOWN_USDT: Record<number,string>` (carry over addresses from `legacy/scripts/constants.js`); `sanitizeChainlist(raw: unknown): Chain[]`; `searchChains(chains: Chain[], q: string, includeTestnets: boolean): Chain[]`; `fetchChainlist(signal?: AbortSignal): Promise<Chain[]>` (falls back to `BUILTIN_CHAINS` on any failure).

- [ ] **Step 1:** Failing tests: entry with name `<img src=x onerror=alert(1)>` kept as plain string; `icon: "javascript:..."` and `"http://..."` dropped; non-https RPC dropped; entries without chainId dropped; names truncated to 64 chars; `searchChains(...,"poly",false)` excludes testnets.
- [ ] **Step 2:** Run tests; FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit `feat: chain model + safe chainlist`.

### Task 4: Fees and tx cost

**Files:** Create `src/tx/fees.ts`, `src/tx/fees.test.ts`.

**Interfaces:** `type FeeSettings = { kind: "eip1559"; maxFeePerGas: bigint; maxPriorityFeePerGas: bigint } | { kind: "legacy"; gasPrice: bigint }`; `pickFees(fd: { gasPrice: bigint|null; maxFeePerGas: bigint|null; maxPriorityFeePerGas: bigint|null }, bumpPercent = 10): FeeSettings`; `txCost(gasUsed: bigint, effectiveGasPrice: bigint): bigint`.

- [ ] **Step 1:** Tests: EIP-1559 data -> `eip1559` with values bumped by 10% (integer math); only `gasPrice` -> `legacy` bumped; all null -> throws; `txCost(21000n, 30n*10n**9n)===630000000000000n`.
- [ ] **Step 2-4:** FAIL, implement, PASS. Commit `feat: fee selection`.

### Task 5: HD vault

**Files:** Create `src/wallet/vault.ts`, `src/wallet/vault.test.ts`.

**Interfaces:** `createVault(mnemonic: string): Vault` (throws on invalid phrase); `Vault = { address(index: number): string; path(index: number): string; signer(index: number, provider: Provider): Wallet; lock(): void }`; after `lock()` every method throws `VaultLockedError`. Path is `m/44'/60'/0'/0/{index}`.

- [ ] **Step 1:** Tests with the public test phrase `test test test test test test test test test test test junk`: `address(0)==="0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"`, `address(1)==="0x70997970C51812dc3A010C7d01b50e0d17dc79C8"`; invalid phrase throws; after `lock()` `address(0)` throws; no property of the returned object (own or prototype) holds a private key string (`JSON.stringify` of enumerable fields contains no 66-char hex).
- [ ] **Step 2-4:** FAIL, implement (mnemonic kept in a closure variable, nulled on lock; derive with `HDNodeWallet.fromPhrase(m, undefined, path)`), PASS. Commit `feat: hd vault`.

### Task 6: Token info and balances

**Files:** Create `src/tx/token.ts`, `src/tx/balances.ts`, `src/tx/balances.test.ts`.

**Interfaces:** `TokenInfo = { address: string | null; symbol: string; decimals: number }` (`address:null` = native); `nativeToken(chain: Chain): TokenInfo`; `loadToken(provider: Provider, address: string): Promise<TokenInfo>` (reads `symbol()`/`decimals()`, throws `"not a token"` if no code at address); `fetchBalances(provider, token, addresses: string[], concurrency = 5): Promise<Array<{address:string; balance:bigint|null; error?:string}>>`.

- [ ] **Step 1:** Tests with a fake provider: 18-decimals token info is read from chain (not assumed); `address` with no code -> rejects; `fetchBalances` returns per-address errors without failing the whole call and never runs more than `concurrency` calls at once.
- [ ] **Step 2-4:** FAIL, implement, PASS. Commit `feat: token info and balances`.

### Task 7: Transfer engine (single + batch)

**Files:** Create `src/tx/transfer.ts`, `src/tx/batch.ts`, `src/tx/transfer.test.ts`, `src/tx/batch.test.ts`.

**Interfaces:**
- `sendTransfer(signer: Wallet, token: TokenInfo, to: string, amount: bigint, opts: { fees?: FeeSettings; nonce?: number; timeoutMs?: number }): Promise<{ hash: string; gasUsed: bigint; fee: bigint }>`. One code path for native and ERC-20; runs `estimateGas`; waits for the receipt; throws on status 0 or timeout (default 120000).
- `type BatchItem = { index: number; from: Wallet; to: string; amount: bigint }`
- `type ItemResult = { index: number; status: "ok"|"failed"|"skipped"; hash?: string; fee?: bigint; error?: string }`
- `runBatch(items: BatchItem[], token: TokenInfo, deps: { send: typeof sendTransfer; getNonce(address: string): Promise<number>; onUpdate(r: ItemResult & { state: "pending"|"sent"|"done" }): void; signal?: AbortSignal }): Promise<ItemResult[]>`. Gets each sender's starting nonce once; items of the same sender get consecutive nonces and run in order; different senders run in parallel; a failed item does not consume or skip nonces of later items (the engine re-reads the pending nonce after a failure); abort marks the rest `skipped`.
- `validateBatch(items, token, balances: Map<string,bigint>, gasReserve: bigint): string[]` returns human errors (zero/negative amount, invalid address, duplicate sender+receiver, sender balance < total + gas reserve for native).

- [ ] **Step 1:** Tests with fake `send`/`getNonce`: sender A items get nonces n, n+1, n+2; A and B run concurrently; item 2 of A fails -> item 3 still sent with the correct re-read nonce; abort -> remaining `skipped`; `validateBatch` flags insufficient native balance (amount + gas) and invalid address.
- [ ] **Step 2-4:** FAIL, implement, PASS. Commit `feat: transfer engine`.

### Task 8: Session, history, CSV export

**Files:** Create `src/lib/idle.ts`, `src/tx/history.ts`, `src/lib/csv.ts` and a `.test.ts` for each.

**Interfaces:** `createIdleLock(opts: { timeoutMs: number; warnMs: number; onWarn(secondsLeft: number): void; onLock(): void; now?: () => number }): { touch(): void; extend(): void; stop(): void }`; `createHistory(): { add(e: HistoryEntry): void; all(): HistoryEntry[]; clear(): void }` with `HistoryEntry = { time: number; chainId: number; token: string; from: string; to: string; amount: string; hash?: string; status: "ok"|"failed"; error?: string }`; `toCsv(rows: Array<Record<string,string|number>>): string` (RFC 4180 quoting; prefixes cells starting with `= + - @` with `'` to stop CSV injection).

- [ ] **Step 1:** Tests: lock fires exactly once after timeout (fake timers), `touch()` resets, warn fires before lock; `toCsv` quotes commas/quotes/newlines and neutralises `=SUM(A1)`.
- [ ] **Step 2-4:** FAIL, implement, PASS. Commit `feat: idle lock, history, csv`.

### Task 9: Design system (Tailwind tokens + React primitives)

**Files:** Create `src/app/globals.css` (Tailwind `@theme` tokens), `src/components/ui/{Button,Input,Card,Pill,Badge,Dialog,Toast,Skeleton,Progress,Tabs,Table}.tsx`, `src/components/ui/Icon.tsx`, `src/components/ui/ui.test.tsx`, `src/app/kit/page.tsx` (dev-only showcase).

**Interfaces:** `Icon({ name }: { name: IconName })` inline Lucide-style SVGs (wallet, send, inbox, history, settings, lock, copy, external, alert, check, x, search, chevron); each primitive takes `className` and standard HTML props; `Dialog` traps focus, closes on Esc, restores focus; `Toast` uses `role="status"`/`aria-live`.

- [ ] **Step 1:** Test: rendering `<Pill>{"<img src=x onerror=alert(1)>"}</Pill>` produces text and zero `img`; `Dialog` Esc closes and focus returns to the trigger.
- [ ] **Step 2:** Tokens in `@theme` (palette from Global Constraints, spacing, radii, neon glows), chamfered corners via `clip-path` utility, grid + scanline background, focus ring `outline-2 outline-cyan`, `motion-reduce:` variants disable all animation.
- [ ] **Step 3:** Build the primitives; `/kit` page shows all of them; screenshot with Playwright at 375 and 1440, verify contrast (>= 4.5:1 for body text) and focus visibility. Commit `feat: design system`.

### Task 10: App shell, network picker, seed gate

**Files:** Create `src/state/store.ts` (+ `useStore.ts`), `src/components/Shell.tsx`, `NetworkPicker.tsx`, `SeedGate.tsx`; Modify `src/app/page.tsx`.

**Interfaces:** `store` exposes `getState()`, `subscribe(fn)`, actions `setChain(chain)`, `unlock(mnemonic: string, range: { from: number; to: number })`, `lock()`; state: `chain`, `token`, `vault | null`, `wallets: Array<{ index: number; address: string; native?: bigint; token?: bigint }>`, `status`. The store is the only place that holds the `Vault`.

- [ ] **Step 1:** Shell: top bar (brand glitch on hover only, network pill, session timer, lock button), left rail (Wallets, Multi-send, Multi-receive, History, Settings), mobile bottom tab bar, KPI strip placeholders.
- [ ] **Step 2:** Network picker: popular chips + searchable keyboard-navigable listbox, testnet toggle, built-in list first then `fetchChainlist`, RPC health check with fallback across `chain.rpc`.
- [ ] **Step 3:** Seed gate: masked textarea with reveal toggle, `autoComplete="off" spellCheck={false}`, range inputs (0-99, max 100 wallets), validates through `createVault`, clears the field after unlock, warns to use a testnet or dedicated wallet.
- [ ] **Step 4:** Build, open in Playwright, screenshot 375/768/1024/1440; no horizontal scroll. Commit `feat: shell, network picker, seed gate`.

### Task 11: Wallets, Multi-send/receive, History, Settings screens

**Files:** Create `src/components/{WalletsView,TransferForm,ProgressDialog,HistoryView,SettingsView}.tsx`, `src/components/ui/Toast` wiring.

- [ ] **Step 1:** Wallets: KPI strip (count, native total, token total), table (index, address with copy + explorer link, native, token), sticky header, column sort, per-row refresh, skeleton while loading, token selector (native / USDT preset / paste any ERC-20 address via `loadToken`).
- [ ] **Step 2:** Transfer form for both modes: choose sender(s)/receiver(s) from wallets or custom addresses, amount via `parseAmount` with inline errors, fee preview from `pickFees` and `estimateGas`, `validateBatch` error list, review step listing every transfer, **type-to-confirm** (user types the chain name) before sending.
- [ ] **Step 3:** Progress dialog: per-item status (pending/sent/done/failed), explorer links, Abort button (`AbortSignal`), summary with totals and total fee; results appended to history.
- [ ] **Step 4:** History view with CSV export; Settings: idle timeout, fee bump %, lock now.
- [ ] **Step 5:** Wire to Tasks 2-8. Build; Playwright walk-through against a mocked provider in `?demo` mode (fake chain, balances, simulated sends) with screenshots of each screen at 375 and 1440. Commit `feat: wallet, transfer, history screens`.

### Task 12: Hardening, delivery, cleanup

**Files:** Modify `next.config.ts`; Create `.github/workflows/pages.yml` (or `vercel.json` if deployed on Vercel), `public/_headers`, `README.md`, `docs/testnet-checklist.md`; Delete `legacy/`.

- [ ] **Step 1:** Strict CSP: `default-src 'self'; script-src 'self' 'unsafe-inline'` only if Next's static export requires inline bootstrap scripts (prefer nonce/hashes if supported; document any exception); `connect-src 'self' https: wss:; img-src 'self' data: https:; base-uri 'none'; form-action 'none'`. Verify the built `out/` works with the policy in Playwright (no CSP violations in the console).
- [ ] **Step 2:** `grep -rnE "innerHTML|dangerouslySetInnerHTML|eval\(|console\.log|parseFloat|Math\.random|https://cdn" src` must return nothing.
- [ ] **Step 3:** Workflow: on push to `main` run `npm ci`, `npm test -- --run`, `npm run build`, deploy `out/` (Pages with `NEXT_BASE_PATH=/evm_hd_wallet_manager`, or Vercel). Do not enable or push.
- [ ] **Step 4:** README: features, security model (seed in memory only, derived keys, idle lock), testnet-only testing, dev commands. Remove `legacy/`.
- [ ] **Step 5:** Run `npm test -- --run`, `npm run typecheck`, `npm run build`; write the manual testnet checklist (Sepolia + BSC testnet: balances, multi-send to 3 receivers, multi-receive, abort, idle lock). Commit `chore: harden, deploy workflow, docs`.
