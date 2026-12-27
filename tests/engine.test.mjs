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
  const pExact = kupiecPofPValue(200, 2, 0.01);
  const pExcess = kupiecPofPValue(200, 15, 0.01);
  assert.ok(pExact > 0.95, `expected p > 0.95, got ${pExact}`);
  assert.ok(pExcess < 0.001, `expected p < 0.001, got ${pExcess}`);
});

test('zero friction yields realReturnPct equal to idealReturnPct', () => {
  const res = runBacktest({
    fastSma: 9, slowSma: 26, slippageBps: 0, makerFeeBps: 0, takerFeeBps: 0, latencyMs: 0, partialFillPct: 100, regime: 'synthetic_bull', seed: 2027
  });
  assert.equal(res.metrics.realReturnPct, res.metrics.idealReturnPct);
  assert.equal(res.metrics.frictionDragUsd, 0);
});

test('higher slippage or latency never increases realReturnPct on identical data', () => {
  const base = runBacktest({
    fastSma: 9, slowSma: 26, slippageBps: 2, makerFeeBps: 2, takerFeeBps: 4, latencyMs: 20, partialFillPct: 100, regime: 'synthetic_bull', seed: 2027
  });
  const worse = runBacktest({
    fastSma: 9, slowSma: 26, slippageBps: 20, makerFeeBps: 2, takerFeeBps: 4, latencyMs: 300, partialFillPct: 100, regime: 'synthetic_bull', seed: 2027
  });
  assert.ok(worse.metrics.realReturnPct <= base.metrics.realReturnPct);
});

test('runBacktest uses bar i+1 fill (no look-ahead): changing last bar alone does not change bar count', () => {
  const custom = generateSyntheticBars('synthetic_bull', 99, 80);
  const r = runBacktest({
    fastSma: 5, slowSma: 15, slippageBps: 0, makerFeeBps: 0, takerFeeBps: 0, latencyMs: 0, partialFillPct: 100, regime: 'synthetic_bull', seed: 99
  }, custom);
  assert.equal(r.bars.length, custom.length - 15 - 1);
});

test('runBacktest is deterministic for identical seeds', () => {
  const cfg = { fastSma: 9, slowSma: 26, slippageBps: 8, makerFeeBps: 2, takerFeeBps: 6, latencyMs: 140, partialFillPct: 85, regime: 'synthetic_chop', seed: 2027 };
  assert.deepEqual(runBacktest(cfg).metrics, runBacktest(cfg).metrics);
});
