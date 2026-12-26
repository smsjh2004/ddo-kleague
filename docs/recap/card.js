// The picture people keep: 1080 × 1920, the size of an Instagram story. The season is a stand
// with one seat for each match, and the matches they went to are taken.
import { verdict } from './count.js';

const DISPLAY = '"Black Han Sans"';
const BODY = '"IBM Plex Sans KR", sans-serif';
export const [WIDTH, HEIGHT] = [1080, 1920];

const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// White on a shirt colour wherever it can be read, else navy.
export const inkOn = (hex) => (1.05 / (light(hex) + 0.05) >= 3 ? '#FFFFFF' : '#081226');

function box(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

// A folding seat from the front: a back, and the cushion under it.
function seat(c, x, y, w, h, g, on, ground, ink) {
  const line = Math.max(1, w * 0.035);
  const parts = () => {
    box(c, x, y, w, h * 0.68, [w * 0.24, w * 0.24, w * 0.08, w * 0.08]);
    c.fill();
    box(c, x - w * 0.03, y + h * 0.74, w * 1.06, h * 0.26, w * 0.1);
    c.fill();
  };
  c.fillStyle = ink;
  c.strokeStyle = ink;
  if (!on) {
    c.globalAlpha = 0.17;
    parts();
    c.globalAlpha = 1;
    return;
  }
  if (g.result === '패') {
    c.lineWidth = line;
    box(c, x + line / 2, y + line / 2, w - line, h * 0.68 - line, [w * 0.24, w * 0.24, w * 0.08, w * 0.08]);
    c.stroke();
    box(c, x - w * 0.03 + line / 2, y + h * 0.74 + line / 2, w * 1.06 - line, h * 0.26 - line, w * 0.1);
    c.stroke();
  } else {
    c.globalAlpha = g.result === '승' ? 1 : 0.42;
    parts();
    c.globalAlpha = 1;
  }
  c.fillStyle = g.result === '승' ? ground : ink;
  c.font = `700 ${Math.round(h * 0.36)}px ${BODY}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(g.result, x + w / 2, y + h * 0.36);
}

export function drawStand(c, season, picked, { x, y, w, h, rows, ground, ink }) {
  const columns = Math.ceil(season.length / rows);
  const [across, down] = [w / columns, h / rows];
  const sw = Math.min(across * 0.8, down * 0.86);
  const sh = Math.min(down * 0.8, sw * 1.05);
  season.forEach((g, i) => {
    const row = Math.floor(i / columns);
    const here = Math.min(columns, season.length - row * columns);
    // A short last row stands in the middle, like any other.
    const left = x + (w - here * across) / 2;
    seat(c, left + (i % columns) * across + (across - sw) / 2, y + row * down + (down - sh) / 2, sw, sh, g, picked.has(g.id), ground, ink);
  });
}

// The letters of a web font arrive in parts, so the ones on the card are asked for by name.
export async function loadType(words) {
  const late = new Promise((done) => { setTimeout(done, 4000); });
  await Promise.race([late, Promise.all([
    document.fonts.load(`100px ${DISPLAY}`, `${words}0123456789%`),
    ...[500, 700].map((weight) => document.fonts.load(`${weight} 40px "IBM Plex Sans KR"`, `${words}0123456789%.`)),
  ])]).catch(() => {});
}

const picture = (src) => new Promise((done) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => done(null);
  img.src = src;
});

export async function drawCard({ name, colour }, season, picked, sum) {
  const lines = verdict(sum);
  const title = `${name} 2026 직관 결산`;
  const facts = [[`${sum.wins}승 ${sum.draws}무 ${sum.losses}패`, `직관 ${sum.games}번`], [`${sum.grounds}곳`, '다녀온 구장'], [`${sum.goals}골`, '눈앞에서 본 우리 골']];
  const rival = sum.without === null ? '' : `안 간 경기 승률 ${sum.without}%`;
  const [, icon] = await Promise.all([loadType([title, ...lines, ...facts.flat(), rival, '간 경기 승률 또직관'].join('')), picture('../icon.png')]);

  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const c = canvas.getContext('2d');
  const ink = inkOn(colour);
  const left = 84;
  const write = (words, x, y, font, align = 'left') => { c.font = font; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = ink; c.fillText(words, x, y); };

  c.fillStyle = colour;
  c.fillRect(0, 0, WIDTH, HEIGHT);
  write(title, left, 250, `700 42px ${BODY}`);
  let size = 232;
  const widest = () => { c.font = `${size}px ${DISPLAY}`; return Math.max(...lines.map((l) => c.measureText(l).width)); };
  while (widest() > WIDTH - left * 2) size -= 4;
  lines.forEach((l, i) => write(l, left - 6, 462 + i * size * 1.06, `${size}px ${DISPLAY}`));

  // The two rates, side by side on one scale.
  const bar = (label, value, y, strong) => {
    const full = WIDTH - left * 2;
    write(label, left, y, `${strong ? 700 : 500} 38px ${BODY}`);
    write(`${value}%`, WIDTH - left, y + 4, `${strong ? 100 : 64}px ${DISPLAY}`, 'right');
    c.globalAlpha = 0.17;
    box(c, left, y + 28, full, strong ? 26 : 16, 13);
    c.fill();
    c.globalAlpha = strong ? 1 : 0.55;
    if (value) { box(c, left, y + 28, Math.max(26, (full * value) / 100), strong ? 26 : 16, 13); c.fill(); }
    c.globalAlpha = 1;
  };
  bar('간 경기 승률', sum.rate, 852, true);
  if (sum.without !== null) bar('안 간 경기 승률', sum.without, 976, false);

  drawStand(c, season, picked, { x: left - 10, y: 1066, w: WIDTH - left * 2 + 20, h: 400, rows: 4, ground: colour, ink });

  const spots = [left, 470, 690];
  facts.forEach(([big, small], i) => {
    write(big, spots[i], 1560, `700 54px ${BODY}`);
    write(small, spots[i], 1610, `500 32px ${BODY}`);
  });

  if (icon) { c.save(); box(c, left, 1690, 72, 72, 18); c.clip(); c.drawImage(icon, left, 1690, 72, 72); c.restore(); }
  write('또직관', left + 92, 1740, `700 42px ${BODY}`);
  write('ddojik.com/recap', WIDTH - left, 1739, `500 36px ${BODY}`, 'right');
  return canvas;
}
