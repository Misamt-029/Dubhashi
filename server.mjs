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

// The /api routes are the same files Vercel runs (see ./api), so Docker,
// local dev and the live link all behave the same way.
const ROUTES = new Set(['health', 'stt', 'translate', 'tts']);
async function handleApi(req, res, name) {
  if (!ROUTES.has(name)) return json(res, 404, { error: `No API route: ${name}` });
  const mod = await import(`./api/${name}.js`);
  return mod.default(req, res);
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
