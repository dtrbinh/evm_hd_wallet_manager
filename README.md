# EVM HD Wallet Manager

Client-side HD wallet manager for EVM chains: derive many wallets from one recovery phrase, see balances, multi-send from one wallet, collect into one address. Next.js (static export), React, TypeScript, Tailwind 4, ethers v6. No backend.

## Security model

- The recovery phrase lives in one in-memory vault, never in storage, URL or a wallet record. Private keys are derived at signing time and not kept.
- Auto-lock after inactivity (default 10 min) and a Lock button drop the vault and the wallet list.
- Money math is exact (`bigint` with on-chain decimals); amounts are parsed from strings, never floats.
- No `innerHTML`, no `eval`, no CDN: fonts are self-hosted, a CSP is shipped, and chainlist data is sanitised (https-only RPC/icons).
- Transfers need a typed network-name confirmation. History is in memory only.
- Use a dedicated wallet and test on testnets first (see `docs/testnet-checklist.md`).

## Develop

```bash
npm install
npm run dev        # http://localhost:3000, add ?demo for a simulated chain (dev only)
npm test           # vitest
npm run typecheck
npm run build      # static site in out/
```

`?demo` works only under `npm run dev` (it is removed from production builds). It uses a public test phrase and a fake chain, so every screen can be tried without funds.

## Deploy

`.github/workflows/pages.yml` (disabled) deploys to GitHub Pages with `NEXT_BASE_PATH=/evm_hd_wallet_manager`; Vercel needs no config (`vercel.json` adds headers).
