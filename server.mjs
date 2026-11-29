// Production server for Docker: serves the built app from ./dist and the
// small Sarvam proxy under /api. Starts with no keys at all. Without
// SARVAM_API_KEY the app runs in demo mode and live voice says "key not set".
//
//   node server.mjs        (after npm run build)

import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT) || 3000;
const DIST = fileURLToPath(new URL('./dist/', import.meta.url));
const KEY = process.env.SARVAM_API_KEY || '';
const SARVAM = 'https://api.sarvam.ai';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
};

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function sarvam(path, init) {
  const r = await fetch(SARVAM + path, { ...init, headers: { 'api-subscription-key': KEY, ...(init.headers || {}) } });
  const text = await r.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!r.ok) throw Object.assign(new Error(`Sarvam ${path} failed (${r.status})`), { status: r.status });
  return data;
}

// The same three calls the Vercel functions in /api make.
const API = {
  async stt({ audio, mime = 'audio/webm' }) {
    if (!audio) throw Object.assign(new Error('No audio'), { status: 400 });
    const ext = mime.includes('ogg') ? 'ogg' : mime.includes('mp4') ? 'm4a' : mime.includes('wav') ? 'wav' : 'webm';
    const form = new FormData();
    form.append('file', new Blob([Buffer.from(audio, 'base64')], { type: mime.split(';')[0] }), `speech.${ext}`);
    form.append('model', 'saaras:v4');
    form.append('language_code', 'unknown');
    const d = await sarvam('/speech-to-text', { method: 'POST', body: form });
    return { transcript: (d.transcript || '').trim(), language_code: d.language_code || null, language_probability: d.language_probability ?? null };
  },
  async translate({ text, source, target }) {
    if (!text) return { text: '' };
    if (source === target) return { text };
    const model = source === 'as-IN' || target === 'as-IN' ? 'sarvam-translate:v1' : 'mayura:v1';
    const d = await sarvam('/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: text.slice(0, 1000), source_language_code: source, target_language_code: target, model, numerals_format: 'international' }),
    });
    return { text: d.translated_text || '' };
  },
  async tts({ text, lang, speaker = 'shubh', pace = 0.9 }) {
    if (!text) return { audio: null };
    const d = await sarvam('/text-to-speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 2500), language_code: lang, model: 'bulbul:v3', speaker, pace }),
    });
    return { audio: d.audios?.[0] || null };
  },
};

async function handleApi(req, res, name) {
  if (name === 'health') return json(res, 200, { live: Boolean(KEY) });
  if (!API[name]) return json(res, 404, { error: `No API route: ${name}` });
  if (req.method !== 'POST') return json(res, 405, { error: 'Use POST' });
  if (!KEY) return json(res, 501, { error: 'Key not set: add SARVAM_API_KEY to turn on live voice. Demo mode still works.' });
  try {
    json(res, 200, await API[name](await readBody(req)));
  } catch (e) {
    json(res, e.status && e.status < 500 ? 400 : 500, { error: e.message });
  }
}

async function serveFile(res, urlPath) {
  const safe = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  let file = join(DIST, safe);
  if (!file.startsWith(DIST)) file = join(DIST, 'index.html');
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
  } catch {
    // Unknown paths fall back to the app, which handles its own screens.
    file = extname(safe) ? '' : join(DIST, 'index.html');
  }
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }
  try {
    const body = await readFile(file);
    const cache = file.includes(`${DIST}assets`) ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': cache });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const m = url.pathname.match(/^\/api\/([a-z]+)\/?$/);
    if (m) return handleApi(req, res, m[1]);
    return serveFile(res, url.pathname);
  })
  .listen(PORT, () => {
    console.log(`Dubhashi is running on http://localhost:${PORT}`);
    console.log(KEY ? 'Live voice: on' : 'Live voice: key not set (demo mode works)');
  });
