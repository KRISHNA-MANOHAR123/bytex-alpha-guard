# AlphaGuard Quant Engine

**Swiss-Mechanical Risk Desk** — Deterministic backtesting, execution-reality simulator, and Kupiec VaR audit workbench for the **Bytex Open-Source Trading Engine Hackathon**.

## Live Links
- Live Workbench: https://krishna-manohar123.github.io/bytex-alpha-guard/
- Pitch Deck: https://krishna-manohar123.github.io/bytex-alpha-guard/presentation.html

## Formulas
- **99% Historical VaR:** 1st percentile daily return loss magnitude (`|Q_0.01(r)|`)
- **95% CVaR (Expected Shortfall):** Mean magnitude of returns in the worst 5% tail
- **Kupiec POF Likelihood Ratio:** `LR_POF = -2 ln[ ((1-α)^(N-x) · α^x) / ((1-p̂)^(N-x) · p̂^x) ]`, PASS when `p ≥ 0.05`

## Run Locally
```bash
npm install
npm test
npm run dev      # Frontend (Vite)
npm start        # Zero-dependency Node.js API (server.js on :4101)
```

## Security
- 2 MB JSON payload cap, strict numeric clamping, zero `eval`, explicit CORS allowlist, `X-Content-Type-Options: nosniff`.
