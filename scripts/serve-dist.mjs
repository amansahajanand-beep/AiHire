// Serves the finished production build (dist/) the way a real host would: gzip, long cache for hashed assets, video range requests, and
// the single-page-app fallback, plus a reverse proxy that sends /api/* to the FastAPI backend (so sign-in works on the same address).
//
//   npm run build && node scripts/serve-dist.mjs [port]        (default port 5173)
//
// The backend is expected at http://127.0.0.1:8000; override with API_TARGET=http://host:port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const PORT = Number(process.argv[2]) || 5173;
const API = new URL(process.env.API_TARGET || 'http://127.0.0.1:8000');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.xml': 'application/xml',
  '.txt': 'text/plain', '.ico': 'image/x-icon',
};
const GZIP = new Set(['.html', '.js', '.css', '.json', '.svg', '.xml', '.txt']);

function proxyApi(req, res) {
  const upstream = http.request(
    {
      hostname: API.hostname,
      port: API.port || 80,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: API.host, 'x-forwarded-host': req.headers.host || '', 'x-forwarded-proto': req.headers['x-forwarded-proto'] || 'https' },
    },
    (up) => {
      res.writeHead(up.statusCode || 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ detail: 'The API server is not reachable.' }));
  });
  req.pipe(upstream);
}

http
  .createServer((req, res) => {
    if (/^\/images\/[a-z0-9-]+(\?|$)/.test(req.url)) req.url = `/api/blog${req.url}`; // a picture of a blog post (see vite.config.js)
    if (req.url.startsWith('/api/') || req.url === '/api') return proxyApi(req, res);

    // One address per page, like the live server: /pricing/ -> /pricing (see deploy/apply-no-trailing-slash.sh).
    const [, rawPath, query] = /^([^?]*)(.*)$/s.exec(req.url);
    if (/[^/]\/+$/.test(rawPath)) return res.writeHead(301, { Location: rawPath.replace(/\/+$/, '').replace(/^[\\/]+/, '/') + query, 'Cache-Control': 'no-store' }).end();

    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    let file = path.join(ROOT, urlPath);
    if (!file.startsWith(ROOT)) return res.writeHead(403).end();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) {
      // A missing file (a script or style, e.g. asked for while dist/ is being rebuilt) must be a real 404 that is never stored.
      // Answering it with the app page made the browser keep HTML as that script for a year: the page stayed blank.
      if (urlPath.startsWith('/assets/') || path.extname(urlPath)) return res.writeHead(404, { 'Cache-Control': 'no-store' }).end();
      file = path.join(ROOT, 'app-shell.html'); // unknown address: let the app's router handle it
    }
    if (!fs.existsSync(file)) return res.writeHead(404).end();

    const ext = path.extname(file);
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
    // Files with a content hash in their name (index-AbC123xy.js) never change, so they are cached for a year; fixed names (logo.webp) are not.
    const hashed = /-[A-Za-z0-9_-]{8}\.[a-z0-9]+$/.test(urlPath);
    if (urlPath.startsWith('/fonts/') || (urlPath.startsWith('/assets/') && hashed)) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
    else if (/\.(webp|jpg|png|svg|mp4|woff2)$/.test(ext)) headers['Cache-Control'] = 'public, max-age=2592000';
    else headers['Cache-Control'] = 'no-cache';

    const size = fs.statSync(file).size;
    if (ext === '.mp4') {
      const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
      if (range) {
        const start = Number(range[1]);
        const end = range[2] ? Number(range[2]) : size - 1;
        res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
        return fs.createReadStream(file, { start, end }).pipe(res);
      }
      res.writeHead(200, { ...headers, 'Accept-Ranges': 'bytes', 'Content-Length': size });
      return fs.createReadStream(file).pipe(res);
    }

    const body = fs.readFileSync(file);
    if (GZIP.has(ext) && /gzip/.test(req.headers['accept-encoding'] || '')) {
      const zipped = zlib.gzipSync(body, { level: 6 });
      res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding', 'Content-Length': zipped.length });
      return res.end(zipped);
    }
    res.writeHead(200, { ...headers, 'Content-Length': body.length });
    res.end(body);
  })
  .listen(PORT, () => console.log(`Serving dist on http://localhost:${PORT} (API -> ${API.origin})`));
