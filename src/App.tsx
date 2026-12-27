import React, { useMemo, useState } from 'react';
import { BacktestParams, Bar, parseCsvBars, runBacktest } from './core/engine';

export default function App() {
  const [params, setParams] = useState<BacktestParams>({
    fastSma: 9, slowSma: 26, slippageBps: 8, makerFeeBps: 2, takerFeeBps: 6, latencyMs: 140, partialFillPct: 85, regime: 'synthetic_chop', seed: 2027
  });
  const [customBars, setCustomBars] = useState<Bar[] | undefined>();
  const [csvError, setCsvError] = useState('');
  const [label, setLabel] = useState('Simulation — Synthetic Chop Series');
  const [manifestHash, setManifestHash] = useState('');
  const [stellarAccount, setStellarAccount] = useState('');
  const [stellarKey, setStellarKey] = useState('alphaguard_sha256');
  const [stellarStatus, setStellarStatus] = useState('');

  async function computeAndVerifyStellar() {
    setStellarStatus('Computing canonical SHA-256 manifest digest...');
    const canonical = JSON.stringify({ engine: 'bytex-alphaguard-v2', params, metrics });
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
    const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    setManifestHash(hex);
    if (!stellarAccount.trim()) {
      setStellarStatus('Manifest hashed locally. Enter a Stellar Testnet account (G...) to verify an on-chain ManageData entry.');
      return;
    }
    try {
      const r = await fetch(`https://horizon-testnet.stellar.org/accounts/${encodeURIComponent(stellarAccount.trim())}`);
      if (!r.ok) throw new Error(`Horizon HTTP ${r.status}`);
      const acc = await r.json();
      const b64 = acc?.data?.[stellarKey.trim()];
      if (!b64) { setStellarStatus(`Account found, but no ManageData entry for key "${stellarKey.trim()}".`); return; }
      const decoded = atob(b64).trim();
      setStellarStatus(decoded === hex ? `MATCH — On-chain digest matches (${hex.slice(0, 14)}…)` : `MISMATCH — On-chain: ${decoded.slice(0, 14)}… vs Local: ${hex.slice(0, 14)}…`);
    } catch (e) {
      setStellarStatus(`Horizon lookup failed: ${e instanceof Error ? e.message : 'Network error'}`);
    }
  }

  const res = useMemo(() => runBacktest(params, customBars), [params, customBars]);
  const { idealEquity, realEquity, metrics, friction } = res;
  const all = [...idealEquity, ...realEquity];
  const minY = Math.min(...all) * 0.99, maxY = Math.max(...all) * 1.01;
  const line = (arr: number[]) => arr.map((v, i) => `${16 + (i / Math.max(1, arr.length - 1)) * 788},${224 - ((v - minY) / Math.max(1, maxY - minY)) * 204}`).join(' ');

  function onUpload(file?: File) {
    if (!file) return;
    setCsvError('');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseCsvBars(String(reader.result || ''));
        setCustomBars(parsed);
        setLabel(`Custom CSV (${file.name}, ${parsed.length} bars)`);
      } catch (e) {
        setCsvError(e instanceof Error ? e.message : 'Failed to parse CSV');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <div className="eyebrow">Swiss-Mechanical Risk Desk · {label}</div>
          <h1 className="display-title">AlphaGuard Quant Engine</h1>
          <p className="subtitle">Look-ahead free backtesting (signal bar i → fill bar i+1), friction breakdown, and rolling 100-bar out-of-sample Kupiec POF audit.</p>
        </div>
        <div className="actions">
          <button onClick={() => { setCustomBars(undefined); setParams(p => ({ ...p, regime: 'synthetic_bull', slippageBps: 18, latencyMs: 260 })); setLabel('Simulation — Synthetic Bull (High Friction Demo)'); }}>60s Guided Demo</button>
          <a className="btn" href="./3d.html">3D View</a>
          <a className="btn" href="./presentation.html">Pitch Deck</a>
        </div>
      </header>
      <div className="layout">
        <aside>
          <div className="panel">
            <div className="panel-head"><span className="panel-title">Simulation Parameters</span></div>
            <label className="field">Synthetic Regime</label>
            <select value={params.regime} onChange={e => { setCustomBars(undefined); setParams(p => ({ ...p, regime: e.target.value as BacktestParams['regime'] })); setLabel('Simulation — Synthetic Series'); }}>
              <option value="synthetic_chop">Synthetic Chop (Simulation)</option>
              <option value="synthetic_bull">Synthetic Bull (Simulation)</option>
              <option value="synthetic_crash">Synthetic Crash (Simulation)</option>
            </select>
            <label className="field">Slippage <span className="val">{params.slippageBps} bps</span></label>
            <input type="range" min={0} max={50} value={params.slippageBps} onChange={e => setParams(p => ({ ...p, slippageBps: +e.target.value }))} />
            <label className="field">Latency (1.5 bps/100ms assumption) <span className="val">{params.latencyMs} ms</span></label>
            <input type="range" min={0} max={600} step={20} value={params.latencyMs} onChange={e => setParams(p => ({ ...p, latencyMs: +e.target.value }))} />
            <label className="field">Taker Fee <span className="val">{params.takerFeeBps} bps</span></label>
            <input type="range" min={0} max={30} value={params.takerFeeBps} onChange={e => setParams(p => ({ ...p, takerFeeBps: +e.target.value }))} />
            <label className="field">Partial Fill <span className="val">{params.partialFillPct}%</span></label>
            <input type="range" min={40} max={100} step={5} value={params.partialFillPct} onChange={e => setParams(p => ({ ...p, partialFillPct: +e.target.value }))} />
            <label className="field">Upload OHLCV CSV (requires "close" header)</label>
            <input type="file" accept=".csv,text/csv" onChange={e => onUpload(e.target.files?.[0])} />
            {csvError && <div className="mono" style={{ fontSize: 11, color: 'var(--crimson)', marginTop: 6 }}>{csvError}</div>}
          </div>
        </aside>
        <main>
          <div className="kpi-strip">
            <div className="kpi"><div className="kpi-k">Ideal (No Friction)</div><div className="kpi-v">{metrics.idealReturnPct}%</div></div>
            <div className="kpi"><div className="kpi-k">Execution Reality</div><div className="kpi-v" style={{ color: metrics.realReturnPct >= 0 ? 'var(--accent)' : 'var(--crimson)' }}>{metrics.realReturnPct}%</div></div>
            <div className="kpi"><div className="kpi-k">OOS Kupiec POF</div><div className="kpi-v"><span className={`tag ${metrics.kupiecPass ? 'pass' : 'fail'}`}>{metrics.kupiecPass ? 'PASS' : 'FAIL'} (p={metrics.kupiecPValue})</span></div></div>
            <div className="kpi"><div className="kpi-k">OOS Exceptions</div><div className="kpi-v">{metrics.exceptions} / {metrics.oosObservations}</div></div>
          </div>
          <div className="panel">
            <div className="panel-head"><span className="panel-title">Ideal vs Execution Reality (Fill on Bar i+1)</span></div>
            <svg viewBox="0 0 820 240" style={{ width: '100%', height: 240, background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <polyline fill="none" stroke="#8b929e" strokeWidth="1.4" strokeDasharray="4 4" points={line(idealEquity)} />
              <polyline fill="none" stroke={metrics.realReturnPct >= 0 ? '#6fa388' : '#b85c5c'} strokeWidth="2" points={line(realEquity)} />
            </svg>
          </div>
          <div className="panel">
            <div className="panel-head"><span className="panel-title">Friction Breakdown</span></div>
            <table className="ledger">
              <tbody>
                <tr><td>Slippage Cost</td><td className="mono">${friction.slippageUsd.toLocaleString()}</td></tr>
                <tr><td>Exchange Fees</td><td className="mono">${friction.feesUsd.toLocaleString()}</td></tr>
                <tr><td>Latency Cost (assumed 1.5 bps / 100 ms)</td><td className="mono">${friction.latencyUsd.toLocaleString()}</td></tr>
                <tr><td>Direct Costs Paid (Slippage + Fees + Latency)</td><td className="mono">${friction.directExecutionCostUsd.toLocaleString()}</td></tr>
                <tr><td style={{ color: 'var(--muted)' }}>Note: Ideal − Live Equity Gap (${metrics.frictionDragUsd.toLocaleString()}) also reflects compounding & idle cash when Partial Fill &lt; 100%.</td><td className="mono">takerFeeBps both sides</td></tr>
              </tbody>
            </table>
          </div>
          <div className="panel">
            <div className="panel-head"><span className="panel-title">Verify Manifest Hash on Stellar Testnet</span></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
              <input type="text" placeholder="Stellar Testnet Public Key (G...)" value={stellarAccount} onChange={e => setStellarAccount(e.target.value)} />
              <input type="text" placeholder="ManageData Key" value={stellarKey} onChange={e => setStellarKey(e.target.value)} />
              <button className="primary" onClick={computeAndVerifyStellar}>Hash & Verify on Horizon</button>
            </div>
            {manifestHash && <div className="mono" style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8, wordBreak: 'break-all' }}>SHA-256: {manifestHash}</div>}
            {stellarStatus && <div className="mono" style={{ fontSize: 11, color: stellarStatus.startsWith('MATCH') ? 'var(--accent)' : stellarStatus.startsWith('MISMATCH') ? 'var(--crimson)' : 'var(--warn)', marginTop: 6 }}>{stellarStatus}</div>}
          </div>
        </main>
      </div>
    </div>
  );
}
