# AlphaGuard Quant Engine

> **Deterministic backtesting & slippage risk workbench for open-source trading engines**

Built for **Bytex Open-Source Trading Engine Hackathon** (DoraHacks) — Track: **Open Source / Quant / Backtesting**.

## Links
- **Live Interactive Demo:** https://krishna-manohar123.github.io/bytex-alpha-guard/
- **Interactive Pitch Deck (PDF-ready):** https://krishna-manohar123.github.io/bytex-alpha-guard/presentation.html
- **Hackathon Page:** https://dorahacks.io/hackathon/bytex-trading-engine/detail
- **Submission Deadline:** January 6, 2027
- **Demo Video Required?** No

## Problem Statement
Retail and open-source quant developers frequently ship backtests that ignore slippage, latency, and fee drag—leading to strategies that look profitable on paper but blow up on live orderbooks.

## Solution Overview
AlphaGuard simulates deterministic OHLCV fills with configurable bps slippage, maker/taker fees, stop-loss caps, and volatility regime switching, exporting clean JSON strategy configs compatible with open-source engines like Bytex.

## Key Features
- Interactive SMA Crossover + RSI Momentum strategy simulator
- Configurable bps slippage, maker/taker fee drag, and max position sizing
- Real-time equity curve & drawdown SVG visualization
- Live Sharpe, Sortino, Max Drawdown, Win Rate, and Profit Factor calculation
- One-click export of reproducible Bytex-compatible JSON strategy manifest
- Built-in Node.js REST API (`/api/backtest`, `/api/health`) for automated CI backtest checks

## Architecture
- **Frontend:** Responsive HTML5, CSS3, Vanilla JS with live SVG visualizations and zero-build deployment (GitHub Pages ready).
- **Backend API:** Zero-dependency Node.js HTTP REST API (`server.js`) exposing domain endpoints under `/api/*`.
- **Pitch Deck:** Interactive 16:9 HTML slide deck (`presentation.html`) with one-click print-to-PDF export.

## Run Locally
```bash
# Run the full-stack backend + frontend server
node server.js
# Open http://localhost:4101
```

## API Endpoints
- `GET /api/health — Engine status & version`
- `POST /api/backtest — Run deterministic backtest and return metrics + equity curve`

## Ready-to-Paste Submission Summary
**Title:** AlphaGuard Quant Engine
**Tagline:** Deterministic backtesting & slippage risk workbench for open-source trading engines
**Track:** Open Source / Quant / Backtesting
**Description:** AlphaGuard Quant Engine is a zero-dependency backtesting and risk-auditing workbench that stress-tests trading strategies under realistic slippage, fees, and volatility regimes while exporting engine-ready JSON configs and deterministic run reports.

---
*Built by KRISHNA-MANOHAR123 (krishnamanohar5708@gmail.com)*
