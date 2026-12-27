# Architecture — AlphaGuard Quant Engine

## System Flow
```text
Browser SPA (React + Vite + TS) + WebGL 3D Volatility Surface (public/3d.html) -> Pure TS engine (src/core/engine.ts) -> CSV parser (close header), SMA engine, rolling VaR/CVaR/Kupiec POF.
```

## Core Differentiator
Every strategy is evaluated against the exact same dataset, next-bar fill rule (no look-ahead bias), slippage/fee/latency friction breakdown, and rolling 100-bar out-of-sample Kupiec POF test.

## Key Limitations & Honesty Disclosure
Paper/simulation mode only (no real-money execution). Synthetic series are labeled Simulation. Latency cost is an explicit linear assumption (1.5 bps per 100 ms).

## 3–5 Minute Demonstration Script
1. Open live 3D site & show wireframe terrain reacting to regime/latency. 2. Switch Slippage & Latency sliders to expose how zero-friction profit turns negative under execution reality. 3. Upload public/sample-ohlcv.csv and show header-validated close parsing. 4. Show rolling 100-bar OOS Kupiec POF PASS/FAIL p-value.
