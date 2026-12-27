# AlphaGuard Quant Engine

Deterministic backtesting, execution-reality friction simulator, rolling out-of-sample Kupiec POF VaR audit workbench, and read-only Stellar Testnet manifest hash verifier.

## How to Run

### Prerequisites
- **Node.js** 22+ and **npm**

### Setup
```bash
npm install
cp .env.example .env
```
No secret key is required to run the web app, tests, build, or API. Only broadcasting a new Stellar Testnet anchor transaction requires `STELLAR_ANCHOR_SECRET`.

### Environment Variables
| Variable | Purpose | Required |
|---|---|---|
| `STELLAR_NETWORK` | Must be `testnet` for `scripts/anchor.ts` (refuses mainnet) | Anchor script only |
| `STELLAR_HORIZON_URL` | Horizon endpoint (default `https://horizon-testnet.stellar.org`) | No |
| `STELLAR_ANCHOR_ACCOUNT` | Public Testnet account (`G...`) for manifest anchoring | Anchor script only |
| `STELLAR_ANCHOR_SECRET` | Server-side signing secret (`S...`); never expose in frontend or commit | Anchor script only |
| `PORT` | Optional Node API port (default `4101`) | No |

### Start the Demo (One Command)
```bash
npm run dev
```
Open **`http://localhost:5173`** (React workbench), **`http://localhost:5173/3d.html`** (interactive Three.js 3D view), or **`http://localhost:5173/presentation.html`** (pitch deck).

### Other Commands
```bash
npm test          # 10 tests importing src/core/engine.ts
npx tsc --noEmit  # TypeScript strict check
npm run build     # Production build -> dist/
npm start         # Zero-dependency Node API on :4101 (/api/health, /api/backtest, /api/manifest)
```

## Who This Is For
Small quantitative research teams and DeFi risk analysts auditing momentum backtests before committing capital. Typical workflow: upload an OHLCV CSV (header-validated on `close`), compare ideal zero-friction vs realistic execution equity, inspect the rolling 100-bar out-of-sample Kupiec POF p-value, and verify the canonical SHA-256 manifest digest against a Stellar Testnet `ManageData` entry.

## Friction Accounting & Fee Convention
- **Unified fee model:** `takerFeeBps` is applied consistently on **both entry and exit** (this is documented directly in `src/core/engine.ts`).
- **Direct execution costs:** `slippageUsd`, `feesUsd`, and `latencyUsd` (linear assumption: `1.5 bps` per `100 ms`) are paid directly on traded notional.
- **Why `frictionDragUsd` (`idealFinal - realFinal`) differs from `directExecutionCostUsd`:** compounding path differences and idle cash held when `partialFillPct < 100%` affect ending equity independently of direct cash costs. The earlier misleading `unfilledShareDragUsd` row was removed from the cost table.

## Status
- **Runs on Stellar:** Live read-only Horizon Testnet `ManageData` verification in `src/App.tsx` (`MATCH` / `MISMATCH`). Broadcasting a new Testnet anchor transaction requires installing `@stellar/stellar-sdk` and funding a Testnet keypair (see `docs/ONCHAIN.md`).
- **Simulated:** Built-in market regimes (`synthetic_chop`, `synthetic_bull`, `synthetic_crash`) are clearly labeled **Simulation**. `public/sample-ohlcv.csv` is an illustrative OHLCV format sample.
- **Not built:** Live exchange data feeds, mainnet deployment, real-money order execution, and full L2 orderbook queue simulation.

## Live Pages
- Workbench (`/`): https://krishna-manohar123.github.io/bytex-alpha-guard/
- Interactive 3D View (`/3d.html`): https://krishna-manohar123.github.io/bytex-alpha-guard/3d.html
- Pitch Deck (`/presentation.html`): https://krishna-manohar123.github.io/bytex-alpha-guard/presentation.html

## License
MIT License — see [LICENSE](./LICENSE).
