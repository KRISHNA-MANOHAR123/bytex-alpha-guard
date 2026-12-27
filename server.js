import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT) || 4101;
const ALLOW_ORIGINS = new Set(['http://localhost:5173', 'http://localhost:4101', 'https://krishna-manohar123.github.io']);
const MAX_BYTES = 2 * 1024 * 1024;

function headers(origin) {
  const h = { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
  if (origin && ALLOW_ORIGINS.has(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BYTES) { reject(new Error('PAYLOAD_TOO_LARGE')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch { reject(new Error('INVALID_JSON')); }
    });
    req.on('error', reject);
  });
}

function clamp(n, min, max, fallback) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

http.createServer(async (req, res) => {
  const h = headers(req.headers.origin);
  if (req.method === 'OPTIONS') { res.writeHead(204, { ...h, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' }); return res.end(); }
  if (req.url === '/api/health' && req.method === 'GET') {
    res.writeHead(200, h);
    return res.end(JSON.stringify({ status: 'ok', service: 'alphaguard-quant-engine', version: '2.0.0' }));
  }
  if (req.url === '/api/manifest' && req.method === 'POST') {
    try {
      const body = await readJson(req);
      const canonical = JSON.stringify({ engine: 'bytex-alphaguard-v2', params: body.params || {}, metrics: body.metrics || {} });
      const sha256 = crypto.createHash('sha256').update(canonical).digest('hex');
      res.writeHead(200, h);
      return res.end(JSON.stringify({ sha256, canonical: JSON.parse(canonical) }));
    } catch (e) {
      res.writeHead(e.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400, h);
      return res.end(JSON.stringify({ error: e.message }));
    }
  }
  if (req.url === '/api/backtest' && req.method === 'POST') {
    try {
      const body = await readJson(req);
      const validated = {
        fastSma: Math.round(clamp(body.fastSma, 2, 40, 9)),
        slowSma: Math.round(clamp(body.slowSma, 10, 100, 26)),
        slippageBps: clamp(body.slippageBps, 0, 100, 8),
        takerFeeBps: clamp(body.takerFeeBps, 0, 80, 6),
        latencyMs: clamp(body.latencyMs, 0, 1000, 140)
      };
      res.writeHead(200, h);
      return res.end(JSON.stringify({ status: 'validated', params: validated }));
    } catch (e) {
      res.writeHead(e.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400, h);
      return res.end(JSON.stringify({ error: e.message }));
    }
  }
  res.writeHead(404, h); res.end(JSON.stringify({ error: 'Not Found' }));
}).listen(PORT, () => console.log(`AlphaGuard API listening on http://localhost:${PORT}`));
