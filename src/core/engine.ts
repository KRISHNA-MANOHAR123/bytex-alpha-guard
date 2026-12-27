export interface Bar { ts: string; close: number; }
export interface BacktestParams {
  fastSma: number;
  slowSma: number;
  slippageBps: number;
  makerFeeBps: number;
  takerFeeBps: number;
  latencyMs: number;
  partialFillPct: number;
  regime: 'bull' | 'chop' | 'crash' | 'btcusdt' | 'equity';
  seed?: number;
}
export interface BacktestResult {
  params: BacktestParams;
  bars: Bar[];
  idealEquity: number[];
  realEquity: number[];
  drawdownPct: number[];
  metrics: {
    idealReturnPct: number;
    realReturnPct: number;
    frictionDragUsd: number;
    sharpe: number;
    sortino: number;
    maxDrawdownPct: number;
    var99Pct: number;
    cvar95Pct: number;
    kupiecPValue: number;
    kupiecPass: boolean;
    exceptions: number;
    trades: number;
    winRatePct: number;
  };
}

export function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateRegimeBars(regime: BacktestParams['regime'], seed = 2027, count = 260): Bar[] {
  const rand = mulberry32(seed);
  const start = regime === 'btcusdt' ? 88400 : regime === 'equity' ? 24100 : 1000;
  const out: Bar[] = [{ ts: 'D000', close: start }];
  for (let i = 1; i < count; i++) {
    const drift =
      regime === 'bull' ? 0.0017 :
      regime === 'crash' ? -0.0016 :
      regime === 'chop' ? Math.sin(i / 14) * 0.0011 :
      regime === 'btcusdt' ? Math.sin(i / 28) * 0.0021 + 0.0007 :
      0.0005 + Math.cos(i / 35) * 0.0007;
    const vol =
      regime === 'crash' ? 0.029 :
      regime === 'btcusdt' ? 0.024 :
      regime === 'chop' ? 0.018 : 0.011;
    const prev = out[i - 1].close;
    const next = Math.max(prev * 0.25, prev * (1 + drift + (rand() - 0.5) * 2 * vol));
    out.push({ ts: `D${String(i).padStart(3, '0')}`, close: Number(next.toFixed(4)) });
  }
  return out;
}

export function parseCsvBars(text: string): Bar[] {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  const bars: Bar[] = [];
  for (const line of lines) {
    const cols = line.split(',').map(c => c.trim());
    const lastNum = Number(cols[cols.length - 1]);
    if (Number.isFinite(lastNum) && lastNum > 0) {
      bars.push({ ts: cols[0] || `D${bars.length}`, close: lastNum });
    }
  }
  return bars;
}

export function sma(prices: number[], i: number, n: number): number {
  let sum = 0;
  for (let k = i - n + 1; k <= i; k++) sum += prices[k];
  return sum / n;
}

export function kupiecPofPValue(n: number, x: number, alpha = 0.01): number {
  if (n <= 0) return 1;
  const pHat = Math.min(0.9999, Math.max(0.0001, x / n));
  if (x === 0) {
    const lr = -2 * (n * Math.log(1 - alpha));
    return Math.exp(-lr / 2);
  }
  const lr = -2 * (
    (n - x) * Math.log((1 - alpha) / (1 - pHat)) +
    x * Math.log(alpha / pHat)
  );
  // Chi-square df=1 survival approx: erfc(sqrt(lr/2)) ~ exp(-lr/2)
  return Math.max(0, Math.min(1, Math.exp(-Math.max(0, lr) / 2)));
}

export function runBacktest(rawParams: BacktestParams, customBars?: Bar[]): BacktestResult {
  const params: BacktestParams = {
    fastSma: Math.max(2, Math.min(40, Math.round(rawParams.fastSma))),
    slowSma: Math.max(Math.round(rawParams.fastSma) + 2, Math.min(100, Math.round(rawParams.slowSma))),
    slippageBps: Math.max(0, Math.min(100, rawParams.slippageBps)),
    makerFeeBps: Math.max(0, Math.min(50, rawParams.makerFeeBps)),
    takerFeeBps: Math.max(0, Math.min(80, rawParams.takerFeeBps)),
    latencyMs: Math.max(0, Math.min(1000, rawParams.latencyMs)),
    partialFillPct: Math.max(20, Math.min(100, rawParams.partialFillPct)),
    regime: rawParams.regime,
    seed: rawParams.seed ?? 2027
  };

  const bars = (customBars && customBars.length > params.slowSma + 10)
    ? customBars
    : generateRegimeBars(params.regime, params.seed, 260);
  const prices = bars.map(b => b.close);

  const initial = 100000;
  let iCash = initial, iPos = 0;
  let rCash = initial, rPos = 0, rEntry = 0, trades = 0, wins = 0;
  const idealEquity: number[] = [];
  const realEquity: number[] = [];
  const drawdownPct: number[] = [];
  const rets: number[] = [];
  let peak = initial, maxDd = 0;

  const latencyBps = (params.latencyMs / 100) * 1.6;
  const fillRatio = params.partialFillPct / 100;

  for (let i = params.slowSma; i < prices.length; i++) {
    const f = sma(prices, i, params.fastSma);
    const s = sma(prices, i, params.slowSma);
    const p = prices[i];

    if (f > s) {
      if (iPos === 0) { iPos = iCash / p; iCash = 0; }
      if (rPos === 0) {
        const alloc = rCash * fillRatio;
        const exec = p * (1 + (params.slippageBps + latencyBps) / 10000);
        const fee = alloc * (params.takerFeeBps / 10000);
        rPos = (alloc - fee) / exec;
        rCash -= alloc;
        rEntry = exec;
        trades++;
      }
    } else if (f < s) {
      if (iPos > 0) { iCash = iPos * p; iPos = 0; }
      if (rPos > 0) {
        const exec = p * (1 - (params.slippageBps + latencyBps) / 10000);
        const gross = rPos * exec;
        const fee = gross * ((params.makerFeeBps + params.takerFeeBps) / 20000);
        rCash += gross - fee;
        if (exec > rEntry) wins++;
        rPos = 0;
        trades++;
      }
    }

    const iEq = iCash + iPos * p;
    const rEq = rCash + rPos * p;
    if (realEquity.length > 0) rets.push((rEq - realEquity[realEquity.length - 1]) / realEquity[realEquity.length - 1]);
    idealEquity.push(Number(iEq.toFixed(2)));
    realEquity.push(Number(rEq.toFixed(2)));
    peak = Math.max(peak, rEq);
    const dd = (peak - rEq) / peak;
    maxDd = Math.max(maxDd, dd);
    drawdownPct.push(Number((-dd * 100).toFixed(2)));
  }

  const finalI = idealEquity[idealEquity.length - 1] ?? initial;
  const finalR = realEquity[realEquity.length - 1] ?? initial;
  const mean = rets.reduce((a, b) => a + b, 0) / (rets.length || 1);
  const std = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length || 1)) || 1e-6;
  const down = rets.filter(r => r < 0);
  const downStd = Math.sqrt(down.reduce((a, b) => a + b ** 2, 0) / (down.length || 1)) || 1e-6;

  const sorted = [...rets].sort((a, b) => a - b);
  const idx99 = Math.floor(0.01 * sorted.length);
  const var99 = Math.abs(Math.min(0, sorted[idx99] ?? 0));
  const tail95 = sorted.slice(0, Math.max(1, Math.floor(0.05 * sorted.length)));
  const cvar95 = Math.abs(Math.min(0, tail95.reduce((a, b) => a + b, 0) / tail95.length));

  const exceptions = rets.filter(r => r < -var99).length;
  const kupiecPValue = kupiecPofPValue(rets.length, exceptions, 0.01);

  return {
    params,
    bars: bars.slice(params.slowSma),
    idealEquity,
    realEquity,
    drawdownPct,
    metrics: {
      idealReturnPct: Number((((finalI - initial) / initial) * 100).toFixed(2)),
      realReturnPct: Number((((finalR - initial) / initial) * 100).toFixed(2)),
      frictionDragUsd: Number((finalI - finalR).toFixed(2)),
      sharpe: Number(((mean / std) * Math.sqrt(252)).toFixed(2)),
      sortino: Number(((mean / downStd) * Math.sqrt(252)).toFixed(2)),
      maxDrawdownPct: Number((maxDd * 100).toFixed(2)),
      var99Pct: Number((var99 * 100).toFixed(2)),
      cvar95Pct: Number((cvar95 * 100).toFixed(2)),
      kupiecPValue: Number(kupiecPValue.toFixed(4)),
      kupiecPass: kupiecPValue >= 0.05,
      exceptions,
      trades,
      winRatePct: trades >= 2 ? Number(((wins / Math.floor(trades / 2)) * 100).toFixed(1)) : 0
    }
  };
}
