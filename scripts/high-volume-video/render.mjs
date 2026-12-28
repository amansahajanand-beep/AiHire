// Renders demo.html -> public/high-volume-hiring.mp4 (+ poster). Same method as scripts/screening-video/render-fast.mjs.
//   node scripts/high-volume-video/render.mjs
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const HTML = pathToFileURL(join(HERE, 'demo.html')).href;
const OUT = join(ROOT, 'public');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? Number(a.split('=')[1]) : d; };
const FPS = 24, DURATION = 36.4, POSTER_AT = 24.6;
const W = 1280, H = 720;
const N = arg('frames', Math.round(DURATION * FPS));
const WORKERS = arg('workers', 4), CRF = arg('crf', 32);
const POSTER_FRAME = Math.round(POSTER_AT * FPS);
const CHROME = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(existsSync);
const FFMPEG = execFileSync('python', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();
if (!CHROME) throw new Error('Chrome or Edge not found');

const t0 = performance.now();
const lap = (m) => console.log(`[${((performance.now() - t0) / 1000).toFixed(1)}s] ${m}`);
const procs = [];
function launch(k) {
  const profile = mkdtempSync(join(tmpdir(), 'hvf_'));
  const port = (globalThis.__pb ??= 9300 + Math.floor(Math.random() * 500)) + k * 7;
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${W},${H}`, '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
  const o = { chrome, profile, port }; procs.push(o); return o;
}
const cleanup = () => { for (const o of procs) { try { o.chrome.kill(); } catch {} setTimeout(() => { try { rmSync(o.profile, { recursive: true, force: true }); } catch {} }, 500); } };
process.on('exit', cleanup);

async function waitJson(url) { for (let i = 0; i < 100; i++) { try { return await (await fetch(url)).json(); } catch { await new Promise((r) => setTimeout(r, 100)); } } throw new Error('Chrome did not start'); }

class Tab {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && this.pending.has(d.id)) { const { res, rej } = this.pending.get(d.id); this.pending.delete(d.id); d.error ? rej(new Error(d.error.message)) : res(d.result); } }; }
  send(method, params = {}) { return new Promise((res, rej) => { const id = ++this.id; this.pending.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params })); }); }
}
async function openTab(_, k) {
  const { port } = launch(k); await waitJson(`http://127.0.0.1:${port}/json/version`);
  const info = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(HTML + '?t=0')}`, { method: 'PUT' })).json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const tab = new Tab(ws);
  await tab.send('Page.enable'); await tab.send('Runtime.enable');
  await tab.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  // wait for the font and the logo image before the first frame
  for (let i = 0; i < 100; i++) {
    const r = await tab.send('Runtime.evaluate', { expression: `document.fonts.ready.then(() => [...document.images].every(i => i.complete) && typeof render === 'function')`, awaitPromise: true, returnByValue: true });
    if (r.result.value) break; await new Promise((r2) => setTimeout(r2, 100));
  }
  return tab;
}
const frame = async (tab, i, fmt = 'jpeg') => {
  await tab.send('Runtime.evaluate', { expression: `render(${(i / FPS).toFixed(4)})` });
  const r = await tab.send('Page.captureScreenshot', fmt === 'png' ? { format: 'png' } : { format: 'jpeg', quality: 95 });
  return Buffer.from(r.data, 'base64');
};

const tabs = await Promise.all(Array.from({ length: WORKERS }, openTab));
lap(`${WORKERS} tabs ready`);

const cssArg = process.argv.find((x) => x.startsWith('--css='));
if (cssArg) for (const tb of tabs) await tb.send('Runtime.evaluate', { expression: `(()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(cssArg.slice(6))};document.head.appendChild(s)})()` });
const atArg = process.argv.find((x) => x.startsWith('--at='));
if (atArg) {
  const dir = process.argv.find((x) => x.startsWith('--dir=')).slice(6);
  for (const tt of atArg.slice(5).split(',')) {
    const q0 = performance.now();
    const ev = await tabs[0].send('Runtime.evaluate', { expression: `(()=>{const a=performance.now();render(${tt});const b=performance.now();return [b-a]})()`, returnByValue: true });
    const q1 = performance.now();
    const r = await tabs[0].send('Page.captureScreenshot', process.argv.includes('--jpeg') ? { format: 'jpeg', quality: 92 } : { format: 'png' });
    console.log(`t=${tt} render()=${ev.result.value[0].toFixed(0)}ms evalRT=${(q1 - q0).toFixed(0)}ms screenshot=${(performance.now() - q1).toFixed(0)}ms`);
    writeFileSync(join(dir, `t${String(tt).replace('.', '_')}.png`), Buffer.from(r.data, 'base64'));
  }
  lap('test frames written'); for (const t of tabs) t.ws.close(); cleanup(); process.exit(0);
}
const frames = new Array(N);
let next = 0;
await Promise.all(tabs.map(async (tab) => { for (;;) { const i = next++; if (i >= N) return; frames[i] = await frame(tab, i); if (i % 100 === 0) lap(`frame ${i}`); } }));
lap(`${N} frames captured`);
// the poster is simply the (high quality JPEG) frame at POSTER_AT, taken from the frames already captured
writeFileSync(join(OUT, 'high-volume-hiring-poster.jpg'), frames[Math.min(POSTER_FRAME, N - 1)]);
for (const t of tabs) t.ws.close();
cleanup();

const mp4 = join(OUT, 'high-volume-hiring.mp4');
const fdir = mkdtempSync(join(tmpdir(), 'hvf_frames_'));
frames.forEach((f, i) => writeFileSync(join(fdir, `f${String(i).padStart(4, '0')}.jpg`), f));
lap('frames written to disk');
await new Promise((res, rej) => {
  const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(fdir, 'f%04d.jpg'),
    '-vf', `scale=${W}:${H}:flags=bicubic:in_range=pc:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(CRF), '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', String(FPS), '-movflags', '+faststart', '-an', mp4], { stdio: 'inherit' });
  ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c))));
});
rmSync(fdir, { recursive: true, force: true });
// small WebP copies of the poster for the page (the first thing visitors download)
execFileSync('python', ['-c', `from PIL import Image
im=Image.open(r'${join(OUT, 'high-volume-hiring-poster.jpg')}').convert('RGB')
for w in (640,960,1280): im.resize((w,w*9//16),Image.LANCZOS).save(r'${join(OUT, 'high-volume-hiring-poster')}-%d.webp'%w,quality=76,method=6)`]);
lap(`encoded ${(statSync(mp4).size / 1048576).toFixed(2)} MB`);
console.log(`DONE total ${((performance.now() - t0) / 1000).toFixed(1)}s, ${N} frames, ${(N / FPS).toFixed(1)}s of video`);
