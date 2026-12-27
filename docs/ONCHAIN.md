# On-Chain Evidence — AlphaGuard Quant Engine (Stellar Testnet)

## Current Status
- **Browser read-only verifier (`src/App.tsx`):** Implemented. Computes canonical SHA-256 of `{ engine, params, metrics }` locally via Web Crypto API and checks `https://horizon-testnet.stellar.org/accounts/<G...>` for `data[key]`, reporting `MATCH` or `MISMATCH`.
- **Anchored Testnet Transaction:** *Not yet broadcast from this environment* (no funded Testnet account secret key is present, and `@stellar/stellar-sdk` is not installed in `package.json`).

## How to Anchor Your Own Real Testnet Transaction
1. Copy `.env.example` to `.env` (`.env` is git-ignored; verify with `git check-ignore .env`).
2. Fund a Testnet keypair using Friendbot (`https://friendbot.stellar.org?addr=<G...>`).
3. Run `STELLAR_NETWORK=testnet STELLAR_ANCHOR_SECRET=S... node scripts/anchor.ts <64-char-sha256-hex>`.
4. Record the real returned public key (`G...`), transaction hash, Horizon link (`https://horizon-testnet.stellar.org/transactions/<hash>`), ledger number, and manifest digest here.
