export interface Bar { ts: string; close: number; }
export interface BacktestParams {
  fastSma: number;
  slowSma: number;
  slippageBps: number;
  makerFeeBps: number;
  takerFeeBps: number;
  latencyMs: number;
  partialFillPct: number;
  regime: 'synthetic_bull' | 'synthetic_chop' | 'synthetic_crash';
  seed?: number;
}
export interface FrictionBreakdown {
  slippageUsd: number;
  feesUsd: number;
  latencyUsd: number;
  directExecutionCostUsd: number;
  unfilledShareDragUsd: number;
}
export interface BacktestResult {
  params: BacktestParams;
  bars: Bar[];
  idealEquity: number[];
  realEquity: number[];
  drawdownPct: number[];
  friction: FrictionBreakdown;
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
    oosObservations: number;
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

export function generateSyntheticBars(regime: BacktestParams['regime'], seed = 2027, count = 320): Bar[] {
  const rand = mulberry32(seed);
  const out: Bar[] = [{ ts: 'S000', close: 1000 }];
  for (let i = 1; i < count; i++) {
    const drift = regime === 'synthetic_bull' ? 0.0014 : regime === 'synthetic_crash' ? -0.0015 : Math.sin(i / 16) * 0.0012;
    const vol = regime === 'synthetic_crash' ? 0.027 : regime === 'synthetic_chop' ? 0.019 : 0.012;
    const prev = out[i - 1].close;
    out.push({ ts: `S${String(i).padStart(3, '0')}`, close: Number(Math.max(50, prev * (1 + drift + (rand() - 0.5) * 2 * vol)).toFixed(4)) });
  }
  return out;
}

/**
 * Parses CSV using the header row to find the 'close' column (never uses volume!).
 * Throws an explicit error if header or numeric close values are invalid.
 */
export function parseCsvBars(text: string): Bar[] {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) throw new Error('CSV must include a header row and at least one data row.');
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const closeIdx = headers.indexOf('close');
  if (closeIdx === -1) throw new Error('CSV header must contain a "close" column (found: ' + headers.join(', ') + ').');
  const tsIdx = headers.findIndex(h => h === 'timestamp' || h === 'date' || h === 'time');

  const bars: Bar[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map(c => c.trim());
    const close = Number(cols[closeIdx]);
    if (!Number.isFinite(close) || close <= 0) throw new Error(`Invalid close price on CSV line ${i + 1}: "${cols[closeIdx]}"`);
    bars.push({ ts: tsIdx >= 0 ? cols[tsIdx] : `R${i}`, close });
  }
  return bars;
}

// Error function approximation (Abramowitz & Stegun 7.1.26) for exact 1-df chi-square survival p-value
function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const ans = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? ans : 2 - ans;
}

export function chiSquare1DfSurvival(lr: number): number {
  if (!Number.isFinite(lr) || lr <= 0) return 1;
  return Math.max(0, Math.min(1, erfc(Math.sqrt(lr / 2))));
}

export function kupiecPofPValue(n: number, x: number, alpha = 0.01): number {
  if (n <= 0) return 1;
  if (x === 0) return chiSquare1DfSurvival(-2 * (n * Math.log(1 - alpha)));
  if (x === n) return chiSquare1DfSurvival(-2 * (n * Math.log(alpha)));
  const pHat = x / n;
  const lr = -2 * ((n - x) * Math.log((1 - alpha) / (1 - pHat)) + x * Math.log(alpha / pHat));
  return chiSquare1DfSurvival(lr);
}

export function sma(prices: number[], i: number, n: number): number {
  let sum = 0;
  for (let k = i - n + 1; k <= i; k++) sum += prices[k];
  return sum / n;
}

/**
 * Look-ahead free backtest: signal computed at bar i close fills at bar i+1 close!
 * Kupiec POF test uses a strictly OUT-OF-SAMPLE rolling 100-bar historical VaR window.
 */
export function runBacktest(raw: BacktestParams, customBars?: Bar[]): BacktestResult {
  const params: BacktestParams = {
    fastSma: Math.max(2, Math.min(40, Math.round(raw.fastSma))),
    slowSma: Math.max(Math.round(raw.fastSma) + 2, Math.min(100, Math.round(raw.slowSma))),
    slippageBps: Math.max(0, Math.min(100, raw.slippageBps)),
    makerFeeBps: Math.max(0, Math.min(50, raw.makerFeeBps)),
    takerFeeBps: Math.max(0, Math.min(80, raw.takerFeeBps)),
    latencyMs: Math.max(0, Math.min(1000, raw.latencyMs)),
    partialFillPct: Math.max(20, Math.min(100, raw.partialFillPct)),
    regime: raw.regime,
    seed: raw.seed ?? 2027
  };

  const bars = customBars && customBars.length > params.slowSma + 12 ? customBars : generateSyntheticBars(params.regime, params.seed, 320);
  const prices = bars.map(b => b.close);
  const initial = 100000;
  let iCash = initial, iPos = 0, rCash = initial, rPos = 0, rEntry = 0, rEntryRaw = 0, rUnfilledCash = 0, trades = 0, wins = 0;
  let slipCost = 0, feeCost = 0, latCost = 0, unfilledDrag = 0;
  const idealEquity: number[] = [], realEquity: number[] = [], drawdownPct: number[] = [], rets: number[] = [];
  let peak = initial, maxDd = 0;

  // Explicit linear latency slippage assumption: 1.5 bps per 100 ms
  // Unified fee convention: takerFeeBps applied on both entry and exit
  const latencyBps = (params.latencyMs / 100) * 1.5;
  const fillRatio = params.partialFillPct / 100;

  // Signal on bar i, execute on bar i+1 (no look-ahead bias!)
  for (let i = params.slowSma; i < prices.length - 1; i++) {
    const f = sma(prices, i, params.fastSma);
    const s = sma(prices, i, params.slowSma);
    const fillPrice = prices[i + 1];

    if (f > s) {
      if (iPos === 0) { iPos = iCash / fillPrice; iCash = 0; }
      if (rPos === 0) {
        const alloc = rCash * fillRatio;
        rUnfilledCash = rCash - alloc;
        rEntryRaw = fillPrice;
        const exec = fillPrice * (1 + (params.slippageBps + latencyBps) / 10000);
        const fee = alloc * (params.takerFeeBps / 10000);
        slipCost += alloc * (params.slippageBps / 10000);
        latCost += alloc * (latencyBps / 10000);
        feeCost += fee;
        rPos = (alloc - fee) / exec;
        rCash -= alloc;
        rEntry = exec;
        trades++;
      }
    } else if (f < s) {
      if (iPos > 0) { iCash = iPos * fillPrice; iPos = 0; }
      if (rPos > 0) {
        if (rUnfilledCash > 0 && rEntryRaw > 0) {
          // Independent opportunity cost on the unfilled share from entry to exit fill price
          unfilledDrag += rUnfilledCash * ((fillPrice - rEntryRaw) / rEntryRaw);
          rUnfilledCash = 0;
        }
        const exec = fillPrice * (1 - (params.slippageBps + latencyBps) / 10000);
        const gross = rPos * exec;
        const fee = gross * (params.takerFeeBps / 10000);
        slipCost += gross * (params.slippageBps / 10000);
        latCost += gross * (latencyBps / 10000);
        feeCost += fee;
        rCash += gross - fee;
        if (exec > rEntry) wins++;
        rPos = 0;
        trades++;
      }
    }

    const iEq = iCash + iPos * fillPrice;
    const rEq = rCash + rPos * fillPrice;
    if (realEquity.length > 0) rets.push((rEq - realEquity[realEquity.length - 1]) / realEquity[realEquity.length - 1]);
    idealEquity.push(Number(iEq.toFixed(2)));
    realEquity.push(Number(rEq.toFixed(2)));
    peak = Math.max(peak, rEq);
    const dd = (peak - rEq) / peak;
    maxDd = Math.max(maxDd, dd);
    drawdownPct.push(Number((-dd * 100).toFixed(2)));
  }

  // Rolling 100-bar OUT-OF-SAMPLE Kupiec POF test
  const win = 100;
  let exceptions = 0, oosObservations = 0;
  let latestVar99 = 0;
  if (rets.length > win) {
    for (let t = win; t < rets.length; t++) {
      const hist = rets.slice(t - win, t).sort((a, b) => a - b);
      const var99 = Math.abs(Math.min(0, hist[Math.floor(0.01 * hist.length)] ?? 0));
      latestVar99 = var99;
      if (rets[t] < -var99) exceptions++;
      oosObservations++;
    }
  }
  const kupiecPValue = kupiecPofPValue(oosObservations, exceptions, 0.01);

  const finalI = idealEquity[idealEquity.length - 1] ?? initial;
  const finalR = realEquity[realEquity.length - 1] ?? initial;
  const totalDrag = finalI - finalR;
  const directCosts = slipCost + feeCost + latCost;

  const mean = rets.reduce((a, b) => a + b, 0) / (rets.length || 1);
  const std = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length || 1)) || 1e-6;
  const down = rets.filter(r => r < 0);
  const downStd = Math.sqrt(down.reduce((a, b) => a + b ** 2, 0) / (down.length || 1)) || 1e-6;
  const sorted = [...rets].sort((a, b) => a - b);
  const tail95 = sorted.slice(0, Math.max(1, Math.floor(0.05 * sorted.length)));
  const cvar95 = Math.abs(Math.min(0, tail95.reduce((a, b) => a + b, 0) / tail95.length));

  return {
    params,
    bars: bars.slice(params.slowSma + 1),
    idealEquity,
    realEquity,
    drawdownPct,
    friction: {
      slippageUsd: Number(slipCost.toFixed(2)),
      feesUsd: Number(feeCost.toFixed(2)),
      latencyUsd: Number(latCost.toFixed(2)),
      directExecutionCostUsd: Number(directCosts.toFixed(2)),
      unfilledShareDragUsd: Number(unfilledDrag.toFixed(2))
    },
    metrics: {
      idealReturnPct: Number((((finalI - initial) / initial) * 100).toFixed(2)),
      realReturnPct: Number((((finalR - initial) / initial) * 100).toFixed(2)),
      frictionDragUsd: Number(totalDrag.toFixed(2)),
      sharpe: Number(((mean / std) * Math.sqrt(252)).toFixed(2)),
      sortino: Number(((mean / downStd) * Math.sqrt(252)).toFixed(2)),
      maxDrawdownPct: Number((maxDd * 100).toFixed(2)),
      var99Pct: Number((latestVar99 * 100).toFixed(2)),
      cvar95Pct: Number((cvar95 * 100).toFixed(2)),
      kupiecPValue: Number(kupiecPValue.toFixed(4)),
      kupiecPass: kupiecPValue >= 0.05,
      exceptions,
      oosObservations,
      trades,
      winRatePct: trades >= 2 ? Number(((wins / Math.floor(trades / 2)) * 100).toFixed(1)) : 0
    }
  };
}
