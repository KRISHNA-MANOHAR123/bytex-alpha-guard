import test from 'node:test';
import assert from 'node:assert/strict';
import { chiSquare1DfSurvival, kupiecPofPValue, parseCsvBars, runBacktest } from '../src/core/engine.ts';

test('parseCsvBars reads the close column instead of volume', () => {
  const csv = 'timestamp,open,high,low,close,volume\n2026-01-01,100,105,99,102.5,999999';
  const bars = parseCsvBars(csv);
  assert.equal(bars[0].close, 102.5);
});

test('parseCsvBars rejects CSV missing close column', () => {
  assert.throws(() => parseCsvBars('date,open,volume\n2026-01-01,100,5000'), /close/i);
});

test('chiSquare1DfSurvival returns exact low p-value for extreme LR', () => {
  const p = chiSquare1DfSurvival(10.8276);
  assert.ok(p < 0.002);
});

test('rolling out-of-sample Kupiec test actually fails on excessive exceptions', () => {
  const p = kupiecPofPValue(200, 15, 0.01);
  assert.ok(p < 0.05);
});

test('runBacktest is deterministic for identical seeds', () => {
  const cfg = { fastSma: 9, slowSma: 26, slippageBps: 8, makerFeeBps: 2, takerFeeBps: 6, latencyMs: 140, partialFillPct: 85, regime: 'synthetic_chop', seed: 2027 };
  assert.deepEqual(runBacktest(cfg).metrics, runBacktest(cfg).metrics);
});
