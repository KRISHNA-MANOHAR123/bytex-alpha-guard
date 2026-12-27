# AlphaGuard Quant Engine

Deterministic backtesting, execution-reality friction simulator, rolling out-of-sample Kupiec POF VaR audit workbench, and optional Stellar Testnet manifest hash verifier.

## Who This Is For
Small quantitative research teams and DeFi risk analysts auditing SMA/momentum backtests before capital deployment. Typical workflow: upload an OHLCV CSV (validated on the `close` header), compare zero-friction vs realistic execution equity curves, inspect the rolling 100-bar out-of-sample Kupiec POF p-value, and hash the canonical JSON manifest to compare against an anchored Stellar Testnet `ManageData` entry.

## What Is Real vs Simulated
- **Real:** Header-validated CSV parser (`src/core/engine.ts`), look-ahead-free next-bar fills (`signal bar i → fill bar i+1`), exact `erfc`-based 1-df chi-square Kupiec POF test, zero-dependency Node API (`server.js` calling the real `runBacktest` engine), browser Web Crypto SHA-256 hashing, and live read-only Stellar Testnet Horizon lookup (`horizon-testnet.stellar.org`).
- **Simulated:** Built-in market regimes (`synthetic_chop`, `synthetic_bull`, `synthetic_crash`) are clearly labeled **Simulation**. Latency cost uses an explicit linear assumption (`1.5 bps` per `100 ms`).
- **Not Included:** No live brokerage or real-money order execution. Anchoring a new `ManageData` transaction on Stellar Testnet requires your own Testnet key (see `.env.example`; never commit secret keys).

## Run Locally
```bash
npm install
npm test          # 9 real tests importing src/core/engine.ts
npx tsc --noEmit  # TypeScript check
npm run build     # Production build -> dist/
npm run dev       # Vite dev server
npm start         # Zero-dependency Node API on :4101 (/api/health, /api/backtest, /api/manifest)
```

## Live Pages
- Interactive 3D Site: https://krishna-manohar123.github.io/bytex-alpha-guard/
- Pitch Deck: https://krishna-manohar123.github.io/bytex-alpha-guard/presentation.html
- Sample CSV: `public/sample-ohlcv.csv` (illustrative synthetic OHLCV format sample)

## Known Limitations
- Built-in regimes are synthetic (not live exchange feeds).
- Latency slippage is modeled linearly rather than via full L2 orderbook queue simulation.
- No on-chain Testnet transaction is bundled until you anchor a manifest hash with your own Testnet key.
