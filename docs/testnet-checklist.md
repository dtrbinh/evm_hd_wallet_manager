# Manual testnet checklist

Use a throwaway phrase and faucet funds only. Run once on Sepolia and once on BSC testnet (also fine on Polygon Amoy).

- [ ] Unlock with a test phrase, range 0–4. Wallet addresses match your reference wallet.
- [ ] Balances load for native and for a test ERC-20; the token symbol and decimals shown are the contract's own.
- [ ] Multi-send from wallet 0 to 3 receivers with different amounts. Review lists all 3; the Send button stays disabled until the chain name is typed.
- [ ] Each transfer reaches "done" with a working explorer link; fees shown match the explorer.
- [ ] Receive: collect from 3 wallets to one address with "whole balance" and with a fixed amount.
- [ ] Abort: start a 5-transfer batch, press Abort; remaining transfers show "skipped" and nothing is sent after.
- [ ] Failure: send an amount larger than the balance. It is blocked at review; a transfer reverted on-chain shows "failed" without stopping other senders.
- [ ] Idle lock: set auto-lock to 1 minute, wait. A warning appears, then the vault locks and wallets are gone.
- [ ] Lock now: wallets disappear; the phrase field is empty.
- [ ] History export opens in a spreadsheet without running any cell as a formula.
