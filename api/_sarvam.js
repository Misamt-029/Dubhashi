// Shared helpers for the small API proxy.
// The Sarvam key stays on the server. The browser never sees it.
// Files starting with "_" are not turned into routes by Vercel.

const BASE = 'https://api.sarvam.ai';

export function key() {
  return process.env.SARVAM_API_KEY || '';
}

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

// One call to Sarvam with a time limit. Retries once on a rate limit,
// a server error or a dropped connection, so a busy network doesn't break a visit.
export async function sarvam(path, init, tries = 2) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(BASE + path, {
        ...init,
        headers: { 'api-subscription-key': key(), ...(init.headers || {}) },
        signal: AbortSignal.timeout(15000),
      });
      const text = await r.text();
      let data;
      try { data = JSON.parse(text); } catch { data = { raw: text }; }
      if (r.ok) return data;
      const msg = data?.error?.message || data?.message || data?.detail || text;
      last = new Error(`Sarvam ${path} failed (${r.status}): ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
      last.status = r.status;
      if (r.status !== 429 && r.status < 500) throw last; // a bad request won't get better
    } catch (e) {
      last = e;
      if (e.status && e.status !== 429 && e.status < 500) throw e;
    }
    await new Promise((res) => setTimeout(res, 600 * (i + 1)));
  }
  throw last;
}

// Wraps a handler: checks the key, parses JSON, reports errors as JSON.
export function handler(fn) {
  return async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
    if (!key()) return send(res, 501, { error: 'SARVAM_API_KEY is not set. The app still runs in demo mode.' });
    try {
      const body = await readJson(req);
      send(res, 200, await fn(body));
    } catch (e) {
      send(res, e.status && e.status < 500 ? 400 : 500, { error: e.message });
    }
  };
}
