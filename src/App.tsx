import React, { useMemo, useState } from 'react';
import { BacktestParams, Bar, parseCsvBars, runBacktest } from './core/engine';

async function sha256Hex(str: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export default function App() {
  const [params, setParams] = useState<BacktestParams>({
    fastSma: 9,
    slowSma: 26,
    slippageBps: 8,
    makerFeeBps: 2,
    takerFeeBps: 6,
    latencyMs: 140,
    partialFillPct: 85,
    regime: 'btcusdt',
    seed: 2027
  });
  const [customBars, setCustomBars] = useState<Bar[] | undefined>();
  const [customLabel, setCustomLabel] = useState<string>('');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [manifestOut, setManifestOut] = useState<string>('');

  const result = useMemo(() => runBacktest(params, customBars), [params, customBars]);
  const { idealEquity, realEquity, drawdownPct, metrics } = result;

  const allEq = [...idealEquity, ...realEquity];
  const minEq = Math.min(...allEq) * 0.99;
  const maxEq = Math.max(...allEq) * 1.01;
  const W = 820, H = 250, DH = 110;
  const xAt = (i: number) => 16 + (i / Math.max(1, realEquity.length - 1)) * (W - 32);
  const yEq = (v: number) => H - 16 - ((v - minEq) / Math.max(1, maxEq - minEq)) * (H - 32);
  const minDd = Math.min(-5, ...drawdownPct) * 1.1;
  const yDd = (v: number) => 10 + (v / minDd) * (DH - 22);

  const idealPts = idealEquity.map((v, i) => `${xAt(i)},${yEq(v)}`).join(' ');
  const realPts = realEquity.map((v, i) => `${xAt(i)},${yEq(v)}`).join(' ');
  const ddPts = drawdownPct.map((v, i) => `${xAt(i)},${yDd(v)}`).join(' ');

  const strategyDied = metrics.idealReturnPct > 0 && metrics.realReturnPct <= 0;
  const hi = hoverIdx ?? realEquity.length - 1;

  async function onExportManifest() {
    const canonical = JSON.stringify({ engine: 'bytex-alphaguard-v2', params, metrics });
    const hash = await sha256Hex(canonical);
    const md = [
      `## AlphaGuard Quant Audit Certificate`,
      `- **SHA-256 Digest:** \`${hash}\``,
      `- **Regime:** ${customLabel || params.regime}`,
      `- **Ideal vs Live Return:** ${metrics.idealReturnPct}% vs ${metrics.realReturnPct}% (Friction Drag: $${metrics.frictionDragUsd.toLocaleString()})`,
      `- **Risk:** Sharpe ${metrics.sharpe} · Sortino ${metrics.sortino} · Max DD ${metrics.maxDrawdownPct}%`,
      `- **Kupiec POF (99% VaR):** ${metrics.kupiecPass ? 'PASS' : 'FAIL'} (p=${metrics.kupiecPValue}, exceptions=${metrics.exceptions})`
    ].join('\n');
    setManifestOut(JSON.stringify({ sha256: hash, manifest: JSON.parse(canonical), prSummary: md }, null, 2));
  }

  function handleCsvFile(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsvBars(String(reader.result || ''));
      if (parsed.length > 35) {
        setCustomBars(parsed);
        setCustomLabel(file.name);
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <div className="eyebrow">Swiss-Mechanical Risk Desk · Bytex Open-Source Trading Engine</div>
          <h1 className="display-title">AlphaGuard Quant Engine</h1>
          <p className="subtitle">Deterministic backtesting, live execution-reality friction simulation, and Kupiec POF Value-at-Risk audit workbench.</p>
        </div>
        <div className="actions">
          <a className="btn" href="./presentation.html">Pitch Deck</a>
          <button className="primary" onClick={onExportManifest}>Export Bytex PR Manifest</button>
        </div>
      </header>

      <div className="layout">
        <aside>
          <div className="panel">
            <div className="panel-head"><span className="panel-title">Execution Reality Controls</span></div>
            <label className="field">Market Regime</label>
            <select value={params.regime} onChange={e => { setCustomBars(undefined); setCustomLabel(''); setParams(p => ({ ...p, regime: e.target.value as BacktestParams['regime'] })); }}>
              <option value="btcusdt">BTC/USDT Sample Series</option>
              <option value="equity">Equity Index Sample</option>
              <option value="bull">Synthetic Bull Trend</option>
              <option value="chop">Synthetic High-Vol Chop</option>
              <option value="crash">Synthetic Crash Stress</option>
            </select>

            <label className="field">Fast SMA <span className="val">{params.fastSma}</span></label>
            <input type="range" min={3} max={28} value={params.fastSma} onChange={e => setParams(p => ({ ...p, fastSma: +e.target.value }))} />

            <label className="field">Slow SMA <span className="val">{params.slowSma}</span></label>
            <input type="range" min={14} max={75} value={params.slowSma} onChange={e => setParams(p => ({ ...p, slowSma: +e.target.value }))} />

            <label className="field">Slippage (bps) <span className="val">{params.slippageBps} bps</span></label>
            <input type="range" min={0} max={50} value={params.slippageBps} onChange={e => setParams(p => ({ ...p, slippageBps: +e.target.value }))} />

            <label className="field">Taker Fee (bps) <span className="val">{params.takerFeeBps} bps</span></label>
            <input type="range" min={0} max={30} value={params.takerFeeBps} onChange={e => setParams(p => ({ ...p, takerFeeBps: +e.target.value }))} />

            <label className="field">Network Latency (ms) <span className="val">{params.latencyMs} ms</span></label>
            <input type="range" min={0} max={600} step={20} value={params.latencyMs} onChange={e => setParams(p => ({ ...p, latencyMs: +e.target.value }))} />

            <label className="field">Partial Fill Ratio <span className="val">{params.partialFillPct}%</span></label>
            <input type="range" min={40} max={100} step={5} value={params.partialFillPct} onChange={e => setParams(p => ({ ...p, partialFillPct: +e.target.value }))} />

            <label className="field">Custom OHLCV CSV (optional)</label>
            <input type="file" accept=".csv,text/csv" onChange={e => handleCsvFile(e.target.files?.[0])} />
            {customLabel && <div className="mono" style={{ fontSize: 11, color: 'var(--accent)', marginTop: 6 }}>Loaded: {customLabel}</div>}
          </div>
        </aside>

        <main>
          <div className="kpi-strip">
            <div className="kpi"><div className="kpi-k">Ideal Return</div><div className="kpi-v">{metrics.idealReturnPct > 0 ? '+' : ''}{metrics.idealReturnPct}%</div></div>
            <div className="kpi"><div className="kpi-k">Live Reality</div><div className="kpi-v" style={{ color: metrics.realReturnPct >= 0 ? 'var(--accent)' : 'var(--crimson)' }}>{metrics.realReturnPct > 0 ? '+' : ''}{metrics.realReturnPct}%</div></div>
            <div className="kpi"><div className="kpi-k">Friction Drag</div><div className="kpi-v" style={{ color: 'var(--warn)' }}>${metrics.frictionDragUsd.toLocaleString()}</div></div>
            <div className="kpi"><div className="kpi-k">Sharpe / Sortino</div><div className="kpi-v">{metrics.sharpe} / {metrics.sortino}</div></div>
            <div className="kpi"><div className="kpi-k">99% Daily VaR</div><div className="kpi-v">{metrics.var99Pct}%</div></div>
            <div className="kpi"><div className="kpi-k">Kupiec POF</div><div className="kpi-v"><span className={`tag ${metrics.kupiecPass ? 'pass' : 'fail'}`}>{metrics.kupiecPass ? 'PASS' : 'FAIL'} · p={metrics.kupiecPValue}</span></div></div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <span className="panel-title">Strategy-Death Replay — Ideal vs Live Execution Reality</span>
              {strategyDied
                ? <span className="tag fail">Backtest Illusion Exposed</span>
                : <span className="tag pass">Bar {result.bars[hi]?.ts} · Live ${realEquity[hi]?.toLocaleString()}</span>}
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 250, display: 'block', background: 'var(--bg)', border: '1px solid var(--border)' }}
              onMouseMove={e => {
                const r = e.currentTarget.getBoundingClientRect();
                const pct = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
                setHoverIdx(Math.round(pct * (realEquity.length - 1)));
              }}
              onMouseLeave={() => setHoverIdx(null)}>
              <line x1={16} x2={W - 16} y1={yEq(100000)} y2={yEq(100000)} stroke="#232832" strokeDasharray="4 4" />
              <polyline fill="none" stroke="#8b929e" strokeWidth="1.5" strokeDasharray="4 4" points={idealPts} />
              <polyline fill="none" stroke={metrics.realReturnPct >= 0 ? '#6fa388' : '#b85c5c'} strokeWidth="2" points={realPts} />
              <line x1={xAt(hi)} x2={xAt(hi)} y1={10} y2={H - 10} stroke="#c99a52" strokeWidth="1" opacity="0.7" />
            </svg>
            <div className="mono" style={{ fontSize: 11, color: 'var(--muted)', display: 'flex', gap: 20, marginTop: 10 }}>
              <span>-- Ideal Zero-Friction (${idealEquity[hi]?.toLocaleString()})</span>
              <span style={{ color: 'var(--accent)' }}>— Live Reality (${realEquity[hi]?.toLocaleString()})</span>
              <span style={{ color: 'var(--crimson)' }}>Max Drawdown: -{metrics.maxDrawdownPct}%</span>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><span className="panel-title">Underwater Drawdown Curve (%)</span><span className="mono" style={{ fontSize: 11, color: 'var(--muted)' }}>95% CVaR: {metrics.cvar95Pct}% · Win Rate: {metrics.winRatePct}%</span></div>
            <svg viewBox={`0 0 ${W} ${DH}`} style={{ width: '100%', height: 110, display: 'block', background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <line x1={16} x2={W - 16} y1={10} y2={10} stroke="#232832" />
              <polyline fill="none" stroke="#b85c5c" strokeWidth="1.6" points={ddPts} />
            </svg>
          </div>

          <div className="panel">
            <div className="panel-head"><span className="panel-title">Kupiec POF Audit Ledger</span><span className="mono" style={{ fontSize: 11, color: 'var(--muted)' }}>Trades: {metrics.trades}</span></div>
            <table className="ledger">
              <thead><tr><th>Metric</th><th>Value</th><th>Audit Criterion</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td>99% Daily VaR</td><td className="mono">{metrics.var99Pct}%</td><td>Expected exceptions ≈ 1% of bars</td><td><span className="tag pass">MEASURED</span></td></tr>
                <tr><td>95% CVaR (Expected Shortfall)</td><td className="mono">{metrics.cvar95Pct}%</td><td>Tail loss mean beyond 95% cutoff</td><td><span className="tag warn">TAIL</span></td></tr>
                <tr><td>Kupiec POF p-value</td><td className="mono">{metrics.kupiecPValue}</td><td>Pass threshold: p ≥ 0.05 ({metrics.exceptions} exceptions)</td><td><span className={`tag ${metrics.kupiecPass ? 'pass' : 'fail'}`}>{metrics.kupiecPass ? 'PASS' : 'FAIL'}</span></td></tr>
              </tbody>
            </table>
          </div>

          {manifestOut && (
            <div className="panel">
              <div className="panel-head"><span className="panel-title">Canonical Bytex PR Manifest & SHA-256 Certificate</span></div>
              <pre className="codebox">{manifestOut}</pre>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
