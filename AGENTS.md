# AGENTS.md — Run Steps for Automated Readers

## Prerequisites
- Node.js 22+ and npm

## Setup
```bash
npm install
cp .env.example .env
```
No secret key is needed to run the web app, tests, or production build.

## Commands
- Start demo workbench: `npm run dev` (opens on `http://localhost:5173`)
- Run unit tests: `npm test` (10 tests importing `src/core/engine.ts`)
- Type-check: `npx tsc --noEmit`
- Production build: `npm run build` (outputs `dist/index.html`, `dist/3d.html`, `dist/presentation.html`, `dist/sample-ohlcv.csv`)
- Optional zero-dependency API: `npm start` (serves `/api/health`, `/api/backtest`, `/api/manifest` on `:4101`)

## Anchor Script (Optional, Testnet Only)
`scripts/anchor.ts` refuses to run unless `STELLAR_NETWORK=testnet` and requires `STELLAR_ANCHOR_SECRET` in the environment. Never commit `.env` or secret keys.
