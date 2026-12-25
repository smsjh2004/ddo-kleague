// The app logo, a ticket with a check mark, and every icon file made from it.
// Draws the SVG on a canvas in headless Chrome. Store graphics use FULL too.
//
//   node scripts/export-icons.mjs
import { Buffer } from 'node:buffer';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const NAVY = '#080E20';
export const WHITE = '#F2F3F7';
export const RED = '#E13120';

// The notches and the check mark are real holes, so it works on any background.
export const TICKET = `<mask id="holes"><rect width="1024" height="1024" fill="#fff"/>
<circle cx="206" cy="573" r="61"/><circle cx="818" cy="451" r="61"/>
<path d="M429 502L488.5 542.5L583 406L623 433L501.5 610.5L401 542Z"/></mask>
<path mask="url(#holes)" fill="${WHITE}" d="M171 396L782 272L853 628L242 751Z"/>
<circle cx="733.5" cy="345.5" r="25.5" fill="${RED}"/>`;

const svg = ({ bg = NAVY, scale = 1, round = false } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
${bg ? (round ? `<circle cx="512" cy="512" r="512" fill="${bg}"/>` : `<rect width="1024" height="1024" fill="${bg}"/>`) : ''}
<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${TICKET}</g></svg>`;

export const FULL = svg();
// Android shows only the middle two thirds of the adaptive icon.
const FOREGROUND = svg({ bg: null, scale: 0.76 });
// The Android 12 splash icon has to fit in a circle two thirds as wide.
const SPLASH = svg({ bg: null, scale: 0.85 });
const ROUND = svg({ round: true });

// The picture messengers show above a friend link. They crop a square icon.
const SHARE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
<rect width="1200" height="630" fill="${NAVY}"/><g transform="translate(600 315) scale(0.86) translate(-512 -512)">${TICKET}</g></svg>`;

const jobs = [
  ['assets/icon.png', FULL, 1024, 'png'],
  ['assets/adaptive-icon.png', FOREGROUND, 1024, 'png'],
  ['assets/favicon.png', FULL, 196, 'png'],
  ['docs/icon.png', FULL, 1024, 'png'],
  ['docs/friend-share.png', SHARE, [1200, 630], 'png'],
  ['store/graphics/icon-512.png', FULL, 512, 'png'],
];
const RES = 'android/app/src/main/res';
for (const [density, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  jobs.push(
    [`${RES}/mipmap-${density}/ic_launcher.webp`, FULL, 48 * k, 'webp'],
    [`${RES}/mipmap-${density}/ic_launcher_round.webp`, ROUND, 48 * k, 'webp'],
    [`${RES}/mipmap-${density}/ic_launcher_foreground.webp`, FOREGROUND, 108 * k, 'webp'],
    [`${RES}/drawable-${density}/splashscreen_logo.png`, SPLASH, 288 * k, 'png'],
  );
}

function exportIcons() {
  const tmp = mkdtempSync(join(tmpdir(), 'ddo-icons-'));
  const page = join(tmp, 'render.html');
  writeFileSync(page, `<!DOCTYPE html><pre id="out"></pre><script>
(async () => {
  const lines = [];
  for (const [path, code, size, type] of ${JSON.stringify(jobs)}) {
    const img = new Image();
    img.src = 'data:image/svg+xml;base64,' + btoa(code);
    await img.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = Array.isArray(size) ? size : [size, size];
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    lines.push(path + ' ' + canvas.toDataURL('image/' + type, 1));
  }
  document.getElementById('out').textContent = lines.join('\\n');
})();
</script>`);
  const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', `--user-data-dir=${join(tmp, 'profile')}`,
    '--virtual-time-budget=10000', '--dump-dom', `file:///${page.replace(/\\/g, '/')}`], { maxBuffer: 1 << 28 }).toString();
  const found = [...dom.matchAll(/([A-Za-z][\w./-]+) data:image\/(png|webp);base64,([A-Za-z0-9+/=]+)/g)];
  if (found.length !== jobs.length) throw new Error(`Rendered ${found.length} of ${jobs.length} icons.`);
  for (const [, path, type, data] of found) {
    if (!path.endsWith(type)) throw new Error(`${path}: Chrome returned ${type}.`);
    writeFileSync(join(ROOT, path), Buffer.from(data, 'base64'));
  }
  console.log(`${found.length} icons written.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) exportIcons();
