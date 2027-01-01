// Windows of 문수축구경기장: the rooms behind the lower stand in the west, the shops along the
// walkway and the main building. Frames are real bars; what lies behind a pane is painted.
import * as THREE from '../three.js';
import { print } from '../parts.js';
import { GROUND, RING, sheets } from './ring.js';

const FACE = '"IBM Plex Sans KR", sans-serif';
const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const pick = (i, k = 1) => { const n = Math.sin(i * 12.9898 * k + k * 7.3) * 43758.5453; return n - Math.floor(n); };

// Blocks [x, y, z, turn, wide, high, deep], all in one draw.
export function boxes(list, material, cast = true) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, list.length);
  const m = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  list.forEach(([x, y, z, turn, w, h, d], i) => mesh.setMatrixAt(i, m.makeRotationY(turn).scale(scale.set(w, h, d)).setPosition(x, y, z)));
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

// A picture by day, and the same with only its lights for the night.
const lamplit = (w, h, draw, Material = THREE.MeshLambertMaterial, more = {}) => {
  const maps = [false, true].map((night) => {
    const map = print(w, h, (c) => draw(c, night));
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  });
  return new Material({ color: '#FFFFFF', map: maps[0], emissive: '#FFFFFF', emissiveMap: maps[1], emissiveIntensity: 0, ...both, ...more });
};
// A pane with the sky in it: bright above, a slanting gleam, and blinds let down unevenly.
const pane = (c, i, x, y, w, h, night) => {
  if (night) {
    if (pick(i, 3) < 0.45) return;
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#F5D9A4');
    g.addColorStop(1, '#8D6B3C');
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    return;
  }
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, ['#8FB2C8', '#86A9BF', '#98B9CC'][i % 3]);
  g.addColorStop(0.45, ['#4D6C80', '#456477', '#557488'][i % 3]);
  g.addColorStop(1, '#2C414F');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (pick(i) > 0.5) { c.fillStyle = 'rgba(226,228,224,.62)'; const down = h * (0.15 + 0.5 * pick(i, 2)); c.fillRect(x, y, w, down); c.fillStyle = 'rgba(120,125,128,.35)'; for (let k = 4; k < down; k += 6) c.fillRect(x, y + k, w, 1.5); }
  c.fillStyle = 'rgba(255,255,255,.13)';
  c.beginPath(); c.moveTo(x + w * 0.5, y); c.lineTo(x + w * 0.95, y); c.lineTo(x + w * 0.35, y + h); c.lineTo(x - w * 0.1, y + h); c.fill();
  c.restore();
};

// ---- Rooms behind the lower stand: panes in dark frames, and a lit room behind them. ----
export function buildRooms(root, soffit) {
  const [FROM, TO, OFF, DEEP] = [27.5, 36.5, 17.2, 2.6];
  const [low, high] = [GROUND, soffit + 0.55];
  const glazed = lamplit(2048, 384, (c, night) => {
    const g = c.createLinearGradient(0, 0, 0, 384);
    [[0, night ? '#F3DDB4' : '#A79C8A'], [0.5, night ? '#C79F63' : '#857A69'], [1, night ? '#5B4427' : '#4A443D']].forEach(([k, t]) => g.addColorStop(k, t));
    c.fillStyle = g;
    c.fillRect(0, 0, 2048, 384);
    for (let i = 0; i < 16; i++) { const l = c.createRadialGradient(i * 128 + 64, 0, 4, i * 128 + 64, 30, 110); l.addColorStop(0, 'rgba(255,244,214,.9)'); l.addColorStop(1, 'rgba(255,244,214,0)'); c.fillStyle = l; c.fillRect(i * 128, 0, 128, 150); }
    // Two rooms to a picture: one with tables, one with pictures on its wall and a screen.
    const ink = night ? '#3A2B18' : '#2B2A29';
    c.fillStyle = night ? '#6D5330' : '#5E564B';
    for (const x of [0, 1000, 2024]) c.fillRect(x, 0, 24, 384);
    c.fillStyle = ink;
    for (const x of [90, 330, 570, 810]) { c.fillRect(x, 262, 130, 10); c.fillRect(x + 60, 270, 10, 90); for (const s of [-34, 140]) { c.fillRect(x + s, 236, 8, 66); c.fillRect(x + s - (s < 0 ? 0 : 20), 296, 30, 8); c.fillRect(x + s, 300, 5, 60); } }
    c.fillRect(1150, 90, 250, 140);
    c.fillStyle = night ? '#7FB0FF' : '#35558C';
    c.fillRect(1158, 98, 234, 124);
    c.fillStyle = ink;
    for (const x of [1500, 1620, 1740]) c.fillRect(x, 110, 84, 100);
    c.fillStyle = night ? '#D8C49A' : '#9AA0A3';
    for (const x of [1508, 1628, 1748]) c.fillRect(x, 118, 68, 84);
    c.fillStyle = ink;
    c.fillRect(1120, 290, 330, 44);
    c.fillRect(1890, 120, 96, 264);
  }, THREE.MeshLambertMaterial);
  const back = sheets(RING.band([[OFF + DEEP, low], [OFF + DEEP, high + 0.4]], FROM, TO));
  [[0, 0], [5, 0], [5, 1], [0, 1]].forEach(([x, y], i) => back.attributes.uv.setXY(i, x, y));
  root.add(new THREE.Mesh(back, glazed));
  // The west is straight here, so everything is counted along z.
  const [a, b] = [RING.spot(FROM, OFF), RING.spot(TO, OFF)];
  const [x, z0, long, mid] = [a.x, Math.min(a.z, b.z), Math.abs(b.z - a.z), (a.z + b.z) / 2];
  const n = 54;
  const [bars, walls, grips] = [[], [], []];
  for (let i = 0; i <= n; i++) bars.push([x, (low + high) / 2, z0 + (long * i) / n, 0, i % 6 ? 0.1 : 0.22, high - low, i % 6 ? 0.06 : 0.24]);
  for (const [y, h] of [[low + 0.1, 0.2], [low + 2.35, 0.07], [high - 0.05, 0.1]]) bars.push([x, y, mid, 0, 0.12, h, long]);
  for (let i = 0; i <= 10; i++) walls.push([x - DEEP / 2, (low + high) / 2, z0 + (long * i) / 10, 0, DEEP, high - low, 0.12]);
  for (let i = 3; i < n; i += 12) for (const s of [-1, 1]) grips.push([x + 0.1, low + 1.15, z0 + (long * i) / n + s * 0.1, 0, 0.05, 0.7, 0.04]);
  root.add(boxes(bars, lambert('#3A4148')), boxes(walls, lambert('#8C8375'), false), boxes(grips, lambert('#D7DBDE'), false));
  const gleam = print(1024, 128, (c) => {
    c.clearRect(0, 0, 1024, 128);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = `rgba(${i % 2 ? '150,184,206' : '128,164,190'},${0.24 + 0.1 * pick(i, 5)})`;
      c.fillRect(i * 170.7, 0, 171, 128);
      c.fillStyle = 'rgba(235,245,252,.22)';
      c.beginPath(); c.moveTo(i * 170.7 + 84, 0); c.lineTo(i * 170.7 + 138, 0); c.lineTo(i * 170.7 + 74, 128); c.lineTo(i * 170.7 + 20, 128); c.fill();
    }
  });
  gleam.wrapS = THREE.RepeatWrapping;
  const front = sheets(RING.band([[OFF, low], [OFF, high]], FROM, TO));
  [[0, 0], [9, 0], [9, 1], [0, 1]].forEach(([u, v], i) => front.attributes.uv.setXY(i, u, v));
  const glass = new THREE.Mesh(front, lambert('#FFFFFF', { map: gleam, transparent: true, depthWrite: false, ...both }));
  glass.renderOrder = 2;
  root.add(glass);
  return glazed;
}

// ---- Shops and doors along the walkway: four to a bay, with jambs and a light box over each. ----
export function buildShops(add, body, off, top) {
  const shops = lamplit(2048, 512, (c, night) => {
    c.fillStyle = night ? '#000000' : '#96938C';
    c.fillRect(0, 0, 2048, 512);
    for (let i = 0; i < 8; i++) {
      const [x, kind] = [i * 256 + 16, ['shop', 'glass', 'door', 'glass', 'shop', 'glass', 'rest', 'glass'][i]];
      c.fillStyle = { shop: '#1B4FB8', glass: '#39414B', door: '#39414B', rest: '#1F7A5C' }[kind];
      if (!night || kind === 'shop' || kind === 'rest') c.fillRect(x, 24, 224, 72);
      const word = { shop: '매점', rest: '화장실' }[kind];
      if (word) { c.fillStyle = '#FFFFFF'; c.font = `700 50px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(word, x + 112, 62); }
      if (kind === 'door' || kind === 'rest') {
        if (night) continue;
        c.fillStyle = kind === 'door' ? '#6F7780' : '#B9B4A8';
        c.fillRect(x, 112, 224, 400);
        c.fillStyle = kind === 'door' ? '#5A626B' : '#4B5258';
        for (const s of kind === 'door' ? [10, 116] : [26, 126]) c.fillRect(x + s, 138, kind === 'door' ? 98 : 72, 374);
        c.fillStyle = '#C9CED2';
        if (kind === 'door') { c.fillRect(x + 94, 330, 8, 44); c.fillRect(x + 122, 330, 8, 44); }
      } else if (kind === 'shop') {
        const g = c.createLinearGradient(0, 112, 0, 400);
        g.addColorStop(0, night ? '#FFE9BE' : '#8C8272');
        g.addColorStop(1, night ? '#A97F45' : '#3B3833');
        c.fillStyle = g;
        c.fillRect(x, 112, 224, 280);
        for (let k = 0; k < 3; k++) for (let j = 0; j < 9; j++) { c.fillStyle = ['#C8473B', '#E2B33C', '#3E78B8', '#5E9B57', '#D8D5CB'][(j * 3 + k + i) % 5]; c.globalAlpha = night ? 0.8 : 0.75; c.fillRect(x + 10 + j * 23, 184 + k * 60, 17, 30); }
        c.globalAlpha = 1;
        if (!night) { c.fillStyle = '#C6CACD'; c.fillRect(x, 392, 224, 14); c.fillStyle = '#1E3F86'; c.fillRect(x, 406, 224, 106); }
      } else for (const s of [0, 1]) for (const [y, h] of [[112, 92], [212, 300]]) pane(c, i * 2 + s + (y > 200 ? 5 : 0), x + s * 114, y, 108, h, night);
    }
  });
  const [wall, posts, signs] = [[], [], []];
  for (let u = -5; u < 59; u++) {
    // Every fourth bay is open, so that the daylight of the square reaches the walkway inside.
    if (((u % 4) + 4) % 4 === 1) continue;
    const k = ((u % 2) + 2) % 2;
    for (let i = 0; i < 4; i++) {
      wall.push([RING.spot(u + i / 4, off, GROUND), RING.spot(u + (i + 1) / 4, off, GROUND), RING.spot(u + (i + 1) / 4, off, top), RING.spot(u + i / 4, off, top), 1, (k * 4 + i) / 8, RING.turnOf(u + (i + 0.5) / 4)]);
      const [p, s, turn] = [RING.spot(u + i / 4, off), RING.spot(u + (i + 0.5) / 4, off), RING.turnOf(u + i / 4 + 0.01)];
      posts.push([p.x, (GROUND + top) / 2, p.z, turn, i ? 0.2 : 0.5, top - GROUND, 0.34]);
      const wide = RING.spot(u, off).distanceTo(RING.spot(u + 0.25, off));
      signs.push([s.x, GROUND + (top - GROUND) * 0.8, s.z, RING.turnOf(u + (i + 0.5) / 4), wide - 0.2, 0.07, 0.5]);
    }
  }
  // The same again a little further out, turned round, so that its words read from the square.
  for (const out of [0, 0.3]) {
    const g = sheets(wall.map((w) => w.slice(0, 5).map((p) => (out && p.isVector3 ? p.clone().addScaledVector(new THREE.Vector3(-Math.sin(w[6]), 0, -Math.cos(w[6])), out) : p))));
    wall.forEach(([, , , , , from], i) => [[0, 0], [1 / 8, 0], [1 / 8, 1], [0, 1]].forEach(([x, y], k) => g.attributes.uv.setXY(i * 4 + k, from + (out ? 1 / 8 - x : x), y)));
    add(g, shops);
  }
  body.add(boxes(posts, lambert('#AFABA1')), boxes(signs, lambert('#5B6169'), false));
  return shops;
}

// The wall at the back of the walkway above: doors, vents and a pipe along plain plates.
export const plainWall = () => {
  const map = print(1024, 512, (c) => {
    c.fillStyle = '#A09D95';
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = 'rgba(60,58,54,.5)';
    for (let x = 0; x < 1024; x += 256) c.fillRect(x, 0, 4, 512);
    c.fillRect(0, 150, 1024, 3);
    c.fillStyle = '#4C555E';
    for (const x of [64, 166]) c.fillRect(x, 262, 96, 250);
    c.fillStyle = '#D2D6D9';
    for (const x of [146, 172]) c.fillRect(x, 388, 7, 30);
    for (const x of [330, 842]) { c.fillStyle = '#6D7276'; c.fillRect(x, 190, 110, 76); c.fillStyle = '#454A4F'; for (let y = 198; y < 262; y += 12) c.fillRect(x + 6, y, 98, 6); }
    for (let i = 0; i < 2; i++) pane(c, i, 560 + i * 104, 200, 96, 130, false);
    c.fillStyle = '#C43A40';
    c.fillRect(470, 360, 44, 78);
    c.fillStyle = '#B9BDC0';
    c.fillRect(0, 78, 1024, 14);
  });
  map.wrapS = THREE.RepeatWrapping;
  return lambert('#B9B9B6', { map, ...both });
};

// ---- The main building in the west: bands of concrete, piers and bars before the panes, a
// porch with doors, and machines on the roof. Beside it the tower of the lifts. ----
export function buildOffice(group) {
  const [x0, x1, z0, z1, top] = [-95.5, -79, -52, 37, 18.4];
  const FLOOR = (top - GROUND - 0.5) / 3;
  const long = z1 - z0;
  const office = lamplit(2048, 1024, (c, night) => {
    c.fillStyle = night ? '#000000' : '#2A3138';
    c.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) pane(c, i * 3 + k * 7, i * 128 + 2, k * 341.3 + 4, 124, 334, night);
  });
  const faces = [[[x0 + 0.5, z0 + 0.5], [x0 + 0.5, z1 - 0.5], 4], [[x0 + 0.5, z0 + 0.5], [x1, z0 + 0.5], 0.75], [[x0 + 0.5, z1 - 0.5], [x1, z1 - 0.5], 0.75]];
  const g = sheets(faces.map(([[a, b], [c, d]]) => [[a, GROUND, b], [c, GROUND, d], [c, top, d], [a, top, b]].map((p) => new THREE.Vector3(...p))));
  faces.forEach(([, , n], i) => [[0, 0], [n, 0], [n, 1], [0, 1]].forEach(([x, y], k) => g.attributes.uv.setXY(i * 4 + k, x, y)));
  group.add(new THREE.Mesh(g, office));
  const [stone, bars, dark] = [[], [], []];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  for (let k = 0; k <= 3; k++) stone.push([cx, k ? GROUND + k * FLOOR : GROUND - 0.1, cz, 0, x1 - x0, k ? 1 : 0.7, long]);
  // The roof has a low wall round it.
  for (const s of [-1, 1]) stone.push([cx, top + 0.4, cz + (s * (long - 0.3)) / 2, 0, x1 - x0, 1, 0.3], [cx + (s * (x1 - x0 - 0.3)) / 2, top + 0.4, cz, 0, 0.3, 1, long]);
  stone.push([x1 - 0.15, (GROUND + top) / 2, cz, 0, 0.3, top - GROUND, long]);
  const mid = (GROUND + top) / 2;
  for (let i = 0; i <= 64; i++) { const z = z0 + 0.3 + ((long - 0.6) * i) / 64; if (i % 4) bars.push([x0 + 0.42, mid, z, 0, 0.14, top - GROUND, 0.07]); else stone.push([x0 + 0.28, mid, z, 0, 0.5, top - GROUND, 0.5]); }
  for (let i = 1; i <= 12; i++) for (const z of [z0, z1]) { const x = x0 + ((x1 - x0) * i) / 12; const s = z === z0 ? 1 : -1; if (i % 4) bars.push([x, mid, z + s * 0.42, 0, 0.07, top - GROUND, 0.14]); else stone.push([x - 0.25, mid, z + s * 0.28, 0, 0.5, top - GROUND, 0.5]); }
  for (let k = 0; k < 3; k++) bars.push([x0 + 0.44, GROUND + k * FLOOR + 2.25, cz, 0, 0.1, 0.07, long - 1]);
  for (let i = 0; i < 9; i++) { const z = z0 + 9 + i * 8.6; dark.push([cx + (i % 2 ? 3 : -2), top + 1.1, z, 0, 2.4 + (i % 3), 1.4, 2.2]); }
  // Porch.
  stone.push([x0 - 3.4, 11.35, 0, 0, 7.4, 0.5, 28]);
  for (const z of [-13, -6.5, 0, 6.5, 13]) stone.push([x0 - 6.5, 9, z, 0, 0.5, 4.3, 0.5]);
  for (const z of [-4.5, -1.5, 1.5, 4.5]) { dark.push([x0 + 0.1, 8.2, z, 0, 0.3, 2.6, 0.12], [x0 + 0.1, 8.2, z + 1.5, 0, 0.3, 2.6, 0.06]); }
  dark.push([x0 + 0.1, 9.55, 0.7, 0, 0.3, 0.14, 11.2]);
  // Lifts: joints between the plates and a slot of glass.
  const TOWER = [-99, -88, 39, 49, 36];
  stone.push([-93.5, 20.9, 44, 0, 11, 30.2, 10]);
  for (let y = 10; y < TOWER[4]; y += 3.4) bars.push([-93.5, y, 44, 0, 11.06, 0.07, 10.06]);
  dark.push([-99, 20, 44, 0, 0.24, 24, 2.2], [-93.5, 20, 39, 0, 2.2, 24, 0.24], [-93.5, 34.4, 44, 0, 11.1, 1.6, 10.1]);
  group.add(boxes(stone, lambert('#D2D1CB')), boxes(bars, lambert('#5A636B')), boxes(dark, lambert('#39434D')));
  return office;
}
