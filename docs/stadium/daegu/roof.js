// The roof of 대구iM뱅크PARK: a ring of metal folded into triangles, open in the middle, with a
// glazed strip and a steel truss along its inner edge. Along the outer edge high corners and low
// middles take turns every two bays; from each high corner two folds run in to the inner edge.
// The order of the folds and the four fields of solar cells come from an aerial photo, the
// heights from a photo of the east side with its broad band as a ruler.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { DECK, deckOff } from './seats.js';
import { loop, sheets, spot, STEPS } from './ring.js';

const { lerp } = THREE.MathUtils;
const [LIP, RIM] = [-0.6, 27];
// Its place on the ring at the middle of the south, west and north, and where the corners begin.
const MIDS = [0, 19.5, 39, 58.5, 78];
// The high corners of the outer edge, clockwise from the middle of the east.
const PEAKS = [2.43, 7.14, 14.3, 21, 28.5, 33.9, 39, 44.1, 49.5, 57, 63.7, 70.86, 75.57];
const [HIGHEST, LOWEST] = [23.9, 21.5];
export const BANDED = 3.2;
const peak = (k) => PEAKS[((k % 13) + 13) % 13] + Math.floor(k / 13) * STEPS;
const dip = (k) => (peak(k) + peak(k + 1)) / 2;
// The inner edge lies highest over the middle of each side; along the west it stays level and
// only drops near the corners.
const lipY = (u) => {
  const w = ((u % STEPS) + STEPS) % STEPS;
  const d = Math.min(1, Math.min(...MIDS.map((m) => Math.abs(w - m))) / 9.75);
  return Math.abs(w - 39) < 9.75 ? 24.7 + 2.4 * Math.cos(d ** 2.4 * Math.PI * 0.5) : 24.7 + 3 * Math.cos(d * Math.PI * 0.5) ** 1.3;
};
// Between two high corners the outer edge sags in two straight lines.
const gapOf = (u) => { const w = ((u % STEPS) + STEPS) % STEPS; let k = -1; while (peak(k + 1) <= w) k += 1; return [k, w]; };
export const rimY = (u) => { const [k, w] = gapOf(u); return lerp(LOWEST, HIGHEST, Math.abs(w - dip(k)) / (peak(k + 1) - dip(k))); };
// A field with its base on the outer edge spreads from every inner corner, and between two of
// them lies one with its base on the inner edge.
function height(u, v) {
  const [k, w] = gapOf(u);
  const m = dip(k);
  const half = peak(k + 1) - m;
  const f = Math.abs(w - m) / half;
  if (f <= v) return lerp(lipY(m), lerp(LOWEST, HIGHEST, v ? f / v : 0), v);
  const top = w > m ? peak(k + 1) : peak(k);
  return lerp(lipY(top + (w - top) / (1 - v)), HIGHEST, v);
}
export const surf = (u, v, drop = 0) => loop(u, lerp(LIP, RIM, v), height(u, v) - drop);
// How high the underside is over a spot on the ground.
const samples = [];
for (let i = 0; i < STEPS * 2; i++) for (let k = 0; k <= 24; k++) samples.push(surf(i / 2, k / 24, 1));
const under = (p) => samples.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a)).y;
const reach = (p) => p.setY(under(p) - 0.2);

// Straight boards from a to b, `w` wide and `d` thick, with their thickness along `out`.
export function boards(list, w, d, material) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(w, 1, d), material, list.length);
  const m = new THREE.Matrix4();
  list.forEach(([a, b, out], i) => {
    const y = b.clone().sub(a);
    const long = y.length();
    y.divideScalar(long);
    const x = y.clone().cross(out).normalize();
    mesh.setMatrixAt(i, m.makeBasis(x, y.clone().multiplyScalar(long), x.clone().cross(y).normalize()).setPosition(a.clone().lerp(b, 0.5)));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function buildRoof() {
  const [low, clear, rim, dark] = [[], [], [], []];
  const quad = (list, u0, u1, v0, v1, d, shade) => list.push([surf(u0, v0, d), surf(u1, v0, d), surf(u1, v1, d), surf(u0, v1, d), shade]);
  const CUT = 0.12;
  const cuts = [CUT, 0.3, 0.48, 0.66, 0.84, 1];
  for (let u = 0; u < STEPS; u++) {
    quad(clear, u, u + 1, 0, CUT, 0);
    for (let k = 1; k < cuts.length; k++) quad(low, u, u + 1, cuts[k - 1], cuts[k], 0.9 + (k > 1 ? 0.25 : 0), 1 - k * 0.05);
    rim.push([surf(u, 0, -0.1), surf(u + 1, 0, -0.1), surf(u + 1, 0, 0.45), surf(u, 0, 0.45), 1.25]);
  }
  // Every field of the roof is smooth in itself and meets the next in a sharp fold.
  const metres = [0];
  for (let i = 1; i <= STEPS * 4; i++) metres.push(metres[i - 1] + loop(i / 4, RIM).distanceTo(loop((i - 1) / 4, RIM)));
  const alongOf = (u) => { const w = ((u % STEPS) + STEPS) % STEPS; const i = Math.min(STEPS * 4 - 1, Math.floor(w * 4)); return Math.floor(u / STEPS) * metres.at(-1) + lerp(metres[i], metres[i + 1], w * 4 - i); };
  const patches = () => {
    const [position, uv, color, index] = [[], [], [], []];
    return {
      add(at, wide, high, uvOf, shade = 1) {
        const first = position.length / 3;
        for (let j = 0; j <= high; j++) for (let i = 0; i <= wide; i++) {
          const p = at(i / wide, j / high);
          position.push(p.x, p.y, p.z);
          uv.push(...uvOf(i / wide, j / high));
          color.push(shade, shade, shade);
          if (i < wide && j < high) { const a = first + j * (wide + 1) + i; index.push(a, a + 1, a + wide + 2, a, a + wide + 2, a + wide + 1); }
        }
      },
      done() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
        g.setIndex(index);
        g.computeVertexNormals();
        return g;
      },
    };
  };
  const [skin, fascia, folds] = [patches(), patches(), []];
  const field = (uOf, shade) => skin.add((x, y) => { const v = lerp(CUT, 1, y); return surf(uOf(x, v), v); }, 10, 6, (x, y) => { const v = lerp(CUT, 1, y); return [alongOf(uOf(x, v)) / 8, (v * (RIM - LIP)) / 8]; }, shade);
  for (let k = 0; k < PEAKS.length; k++) {
    const [m, p, q] = [dip(k), peak(k), peak(k + 1)];
    // Two halves of the outer field, with a soft valley between them, and the inner field.
    field((x, v) => lerp(m + (p - m) * v, m, x), 1);
    field((x, v) => lerp(m, m + (q - m) * v, x), 0.95);
    field((x, v) => lerp(m + (q - m) * v, q + (dip(k + 1) - q) * (1 - v), x) - 1e-7, 0.8);
    // A flashing covers each fold.
    for (const e of [p, q]) for (let i = 0; i < 8; i++) folds.push([i, i + 1].map((n) => { const v = lerp(CUT, 1, n / 8); return surf(m + (e - m) * v, v, -0.05); }));
    for (const [a, b] of [[p, m], [m, q]]) {
      const u = (x) => lerp(a, b, x);
      fascia.add((x, y) => loop(u(x), RIM + 0.06 - (1 - y) * 0.45, lerp(lerp(rimY(a + 1e-6), rimY(b - 1e-6), x) - BANDED, lerp(rimY(a + 1e-6), rimY(b - 1e-6), x) + 0.2, y)), 8, 1, (x, y) => [alongOf(u(x)) / 8, y]);
    }
  }
  for (let u = 0; u < STEPS; u++) rim.push([loop(u, RIM - 0.4, rimY(u) - BANDED), loop(u + 1, RIM - 0.4, rimY(u + 1) - BANDED), surf(u + 1, 0.93, 1.1), surf(u, 0.93, 1.1), 0.6]);
  // Solar cells lie on four of the inner fields, in rows that get shorter toward the outside.
  for (const k of [1, 2, 3, 4]) {
    const u0 = peak(k);
    const [a, b] = [dip(k - 1), dip(k)];
    for (let r = 0; r < 11; r++) {
      const [v0, v1] = [0.2 + r * 0.058, 0.2 + r * 0.058 + 0.053];
      const [e0, e1] = [a, b].map((e) => e + (u0 - e) * v1);
      const wide = loop(e0, lerp(LIP, RIM, v1)).distanceTo(loop(e1, lerp(LIP, RIM, v1))) - 3.4;
      const n = Math.floor(wide / 2);
      const [mid, step] = [(e0 + e1) / 2, ((e1 - e0) * 2) / (wide + 3.4)];
      for (let i = 0; i < n; i++) { const [x0, x1] = [mid + (i - n / 2) * step, mid + (i + 0.94 - n / 2) * step]; quad(dark, x0, x1, v0, v1, -0.22); }
    }
  }

  const seams = canvas(256, 64, (c) => {
    c.fillStyle = '#F4F5F6';
    c.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(80,90,105,.2)'; c.fillRect(i * 32, 0, 2, 64); }
  });
  seams.wrapS = seams.wrapT = THREE.RepeatWrapping;
  const metal = new THREE.MeshStandardMaterial({ color: '#A3AFB9', map: seams, vertexColors: true, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide });
  const cover = new THREE.Mesh(skin.done(), metal);
  cover.castShadow = cover.receiveShadow = true;
  const lining = new THREE.Mesh(sheets(low), new THREE.MeshLambertMaterial({ color: '#8F98A0', side: THREE.DoubleSide, vertexColors: true }));
  const glass = new THREE.Mesh(sheets(clear), new THREE.MeshLambertMaterial({ color: '#7FB3C2', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  const edging = new THREE.MeshLambertMaterial({ color: '#949BA5', side: THREE.DoubleSide, vertexColors: true });
  // The band round the outside: upright ribs, sixteen to a picture of eight metres.
  const ribs = canvas(512, 16, (c) => {
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, 512, 16);
    for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(30,42,60,.3)'; c.fillRect(i * 32, 0, 4, 16); c.fillStyle = 'rgba(30,42,60,.12)'; c.fillRect(i * 32 + 4, 0, 8, 16); }
  });
  ribs.wrapS = THREE.RepeatWrapping;
  ribs.anisotropy = 8;
  const banded = new THREE.MeshLambertMaterial({ color: '#B9C4D0', map: ribs, emissive: '#1B2026', side: THREE.DoubleSide });
  const cells = canvas(256, 256, (c) => {
    c.fillStyle = '#262A3B';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#565D76';
    for (let i = 0; i < 8; i++) { c.fillRect(i * 32, 0, 2, 256); c.fillRect(0, i * 32, 256, 2); }
  });
  cells.wrapS = cells.wrapT = THREE.RepeatWrapping;
  const solar = new THREE.MeshLambertMaterial({ map: cells, side: THREE.DoubleSide });

  // The truss: long bars round the ring, and webs between them at every half step.
  const [thick, thin] = [[], []];
  const nodes = (i) => {
    const u = i / 2;
    const y = lipY(u);
    return { a: loop(u, LIP + 0.1, y - 0.4), b: loop(u, 0.9, y - 2.7), c: loop(u, 5.2, y - 3.5), d: loop(u, 10.4, height(u, 0.4) - 2.3), s: surf(u, 0.12, 0.5), t: surf(u, 0.26, 1.1), w: surf(u, 0.42, 1.2) };
  };
  for (let i = 0; i < STEPS * 2; i++) {
    const [p, q] = [nodes(i), nodes(i + 1)];
    for (const k of 'abcds') thick.push([p[k], q[k]]);
    thin.push([p.a, p.b], [p.b, p.s], [p.s, p.c], [p.c, p.t], [p.t, p.d], [p.d, p.w], [p.b, p.c], [p.c, p.d], [p.b, q.a], [p.c, q.b], [p.c, q.s], [p.d, q.c], [p.d, q.t]);
  }
  // Slanted pillars of concrete on the walkway behind the stands, and trees of steel that
  // reach forward to the truss.
  const [pillars, trunks] = [[], []];
  const chord = (u, k) => nodes(Math.round(u * 2))[k];
  const nearest = (p, k) => { let best = null; for (let i = 0; i < STEPS * 2; i++) { const q = nodes(i)[k]; if (!best || q.distanceTo(p) < best.distanceTo(p)) best = q; } return best; };
  for (const [side, places] of [[0, [-44.5, -35.3, -26.5, -17.7, -8.8, 0, 8.8, 17.7, 26.5, 35.3, 44.5]], [1, [-9, 0, 9]], [2, [-31, -20.5, -10.2, 0, 10.2, 20.5, 31]], [6, [-31, -20.5, -10.2, 0, 10.2, 20.5, 31]], [7, [-9, 0, 9]]]) {
    const [off, out] = [deckOff(side) + 3.1, spot(side, 0, 1).sub(spot(side, 0, 0))];
    for (const m of places) {
      const foot = spot(side, m, off, DECK);
      for (const s of [-1, 1]) {
        pillars.push([foot, reach(spot(side, m + s * 3.3, off + 0.6)), out]);
        const crown = spot(side, m + s * 1.6, off - 6.3, 19);
        trunks.push([foot, crown], [crown, nearest(spot(side, m + s * 3.6, 5.6, 23), 'c')], [crown, reach(spot(side, m + s * 1.2, off - 10))]);
      }
    }
  }
  // Over the west the trees stand on the building.
  for (const m of [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50]) {
    const [foot, crown] = [spot(4, m, 14.5, 15.8), spot(4, m, 13.5, 19.2)];
    trunks.push([foot, crown]);
    for (const s of [-1, 1]) trunks.push([crown, nearest(spot(4, m + s * 3.6, 5.6, 23), 'c')], [crown, reach(spot(4, m + s * 3.2, 18))]);
  }
  // The open corners in the west have tall posts instead.
  for (const u of [26.5, 29.5, 48.5, 51.5]) for (const off of [13, 23]) { const p = loop(u, off, 0); trunks.push([p, reach(p.clone())]); }
  for (const u of [28, 50]) { const p = loop(u, 8, 0); trunks.push([p, chord(u, 'd')]); }

  // Floodlights: two long rows under the truss in the east and the west, small groups at the ends.
  const lamps = [];
  const lamp = (side, m, off, drop, bank) => { const p = spot(side, m, off); let best = 0; for (let i = 0; i < STEPS * 2; i++) if (loop(i / 2, off).distanceTo(p) < loop(best / 2, off).distanceTo(p)) best = i; lamps.push({ position: p.setY(lipY(best / 2) - drop), t: Math.atan2(p.z, p.x), bank }); };
  for (const side of [0, 4]) for (const s of [-1, 1]) for (let i = 0; i < 14; i++) for (let k = 0; k < 2; k++) lamp(side, s * (5 + i * 2.2), 2.2 + k * 1.6, 3.7 + k * 0.35, (side ? 2 : 0) + (side ? Number(s < 0) : Number(s > 0)));
  for (const side of [2, 6]) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) lamp(side, s * 17 + ((i % 3) - 1) * 1.7, 2.2 + Math.floor(i / 3) * 1.6, 3.7, (side === 2 ? 1 : 0) + ((side === 2) === (s < 0) ? 0 : 2));

  const steel = new THREE.MeshLambertMaterial({ color: '#A7AEB3' });
  const white = new THREE.MeshLambertMaterial({ color: '#C9CCCB' });
  const frame = [new THREE.Mesh(sheets(rim), edging), new THREE.Mesh(fascia.done(), banded), new THREE.Mesh(sheets(dark), solar), tubes(thick, 0.13, steel), tubes(thin, 0.07, steel), boards(pillars, 1.05, 0.6, white), tubes(trunks, 0.2, steel)];
  frame.push(tubes(folds, 0.12, new THREE.MeshLambertMaterial({ color: '#B4BEC7' })));
  frame[1].castShadow = true;
  frame[6].castShadow = true;
  return { covers: [cover, lining, glass], frame, lamps, skin: [metal, edging, banded, solar] };
}
