/*
 * Pre-render the home page into dist/index.html so every piece of content is in the HTML itself
 * (crawlers and link-preview bots that do not run JavaScript still see the full page).
 *
 * Runs after `vite build` (see the "build" script). It serves dist/ locally, opens it in headless Chrome/Edge,
 * and saves the rendered DOM. If no browser is found it just skips - the normal client-rendered build still works.
 * Set CHROME_PATH to use a specific browser (useful in CI).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const indexPath = path.join(dist, 'index.html');

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const browser = CANDIDATES.find((p) => fs.existsSync(p));
if (!browser) {
  console.warn('[prerender] No Chrome/Edge found - skipping (set CHROME_PATH to enable). The build is still valid.');
  process.exit(0);
}
if (!fs.existsSync(indexPath)) {
  console.warn('[prerender] dist/index.html not found - run `vite build` first.');
  process.exit(0);
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.txt': 'text/plain', '.xml': 'application/xml',
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = path.join(dist, url);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = indexPath; // SPA fallback
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();

// The home page is rendered LAST because it overwrites dist/index.html, the shell every other route starts from.
const ROUTES = ['/privacy-policy', '/terms-and-conditions', '/pricing', '/'];

async function render(route) {
  const profile = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TEMP || process.env.TMPDIR || '/tmp'), 'prerender-'));
  // Async spawn: this process must stay free to answer Chrome's requests to the local server above.
  const run = await new Promise((resolve) => {
    const child = spawn(
      browser,
      [
        '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--window-size=1440,900',
        `--user-data-dir=${profile}`, '--virtual-time-budget=6000', '--dump-dom', `http://127.0.0.1:${port}${route}`,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill(), 90_000);
    child.on('close', (status) => { clearTimeout(timer); resolve({ status, stdout, stderr }); });
    child.on('error', (error) => { clearTimeout(timer); resolve({ status: -1, stdout, stderr, error }); });
  });
  fs.rmSync(profile, { recursive: true, force: true });

  let html = run.stdout || '';
  if (run.status !== 0 || !html.includes('<h1')) {
    console.warn(`[prerender] ${route}: rendering failed or produced no content (exit ${run.status}) - keeping the normal build.`);
    if (run.stderr) console.warn(run.stderr.split(/\r?\n/).slice(0, 5).join(' | '));
    if (run.error) console.warn(String(run.error));
    return;
  }
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, ''); // the rendered page replaces the JS-off fallback
  if (!/^<!doctype/i.test(html)) html = `<!doctype html>\n${html}`;
  // "/" -> dist/index.html, "/privacy-policy" -> dist/privacy-policy/index.html (served before the SPA rewrite)
  const file = route === '/' ? indexPath : path.join(dist, route, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  console.log(`[prerender] ${route} -> ${path.relative(dist, file)} (${Math.round(html.length / 1024)} KB)`);
}

for (const route of ROUTES) await render(route);
server.close();
