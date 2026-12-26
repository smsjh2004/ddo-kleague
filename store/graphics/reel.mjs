// Films 화성종합경기타운 for Instagram Reels: 1080 × 1920, 30 frames a second, without sound or
// words, to be cut elsewhere. The page's clock is stopped and moved on by hand, so no frame is
// dropped however slow it is.
//   node store/graphics/reel.mjs all builds/reels/hwaseong.mp4
//   node store/graphics/reel.mjs E builds/reels/hwaseong-E.mp4      one stand: W, E, R or S
//   EVERY=15 node store/graphics/reel.mjs all draft.mp4             every 15th frame, to look over
// Needs Chrome and ffmpeg.
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const EVERY = Number(process.env.EVERY ?? 1);
const FPS = 30;
const [film, out] = process.argv.slice(2);

const SEATS = { W: ['W9', 'W9-7-12'], E: ['E9', 'E9-5-8'], R: ['R3', 'R3-5-8'], S: ['S11', 'S11-7-8'] };
// The way in is over after this long; the clip of one stand starts there.
// The south stand is right under the camera then, which would tip over on its way there, so that
// clip starts from across the pitch.
const INSIDE = film === 'S' ? 8.8 : 6;
// What happens, in seconds of the film. Every view stays for two seconds or more after the camera arrives.
const visit = (at, address) => ({ at, address, do: `stadium.visit('${address}')` });
const SCENES = film === 'all'
  ? [visit(7.9, SEATS.W[0]), visit(13.2, SEATS.W[1]), { at: 20.8, do: 'stadium.change({ hour: 14 }, 1.6)' }]
  : [...(film === 'S' ? [visit(6, 'S')] : []), visit(INSIDE + 0.5, SEATS[film][0]), visit(INSIDE + 5.8, SEATS[film][1])];
const [START, END] = film === 'all' ? [0, 25.6] : [INSIDE, INSIDE + 12];
// The way in is long, so it is played faster.
const speed = (t) => (t < 5.6 ? 1.4 : 1);
// In the seat, the head turns slowly.
const seated = SCENES.find((s) => s.address?.includes('-')).at + 3.7;
const turn = (t) => (t > seated ? Math.sin((t - seated) * 0.7) * 0.0036 : 0);

const docs = fileURLToPath(new URL('../../docs/', import.meta.url));
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png' };
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  try {
    const file = join(docs, path.endsWith('/') ? `${path}index.html` : path);
    res.writeHead(200, { 'content-type': TYPES[file.split('.').at(-1)] ?? 'application/octet-stream' }).end(readFileSync(file));
  } catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((done) => { server.on('listening', done); });

const profile = mkdtempSync(join(tmpdir(), 'reel-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--enable-gpu', '--use-angle=d3d11', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const debug = await new Promise((done) => { chrome.stderr.on('data', (d) => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) done(m[1]); }); });
const tabs = await (await fetch(`http://127.0.0.1:${debug}/json`)).json();
const socket = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((done) => { socket.onopen = done; });
const waiting = new Map();
socket.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m.result); waiting.delete(m.id); };
let id = 0;
const send = (method, params = {}) => new Promise((done) => { waiting.set(++id, done); socket.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
};

await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  let now = 0, next = [];
  performance.now = () => now;
  window.requestAnimationFrame = (f) => next.push(f);
  window.tick = (ms) => { now += ms; const list = next; next = []; for (const f of list) f(now); };
})()` });
await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/stadium/?debug` });
await new Promise((done) => { setTimeout(done, 1500); });
await run(`document.head.insertAdjacentHTML('beforeend', '<style>header, #card, #poster, #fail { display: none !important; }</style>')`);
// The clock stands still until the building and the land are ready.
for (let i = 0; i < 90; i++) { await run('tick(0)'); await new Promise((done) => { setTimeout(done, 100); }); }
if (!(await run(`document.body.classList.contains('drawn')`))) throw new Error('The stadium did not open.');

const movie = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS / EVERY), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const scenes = [...SCENES];
for (let i = 0; i < END * FPS; i++) {
  const t = i / FPS;
  while (scenes.length && t >= scenes[0].at) {
    const scene = scenes.shift();
    await run(`void (${scene.do})`);
    // An address without a seat goes back to the whole ground without a word.
    if (scene.address?.includes('-') && !(await run(`document.getElementById('seat').textContent`)).includes('줄')) throw new Error(`No such seat: ${scene.address}`);
  }
  // Two steps a frame: with long ones the page takes the machine for a slow one and draws less.
  const step = `tick(${(500 / FPS) * speed(t)});`;
  // The event keeps the page drawing; untouched, it rests after a second and a half.
  await run(`window.dispatchEvent(new Event('visibilitychange')); stadium.cam.yaw += ${turn(t)}; ${step} ${step}`);
  if (t < START || i % EVERY) continue;
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
  if (!movie.stdin.write(Buffer.from(data, 'base64'))) await new Promise((done) => { movie.stdin.once('drain', done); });
}
movie.stdin.end();
await new Promise((done) => { movie.on('exit', done); });
send('Browser.close');
await new Promise((done) => { chrome.on('exit', done); });
server.close();
try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome lets go of it a little later */ }
