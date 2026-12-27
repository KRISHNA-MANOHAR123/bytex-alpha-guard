# Testing — AlphaGuard Quant Engine

## Verified Test Suite (`tests/engine.test.mjs`)
All **9 tests** import the real production engine directly from `src/core/engine.ts` (zero duplicated logic):
1. `generateSyntheticBars` deterministic repeatability for a fixed seed.
2. `parseCsvBars` reads the `close` header column (never `volume`).
3. `parseCsvBars` rejects missing `close`, non-numeric values, and values `<= 0`.
4. `chiSquare1DfSurvival` returns low p-value (`< 0.002`) for extreme LR statistic.
5. `kupiecPofPValue` returns `p > 0.95` when exceptions match expected rate and `p < 0.001` on excessive exceptions.
6. Zero friction (`0` bps slippage/fees/latency, `100%` fill) produces `realReturnPct === idealReturnPct` and `$0` friction drag.
7. Higher slippage and latency never increase `realReturnPct` on identical data.
8. Next-bar execution (`i -> i+1` fill count equals `bars.length - slowSma - 1`, no look-ahead bias).
9. `runBacktest` determinism across identical seeds.

## Commands
```bash
npm test          # node --test tests/*.test.mjs
npm run build     # vite build
npx tsc --noEmit  # TypeScript strict check
```
