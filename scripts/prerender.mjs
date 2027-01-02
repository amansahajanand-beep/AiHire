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

// Keep a clean copy of the SPA shell (an empty #root, no page content) BEFORE the home page is rendered over dist/index.html.
// Routes that have no HTML of their own (e.g. /pricing/starter, /thank-you, /reset-password, unknown URLs) must fall back to THIS
// file, not to index.html: index.html now holds the whole home page, so every such visit would download the home hero image
// before React replaced it. Point the server's SPA fallback at /app-shell.html (see vercel.json and deploy/).
const shellPath = path.join(dist, 'app-shell.html');
// scripts/route-heads.mjs has normally written it already, during `vite build`.
if (!fs.existsSync(shellPath) && fs.existsSync(indexPath) && fs.readFileSync(indexPath, 'utf8').includes('<div id="root"></div>')) {
  fs.copyFileSync(indexPath, shellPath);
}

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
// Every public page gets its own HTML (its own <title>, description and canonical in the file itself), so a direct visit or
// refresh shows the right tab title before any JavaScript runs.
const ROUTES = ['/privacy-policy', '/terms-and-conditions', '/pricing', '/features/ai-resume-screening-software', '/solutions/ai-high-volume-hiring-software', '/blog', '/about-us', '/contact-us', '/login', '/register', '/forgot-password', '/404', '/'];

async function render(route) {
  const profile = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TEMP || process.env.TMPDIR || '/tmp'), 'prerender-'));
  // Async spawn: this process must stay free to answer Chrome's requests to the local server above.
  const run = await new Promise((resolve) => {
    const child = spawn(
      browser,
      [
        '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--window-size=1440,900',
        `--user-data-dir=${profile}`, '--virtual-time-budget=6000', '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 HireScopPrerender', '--dump-dom', `http://127.0.0.1:${port}${route}`,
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
  // The rendered page replaces the JS-off fallback in <body>; the <head> <noscript> (font stylesheet) stays.
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, (block) => (block.includes('<h1') ? '' : block));
  // The page turns the font <link rel="preload"> into a stylesheet once it loads; saved like that it would block the
  // first paint again, so put the preload form back (the inline onload swaps it, as in index.html).
  html = html
    .split(/(<noscript>[\s\S]*?<\/noscript>)/) // leave the <noscript> fallback untouched
    .map((part) => (part.startsWith('<noscript>') ? part : part.replace(/<link[^>]*href="(https:\/\/fonts\.googleapis\.com\/css2[^"]*)"[^>]*>/g, (m, href) =>
      m.includes('rel="stylesheet"') && !m.includes('media=')
        ? `<link rel="preload" as="style" href="${href}" onload="this.onload=null;this.rel='stylesheet'">`
        : m)))
    .join('');
  // Safety net: never save tag-manager / analytics scripts that were injected while rendering (they would load at once).
  html = html.replace(/<script[^>]*src="https?:\/\/[^"]*(googletagmanager\.com|clarity\.ms)[^"]*"[^>]*><\/script>/g, '');
  html = html.replace(/<video[\s\S]*?<\/video>/g, ''); // the hero video is added by the page after load; never bake it into the HTML (it would be downloaded immediately)
  // The page was rendered from this temporary server, so any URL the browser resolved while rendering (for example the module
  // preloads that lazy routes add) carries its address. Saved like that, every visitor's browser would request files from its own
  // 127.0.0.1:<port> and fail with ERR_CONNECTION_REFUSED. Make them root-relative, then refuse to save the page if one remains.
  html = html.split(`http://127.0.0.1:${port}`).join('');
  if (html.includes(`127.0.0.1:${port}`)) throw new Error(`[prerender] ${route}: the temporary server address is still in the saved HTML`);
  // Start each JSON-LD block on its own lines (comment, then script), so it is easy to find in View Source (Ctrl+U).
  html = html.replace(/\s*(<!-- Structured data \([^)]*\) -->)\s*(?=<script type="application\/ld\+json")/g, '\n$1\n');
  if (!/^<!doctype/i.test(html)) html = `<!doctype html>\n${html}`;
  // "/" -> dist/index.html, "/privacy-policy" -> dist/privacy-policy/index.html (served before the SPA rewrite)
  const file = route === '/' ? indexPath : path.join(dist, route, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  console.log(`[prerender] ${route} -> ${path.relative(dist, file)} (${Math.round(html.length / 1024)} KB)`);
}

for (const route of ROUTES) await render(route);
server.close();
