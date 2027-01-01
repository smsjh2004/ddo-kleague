// Takes the picture each stadium page shows until its 3D is ready: the first frame, once wide
// and once for upright phones. Run after changing how a stadium looks from outside:
//   node scripts/stadium-posters.mjs
//   node scripts/stadium-posters.mjs incheon   (only this one)
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const docs = fileURLToPath(new URL('../docs/', import.meta.url));
const PAGES = { hwaseong: 'stadium/', seoul: 'stadium/seoul/', suwon: 'stadium/suwon/', jeonju: 'stadium/jeonju/', daegu: 'stadium/daegu/', incheon: 'stadium/incheon/', ulsan: 'stadium/ulsan/' };
// The sizes go with #poster in docs/stadium/style.css.
const SHAPES = { wide: [1400, 1000], tall: [700, 1350] };
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };

const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  try {
    const file = join(docs, path.endsWith('/') ? `${path}index.html` : path);
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': TYPES[file.split('.').at(-1)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((done) => { server.on('listening', done); });

const profile = mkdtempSync(join(tmpdir(), 'posters-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--enable-gpu', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const debug = await new Promise((done) => { chrome.stderr.on('data', (d) => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) done(m[1]); }); });
const tabs = await (await fetch(`http://127.0.0.1:${debug}/json`)).json();
const socket = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((done) => { socket.onopen = done; });
const waiting = new Map();
socket.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m.result); };
let id = 0;
const send = (method, params = {}) => new Promise((done) => { waiting.set(++id, done); socket.send(JSON.stringify({ id, method, params })); });

// The page stops at its first frame, with nothing over the picture.
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  document.addEventListener('DOMContentLoaded', () => {
    document.head.insertAdjacentHTML('beforeend', '<style>header, #card, #poster, #loading { display: none !important; }</style>');
    new MutationObserver(() => { if (document.body.classList.contains('drawn')) window.requestAnimationFrame = () => 0; }).observe(document.body, { attributes: true });
  });` });
const only = process.argv.slice(2);
for (const [name, page] of Object.entries(PAGES).filter(([name]) => !only.length || only.includes(name))) {
  for (const [shape, [width, height]] of Object.entries(SHAPES)) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/${page}` });
    await send('Runtime.evaluate', { awaitPromise: true, expression: `new Promise((done) => { const look = () => (document.body?.classList.contains('drawn') ? setTimeout(done, 300) : setTimeout(look, 50)); look(); })` });
    const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 80 });
    const file = join(docs, 'stadium', name, `poster-${shape}.webp`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    console.log(file, `${Math.round(data.length * 0.75 / 1024)} KB`);
  }
}
send('Browser.close');
await new Promise((done) => { chrome.on('exit', done); });
server.close();
// Windows may hold on to a file for a moment; the folder is a temporary one anyway.
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left to the system */ }
process.exit(0);
