import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chiSquare1DfSurvival,
  generateSyntheticBars,
  kupiecPofPValue,
  parseCsvBars,
  runBacktest
} from '../src/core/engine.ts';

test('generateSyntheticBars is deterministic for a fixed seed', () => {
  const a = generateSyntheticBars('synthetic_chop', 2027, 40);
  const b = generateSyntheticBars('synthetic_chop', 2027, 40);
  assert.deepEqual(a, b);
});

test('parseCsvBars reads the close column instead of volume', () => {
  const csv = 'timestamp,open,high,low,close,volume\n2026-01-01,100,105,99,102.5,999999';
  const bars = parseCsvBars(csv);
  assert.equal(bars[0].close, 102.5);
});

test('parseCsvBars rejects missing close, non-numeric, and <= 0 values', () => {
  assert.throws(() => parseCsvBars('date,open,volume\n2026-01-01,100,5000'), /close/i);
  assert.throws(() => parseCsvBars('date,close\n2026-01-01,abc'), /Invalid close/i);
  assert.throws(() => parseCsvBars('date,close\n2026-01-01,-10'), /Invalid close/i);
  assert.throws(() => parseCsvBars('date,close\n2026-01-01,0'), /Invalid close/i);
});

test('chiSquare1DfSurvival returns exact low p-value for extreme LR', () => {
  const p = chiSquare1DfSurvival(10.8276);
  assert.ok(p < 0.002);
});

test('kupiecPofPValue: expected exceptions yields p near 1; excess yields p near 0', () => {
  assert.ok(kupiecPofPValue(200, 2, 0.01) > 0.95);
  assert.ok(kupiecPofPValue(200, 15, 0.01) < 0.001);
});

test('zero friction yields realReturnPct equal to idealReturnPct', () => {
  const res = runBacktest({
    fastSma: 9, slowSma: 26, slippageBps: 0, makerFeeBps: 0, takerFeeBps: 0, latencyMs: 0, partialFillPct: 100, regime: 'synthetic_bull', seed: 2027
  });
  assert.equal(res.metrics.realReturnPct, res.metrics.idealReturnPct);
  assert.equal(res.metrics.frictionDragUsd, 0);
  assert.equal(res.friction.directExecutionCostUsd, 0);
});

test('closed-form single-entry cost test (independent of engine formulas)', () => {
  // Strictly rising 30-bar series triggers exactly 1 entry on $100,000 notional (100% fill).
  // With 10 bps slippage, 10 bps taker fee, 0 ms latency:
  //   expected entry slippage = $100,000 * 0.001 = $100.00
  //   expected entry fee      = $100,000 * 0.001 = $100.00
  const bars = Array.from({ length: 30 }, (_, idx) => ({ ts: `B${idx}`, close: 100 + idx }));
  const res = runBacktest({
    fastSma: 3, slowSma: 10, slippageBps: 10, makerFeeBps: 0, takerFeeBps: 10, latencyMs: 0, partialFillPct: 100, regime: 'synthetic_bull'
  }, bars);
  assert.equal(res.metrics.trades, 1);
  assert.ok(Math.abs(res.friction.slippageUsd - 100) < 0.01);
  assert.ok(Math.abs(res.friction.feesUsd - 100) < 0.01);
  assert.ok(Math.abs(res.friction.latencyUsd - 0) < 0.01);
});

test('single entry at bar i fills at prices[i+1] (no look-ahead)', () => {
  // Strictly rising bars trigger entry on the very first eligible signal bar
  const bars = Array.from({ length: 40 }, (_, idx) => ({ ts: `B${idx}`, close: 100 + idx }));
  const r1 = runBacktest({ fastSma: 3, slowSma: 10, slippageBps: 0, makerFeeBps: 0, takerFeeBps: 0, latencyMs: 0, partialFillPct: 100, regime: 'synthetic_bull' }, bars);
  const barsAlt = bars.map((b, i) => i === 11 ? { ...b, close: b.close * 2 } : b);
  const r2 = runBacktest({ fastSma: 3, slowSma: 10, slippageBps: 0, makerFeeBps: 0, takerFeeBps: 0, latencyMs: 0, partialFillPct: 100, regime: 'synthetic_bull' }, barsAlt);
  // Bar 11 price jump doubles the fill price for the signal at bar 10, halving shares acquired
  // so mark-to-market equity on bar 12 (idealEquity[1]) must drop sharply vs baseline.
  assert.ok(r2.idealEquity[1] < r1.idealEquity[1] * 0.6);
});

test('look-ahead mutation test: mutating only final bar leaves all earlier equity untouched', () => {
  const barsA = generateSyntheticBars('synthetic_bull', 99, 80);
  const barsB = barsA.map((b, i) => i === barsA.length - 1 ? { ...b, close: b.close * 10 } : { ...b });
  const cfg = { fastSma: 5, slowSma: 15, slippageBps: 0, makerFeeBps: 0, takerFeeBps: 0, latencyMs: 0, partialFillPct: 100, regime: 'synthetic_bull', seed: 99 };
  const rA = runBacktest(cfg, barsA);
  const rB = runBacktest(cfg, barsB);
  assert.deepEqual(rA.idealEquity.slice(0, -1), rB.idealEquity.slice(0, -1));
  assert.deepEqual(rA.realEquity.slice(0, -1), rB.realEquity.slice(0, -1));
});

test('runBacktest is deterministic for identical seeds', () => {
  const cfg = { fastSma: 9, slowSma: 26, slippageBps: 8, makerFeeBps: 2, takerFeeBps: 6, latencyMs: 140, partialFillPct: 85, regime: 'synthetic_chop', seed: 2027 };
  assert.deepEqual(runBacktest(cfg).metrics, runBacktest(cfg).metrics);
});
