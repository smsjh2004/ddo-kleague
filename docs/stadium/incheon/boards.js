// The two screens of 인천축구전용경기장 and its banners. No emblem of the club, a sponsor or a
// real group of supporters is shown.
import * as THREE from '../three.js';
import { tubes } from '../shape.js';
import { ticket } from '../field.js';
import { print } from '../parts.js';

export const FACE = '"IBM Plex Sans KR", sans-serif';
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const INK = '#0D1118';

// Upright stripes in blue and black, as on the shirt.
export function stripes(c, w, h, n, kit) {
  for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? INK : kit; c.fillRect((i * w) / n, 0, w / n + 1, h); }
}
export const cloth = (w, h, draw) => { const map = print(w, h, (c) => { draw(c); }); return lambert('#FFFFFF', { map, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0.06 }); };
const words = (c, text, x, y, size, color = '#FFFFFF', wide) => {
  c.font = `700 ${size}px ${FACE}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = size * 0.16;
  c.strokeStyle = INK;
  c.strokeText(text, x, y, wide);
  c.fillStyle = color;
  c.fillText(text, x, y, wide);
};

// The great board under the catwalk of the south.
export const billboard = (kit) => cloth(1536, 768, (c) => {
  c.fillStyle = kit;
  c.fillRect(0, 0, 1536, 768);
  c.fillStyle = 'rgba(255,255,255,.09)';
  c.beginPath(); c.moveTo(980, 0); c.lineTo(1536, 0); c.lineTo(1536, 768); c.lineTo(620, 768); c.fill();
  c.fillStyle = INK;
  for (const x of [0, 104, 1384, 1488]) c.fillRect(x, 0, 48, 768);
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 258px ${FACE}`;
  c.fillText('또직관', 968, 318, 720);
  ticket(c, 382, 308, 205, '#FFFFFF', kit);
  c.font = `700 124px ${FACE}`;
  c.fillText('ddojik.com', 768, 594, 1100);
});
const type = (c, text, x, y, size, color, wide) => { c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${size}px ${FACE}`; c.fillText(text, x, y, wide); };
// The cloth that lies over the players' way.
export const welcome = (kit) => cloth(1024, 1100, (c) => {
  c.fillStyle = kit;
  c.fillRect(0, 0, 1024, 1100);
  // It is seen from the pitch at a flat angle, so everything on it is drawn tall.
  c.save();
  c.scale(1, 1.75);
  type(c, 'INCHEON', 512, 98, 122, '#F6C83E', 860);
  ticket(c, 512, 292, 150, '#FFFFFF', kit);
  type(c, '또직관', 512, 510, 190, '#FFFFFF', 860);
  c.restore();
});
// The blue plate with the name of the club, and the white cloth on the wall above it.
export const nameplate = (kit) => cloth(2048, 196, (c) => { c.fillStyle = kit; c.fillRect(0, 0, 2048, 196); type(c, 'INCHEON UNITED F.C.', 1024, 104, 112, '#FFFFFF', 1500); });
export const longCloth = (kit) => cloth(2048, 131, (c) => {
  c.fillStyle = '#F1F3F5';
  c.fillRect(0, 0, 2048, 131);
  const slant = (x, w, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w, 0); c.lineTo(x + w + 90, 131); c.lineTo(x + 90, 131); c.fill(); };
  slant(-120, 300, '#8FA6AC');
  slant(180, 80, INK);
  slant(1700, 90, '#8FA6AC');
  slant(1790, 400, kit);
  ticket(c, 850, 66, 56, kit, '#FFFFFF');
  type(c, '또직관', 1080, 70, 88, '#0B1F45');
});
// The wall of cloth in the north-west; `wide` tells how many times its height it is long.
export const wall = (kit, wide) => cloth(1600, Math.round(1600 / wide), (c) => {
  const h = 1600 / wide;
  c.fillStyle = kit;
  c.fillRect(0, 0, 1600, h);
  c.fillStyle = 'rgba(255,255,255,.07)';
  c.beginPath(); c.moveTo(1000, 0); c.lineTo(1600, 0); c.lineTo(1600, h); c.lineTo(700, h); c.fill();
  ticket(c, 500, h * 0.38, 160, '#FFFFFF', kit);
  type(c, '또직관', 960, h * 0.4, 210, '#FFFFFF');
  type(c, 'ddojik.com', 800, h * 0.83, 84, '#FFFFFF');
});
// The sign on the roof of a bench. Its outer end says whose it is.
export const bench = (kit, home) => cloth(2048, 67, (c) => {
  c.fillStyle = '#F1F3F5';
  c.fillRect(0, 0, 2048, 67);
  const x = home ? 0 : 1600;
  c.fillStyle = home ? kit : INK;
  c.fillRect(x, 0, 448, 67);
  type(c, home ? 'HOME TEAM' : 'AWAY TEAM', x + 224, 36, 46, '#FFFFFF');
  for (let i = 0; i < 3; i++) { const at = (home ? 760 : 260) + i * 500; type(c, i % 2 ? 'ddojik.com' : '또직관', at, 36, 46, '#0B1F45'); }
});
// A long strip with words between striped ends.
export const ribbon = (kit, w, h, list, plain = false) => cloth(w, h, (c) => {
  if (plain) { c.fillStyle = INK; c.fillRect(0, 0, w, h); } else stripes(c, w, h, Math.round(w / h / 1.1), kit);
  list.forEach((text, i) => {
    const x = (w / list.length) * (i + 0.5);
    if (text === '또직관') ticket(c, x - h * 1.95, h / 2, h * 0.5, '#FFFFFF', kit);
    words(c, text, x, h * 0.53, h * 0.62);
  });
});

// The band along the front of the upper floor: the name of the club between boards.
export const fascia = (kit) => {
  const [w, h] = [4096, 80];
  const parts = [[INK, '#FFFFFF', 'INCHEON UNITED F.C.', 1.5], [kit, '#FFFFFF', '또직관', 1], ['#F2F4F6', '#0B1F45', 'ddojik.com', 1], ['#132A5E', '#FFFFFF', '또직관', 1]];
  const all = parts.reduce((sum, p) => sum + p[3], 0) * 2;
  const map = print(w, h, (c) => {
    let x = 0;
    for (const [paper, ink, text, share] of [...parts, ...parts]) {
      const wide = (share / all) * w;
      c.fillStyle = paper;
      c.fillRect(x, 0, wide + 1, h);
      if (text === '또직관') ticket(c, x + wide / 2 - 82, h / 2, 40, ink, paper);
      c.fillStyle = ink;
      c.font = `700 ${text.length > 9 ? 46 : 50}px ${FACE}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, x + wide / 2 + (text === '또직관' ? 24 : 0), h * 0.54, wide - 16);
      x += wide;
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  return lambert('#FFFFFF', { map, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0.08 });
};

// Plates along the front of the west: [paper, ink, text, metres].
export const plates = (list) => cloth(2048, Math.round((2048 * 1.65) / list.reduce((sum, p) => sum + p[3], 0)), (c) => {
  const long = list.reduce((sum, p) => sum + p[3], 0);
  const h = (2048 * 1.65) / long;
  let x = 0;
  for (const [paper, ink, text, wide] of list) {
    const w = (wide / long) * 2048;
    c.fillStyle = paper;
    c.fillRect(x, 0, w + 1, h);
    if (text === '또직관') ticket(c, x + w / 2 - h * 1.05, h / 2, h * 0.5, ink, paper);
    type(c, text, x + w / 2 + (text === '또직관' ? h * 0.5 : 0), h * 0.54, h * (text.length > 10 ? 0.5 : 0.6), ink, w * 0.92);
    x += w;
  }
});
// The fronts of the tables in the east carry a long board to every row.
export const tableCloth = (paper, ink) => cloth(1536, 72, (c) => {
  c.fillStyle = paper;
  c.fillRect(0, 0, 1536, 72);
  ticket(c, 300, 36, 38, ink, paper);
  type(c, '또직관', 400, 39, 50, ink);
  c.fillStyle = '#FFFFFF';
  c.fillRect(720, 8, 330, 56);
  type(c, '직관 기록 앱', 885, 39, 38, '#0B1F45');
  type(c, 'ddojik.com', 1270, 39, 46, ink);
});

// One hangs in the south-west, one under the northern end of the east roof.
export function screens(kit, hang) {
  const group = new THREE.Group();
  const pictures = [[1024, 624], [1536, 868]].map(([w, h]) => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [w, h];
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return { c, map, face: new THREE.MeshBasicMaterial({ map, toneMapped: false }) };
  });
  const dark = lambert('#171A1F');
  const steel = lambert('#9AA2AA');
  const boards = [[7.4, 4.5, V(-46.5, 22.2, 62), 0], [16.3, 9.2, V(48.7, 21.6, -68.2), 1]].map(([w, h, at, n]) => {
    const one = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.9), dark);
    box.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pictures[n].face);
    screen.position.z = 0.47;
    // Hung from the roof on four bars, with a walkway behind it.
    const up = Math.max(h / 2 + 0.6, hang(at.x, at.z) - at.y - 0.2);
    const bars = [];
    for (const x of [-0.4, -0.14, 0.14, 0.4]) bars.push([V(x * w, h / 2, -0.3), V(x * w, up, -0.3)], [V(x * w, h / 2, -0.3), V(x * w + 0.12 * w, up, -1.6)]);
    for (const y of [-h / 2, -h / 2 + 1.1]) bars.push([V(-w / 2, y, -1.5), V(w / 2, y, -1.5)]);
    for (let k = 0; k <= 4; k++) bars.push([V((k / 4 - 0.5) * w, -h / 2, -1.5), V((k / 4 - 0.5) * w, -h / 2 + 1.1, -1.5)]);
    one.add(box, screen, new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 1.1).translate(0, -h / 2, -1), steel), tubes(bars, 0.07, steel));
    one.position.copy(at);
    // The great one looks to the west stand, a little toward the south.
    one.rotation.y = n ? -1.16 : Math.atan2(-at.x, -at.z * 0.75);
    group.add(one);
    return one;
  });
  // The lamps of a screen show as a fine grid.
  const grid = (c, w, h) => { c.fillStyle = 'rgba(0,0,0,.16)'; for (let x = 0; x < w; x += 8) c.fillRect(x, 0, 1.5, h); for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 1.5); };
  const paper = (c, x, w, h) => {
    const g = c.createLinearGradient(x, 0, x + w, h);
    g.addColorStop(0, '#0A2A6B');
    g.addColorStop(0.5, kit);
    g.addColorStop(1, '#0B1B3F');
    c.fillStyle = g;
    c.fillRect(x, 0, w, h);
    c.save();
    c.beginPath(); c.rect(x, 0, w, h); c.clip();
    c.fillStyle = 'rgba(120,220,255,.16)';
    for (let i = 0; i < 4; i++) { const k = x + w * (0.1 + i * 0.27); c.beginPath(); c.moveTo(k, h); c.lineTo(k + h * 0.55, 0); c.lineTo(k + h * 0.55 + w * 0.09, 0); c.lineTo(k + w * 0.09, h); c.fill(); }
    c.restore();
  };
  const text = (c, t, x, y, size, color, wide) => { c.font = `700 ${size}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(t, x, y, wide); };
  const score = (c, x, w, h) => {
    paper(c, x, w, h);
    c.fillStyle = 'rgba(5,10,24,.78)';
    c.fillRect(x, 0, w, h * 0.2);
    text(c, '전반 00:00', x + w / 2, h * 0.108, h * 0.12, '#FFFFFF', w * 0.9);
    for (const [k, name, sort] of [[0.25, '인천', 0], [0.75, '원정', 1]]) {
      // A shirt for each side: striped at home, white away.
      const [mx, my, r] = [x + w * k, h * 0.42, h * 0.13];
      c.save();
      c.beginPath();
      [[-1, -1], [-0.4, -1], [0, -0.8], [0.4, -1], [1, -1], [1.5, -0.35], [1.05, -0.05], [0.85, -0.3], [0.85, 1.1], [-0.85, 1.1], [-0.85, -0.3], [-1.05, -0.05], [-1.5, -0.35]].forEach(([a, b]) => c.lineTo(mx + a * r, my + b * r));
      c.closePath();
      c.clip();
      if (sort) { c.fillStyle = '#EEF1F4'; c.fillRect(mx - r * 1.6, my - r * 1.2, r * 3.2, r * 2.6); } else { c.translate(mx - r * 1.6, my - r * 1.2); stripes(c, r * 3.2, r * 2.6, 9, '#1C74DC'); }
      c.restore();
      text(c, name, mx, h * 0.665, h * 0.13, '#FFFFFF', w * 0.4);
      text(c, '0', mx, h * 0.86, h * 0.23, '#FFE36A', w * 0.3);
    }
    text(c, ':', x + w / 2, h * 0.84, h * 0.2, '#FFFFFF', w * 0.2);
  };
  const show = () => {
    const [a, b] = pictures.map((p) => p.c.getContext('2d'));
    score(a, 0, 1024, 624);
    grid(a, 1024, 624);
    score(b, 0, 600, 868);
    paper(b, 608, 928, 868);
    b.fillStyle = '#05070C';
    b.fillRect(600, 0, 8, 868);
    text(b, '인천축구전용경기장', 1072, 330, 100, '#FFFFFF', 840);
    ticket(b, 940, 560, 92, '#FFFFFF', kit);
    text(b, '또직관', 1160, 566, 104, '#FFFFFF', 400);
    grid(b, 1536, 868);
    pictures.forEach((p) => { p.map.needsUpdate = true; });
  };
  return { group, show, boards, face: pictures[0].face };
}
