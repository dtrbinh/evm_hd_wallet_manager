# EVM HD Wallet Manager: cyberpunk redesign + logic hardening

## Intent
Rebuild the whole UI in a cyberpunk + blockchain style and fix the logic problems found in review.
The app stays a client-side tool: derive HD wallets from a seed phrase on any EVM chain, check native/USDT
balances, multi-send (1->N) and multi-receive (N->1), export history. Nothing is sent to any server.

## Goals
- Full visual redesign (all screens), responsive 375/768/1024/1440, keyboard accessible, reduced-motion safe.
- Fix the money-safety and security bugs below; cover the pure logic with unit tests.
- No runtime CDN dependency for code or fonts.

## Non-goals
- No new features (no WalletConnect, no hardware wallets, no account/back end).
- No change to what the app does with a seed phrase: held in memory only, never stored or sent.

## Approach (chosen: A, on the owner's stack)
Next.js (static export) + React + TypeScript + Tailwind, ethers v6 only, everything bundled (no CDN).
Vite was dropped at the owner's request because it is not their stack. Rejected B (keep no-build): leaves CDN
scripts, global state and inline handlers.
Own calls (revertible): TypeScript for the money logic; Tailwind tokens instead of Bootstrap; inline SVG icons
instead of Font Awesome; self-hosted fonts via next/font; CSV export instead of the `xlsx` package (heavy,
known vulnerabilities); Vitest + Testing Library for tests.

## Visual design
- App shell: top bar (brand, network pill, session timer, lock) + left rail (Wallets, Multi-send, Multi-receive,
  History, Settings) + KPI strip + data table + side detail panel. Mobile: bottom tab bar.
- Palette (tokens): bg #07070D / surface #0E0F1A / line #232647; neon cyan #00F0FF (primary), magenta #FF2BD6
  (accent), acid green #39FF88 (success), amber #FFB000 (warning), red #FF3860 (danger).
  Text #E6E8FF on surface passes 4.5:1; neon colors used for accents/large text, not small body text.
- Type: Orbitron (headings, 700/900), JetBrains Mono (addresses, hashes, numbers, tabular).
- Motifs: chamfered corners via clip-path, 1px neon borders, faint grid + scanline background, block-hash
  ticker, glitch on the brand only. Hover 150-250ms; all motion off under prefers-reduced-motion.
- States: loading skeletons, per-wallet progress, clear error + retry, empty states, destructive confirms
  (type-to-confirm before sending funds).

## Logic fixes (all 6)
1. Gas/nonce: EIP-1559 fees via `getFeeData` (legacy fallback); one managed nonce per sender; send then wait
   for the receipt with timeout; fee from `gasUsed * effectiveGasPrice`; `estimateGas` per tx, not constants.
2. No hard-coded POL/USDT: native symbol and decimals from the selected chain; ERC-20 `decimals()`/`symbol()`
   read on-chain; exports use real symbols.
3. Single library (ethers v6); web3.js removed.
4. XSS: no `innerHTML`/`dangerouslySetInnerHTML` with external data (chainlist names/icons); render as React text nodes; strict CSP
   without `unsafe-inline`/`unsafe-eval`; remote icon URLs validated (https only).
5. Secrets: remove the fake memory wipe and Math.random fallback. Derive keys on demand from the mnemonic held
   in one closure, no private keys stored on wallet objects; lock/idle timeout drops all references and reloads.
6. Structure: modules (chains, wallets, tokens, tx, history, ui/*), typed events, no globals, no inline handlers.
Extra bugs found: USDT hard-coded to 6 decimals (BSC USDT is 18, so wrong balances and wrong amounts);
amounts via float math (`Math.floor(amount*1e6)`); `console.log` of tx details; duplicated POL/USDT send code.

## Testing
Vitest: amount parsing/formatting with decimals (no floats), fee math, nonce sequencing, address validation,
chainlist sanitising. Manual: testnet only (Sepolia, BSC testnet) for send/receive. Real funds are not used.

## Delivery
Work on branch `redesign-cyberpunk` in ~/Documents/evm_hd_wallet_manager. Nothing is pushed or deployed
until the owner says so. Hosting (Vercel like the portfolio, or GitHub Pages via Actions) is a settings change made by the owner at merge time.
