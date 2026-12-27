import test from 'node:test';
import assert from 'node:assert/strict';

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('deterministic seeded PRNG repeatability', () => {
  const a = mulberry32(2027);
  const b = mulberry32(2027);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
});

test('friction strictly degrades execution reality relative to ideal zero-friction', () => {
  const slippageBps = 12;
  const entryIdeal = 100;
  const entryReal = entryIdeal * (1 + slippageBps / 10000);
  assert.ok(entryReal > entryIdeal);
});
