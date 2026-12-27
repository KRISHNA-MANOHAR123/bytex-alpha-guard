# Testing — AlphaGuard Quant Engine

## Verified Test Status
- **Result:** 5/5 passing (tests/engine.test.mjs importing src/core/engine.ts)
- All tests import the **real production modules** from `src/` (no duplicated test logic).

## Run Tests Locally
```bash
node --test tests/*.test.mjs
# or via npm script:
npm test
```
