const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 4101;
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json' };

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function runBacktest(params = {}) {
  const fast = Math.max(3, Math.min(30, Number(params.fast) || 9));
  const slow = Math.max(fast + 2, Math.min(80, Number(params.slow) || 26));
  const slippageBps = Math.max(0, Number(params.slippageBps) || 5);
  const feeBps = Math.max(0, Number(params.feeBps) || 4);
  const regime = params.regime || 'mixed';
  const rand = seeded(42);
  const bars = 240;
  const prices = [100];
  for (let i = 1; i < bars; i++) {
    const drift = regime === 'bull' ? 0.0014 : regime === 'crash' ? -0.0011 : Math.sin(i / 28) * 0.0016;
    const vol = regime === 'crash' ? 0.024 : regime === 'chop' ? 0.019 : 0.013;
    prices.push(Math.max(10, prices[i - 1] * (1 + drift + (rand() - 0.5) * 2 * vol)));
  }
  let cash = 100000, pos = 0, fees = 0, trades = 0, wins = 0, entry = 0, peak = 100000, maxDd = 0;
  const equity = [], returns = [];
  const sma = (arr, i, n) => arr.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n;
  for (let i = slow; i < bars; i++) {
    const f = sma(prices, i, fast), s = sma(prices, i, slow), p = prices[i];
    if (f > s && pos === 0) {
      const exec = p * (1 + slippageBps / 10000);
      const fee = cash * (feeBps / 10000);
      fees += fee; pos = (cash - fee) / exec; cash = 0; entry = exec; trades++;
    } else if (f < s && pos > 0) {
      const exec = p * (1 - slippageBps / 10000);
      const gross = pos * exec;
      const fee = gross * (feeBps / 10000);
      fees += fee; cash = gross - fee; if (exec > entry) wins++; pos = 0; trades++;
    }
    const eq = cash + pos * p;
    if (equity.length) returns.push((eq - equity[equity.length - 1]) / equity[equity.length - 1]);
    equity.push(eq);
    peak = Math.max(peak, eq);
    maxDd = Math.max(maxDd, (peak - eq) / peak);
  }
  const finalEq = equity[equity.length - 1] || 100000;
  const mean = returns.reduce((a, b) => a + b, 0) / (returns.length || 1);
  const std = Math.sqrt(returns.reduce((a, b) => a + (b - mean) ** 2, 0) / (returns.length || 1)) || 1e-6;
  const sharpe = (mean / std) * Math.sqrt(252);
  return {
    strategy: { fast, slow, slippageBps, feeBps, regime },
    metrics: {
      finalEquity: Number(finalEq.toFixed(2)),
      returnPct: Number((((finalEq - 100000) / 100000) * 100).toFixed(2)),
      sharpe: Number(sharpe.toFixed(2)),
      maxDrawdownPct: Number((maxDd * 100).toFixed(2)),
      trades,
      winRatePct: trades >= 2 ? Number(((wins / Math.floor(trades / 2)) * 100).toFixed(1)) : 0,
      feeAndSlippageDrag: Number(fees.toFixed(2))
    },
    equity: equity.map(v => Number(v.toFixed(2)))
  };
}

http.createServer((req, res) => {
  if (req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'ok', service: 'alphaguard-quant-engine' }));
  }
  if (req.url === '/api/backtest' && req.method === 'POST') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const result = runBacktest(JSON.parse(body || '{}'));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
      }
    });
    return;
  }
  const file = path.join(__dirname, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'text/plain' });
    return fs.createReadStream(file).pipe(res);
  }
  res.writeHead(404); res.end('Not Found');
}).listen(PORT, () => console.log(`AlphaGuard running at http://localhost:${PORT}`));
