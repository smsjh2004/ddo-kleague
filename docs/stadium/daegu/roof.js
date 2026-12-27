// The roof of 대구iM뱅크PARK: one folded metal ring all round the ground, open in the middle,
// with a glazed strip and a steel truss along its inner edge. Heights over the stands were
// worked out from photos with the lines of the pitch as a ruler; the folds, the dark triangles
// on top and the trees of steel are read off photos by eye.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { DECK, deckOff } from './seats.js';
import { loop, sheets, spot, STEPS } from './ring.js';

const { lerp } = THREE.MathUtils;
const [LIP, RIM] = [-0.6, 27];
// Its place on the ring at the middle of the south, west and north, and where the corners begin.
const MIDS = [0, 19.5, 39, 58.5, 78];
// Up and down once every six steps, in straight lines.
const fold = (u) => 1 - Math.abs((((u % 6) + 6) % 6) - 3) / 1.5;
// The inner edge lies highest over the middle of each side; along the west it stays level and
// only drops near the corners.
const lipY = (u) => {
  const w = ((u % STEPS) + STEPS) % STEPS;
  const d = Math.min(1, Math.min(...MIDS.map((m) => Math.abs(w - m))) / 9.75);
  return Math.abs(w - 39) < 9.75 ? 24.7 + 2.4 * Math.cos(d ** 2.4 * Math.PI * 0.5) : 24.7 + 3 * Math.cos(d * Math.PI * 0.5) ** 1.3;
};
export const rimY = (u) => 22.3 + 1.25 * fold(u);
const height = (u, v) => lerp(lipY(u), rimY(u), v) + 1.5 * Math.sin(Math.PI * v) * (1 - 1.1 * fold(u + 3 * v));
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
  const [top, low, clear, rim, dark] = [[], [], [], [], []];
  const quad = (list, u0, u1, v0, v1, d, shade) => list.push([surf(u0, v0, d), surf(u1, v0, d), surf(u1, v1, d), surf(u0, v1, d), shade]);
  const CUT = 0.12;
  const cuts = [CUT, 0.3, 0.48, 0.66, 0.84, 1];
  for (let u = 0; u < STEPS; u++) {
    quad(clear, u, u + 1, 0, CUT, 0);
    for (let k = 1; k < cuts.length; k++) {
      quad(top, u, u + 1, cuts[k - 1], cuts[k], 0, 1);
      quad(low, u, u + 1, cuts[k - 1], cuts[k], 0.9 + (k > 1 ? 0.25 : 0), 1 - k * 0.05);
    }
    // The broad band round the outside, and the edge toward the pitch.
    const [a, b] = [loop(u, RIM + 0.05, rimY(u) + 0.25), loop(u + 1, RIM + 0.05, rimY(u + 1) + 0.25)];
    const [c, d] = [loop(u + 1, RIM - 0.7, rimY(u + 1) - 2.7), loop(u, RIM - 0.7, rimY(u) - 2.7)];
    rim.push([a, b, c, d, 1], [d, c, surf(u + 1, 0.93, 1.1), surf(u, 0.93, 1.1), 0.6], [surf(u, 0, -0.1), surf(u + 1, 0, -0.1), surf(u + 1, 0, 0.45), surf(u, 0, 0.45), 1.25]);
  }
  // Dark panels in triangles and slanted fields, seen on the south, the south-east and the east.
  const panel = (at0, at1) => { for (let k = 0; k < 6; k++) { const [v0, v1] = [lerp(0.2, 0.84, k / 6), lerp(0.2, 0.84, (k + 1) / 6)]; const [p, q] = [at0(k / 6), at1(k / 6)]; const [r, s] = [at0((k + 1) / 6), at1((k + 1) / 6)]; const n = Math.max(1, Math.ceil(q - p), Math.ceil(s - r)); for (let i = 0; i < n; i++) dark.push([surf(lerp(p, q, i / n), v0, -0.5), surf(lerp(p, q, (i + 1) / n), v0, -0.5), surf(lerp(r, s, (i + 1) / n), v1, -0.5), surf(lerp(r, s, i / n), v1, -0.5)]); } };
  panel((k) => 4.4 - 1.8 * k, (k) => 4.4 + 1.8 * k);
  panel((k) => 11 - 2.2 * k, (k) => 11 + 2 * k);
  panel((k) => 15.4 + 1.2 * k, (k) => 17.8 + 1.8 * k);
  panel((k) => 21 + 1.4 * k, (k) => 23.4 + 1.4 * k);

  const seams = canvas(256, 64, (c) => {
    c.fillStyle = '#F4F5F6';
    c.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(80,90,105,.2)'; c.fillRect(i * 32, 0, 2, 64); }
  });
  seams.wrapS = seams.wrapT = THREE.RepeatWrapping;
  const metal = new THREE.MeshStandardMaterial({ color: '#B7BDC5', map: seams, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide });
  const cover = new THREE.Mesh(sheets(top), metal);
  cover.castShadow = cover.receiveShadow = true;
  const lining = new THREE.Mesh(sheets(low), new THREE.MeshLambertMaterial({ color: '#A3ACB3', side: THREE.DoubleSide, vertexColors: true }));
  const glass = new THREE.Mesh(sheets(clear), new THREE.MeshLambertMaterial({ color: '#7FB3C2', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  const edging = new THREE.MeshLambertMaterial({ color: '#949BA5', side: THREE.DoubleSide, vertexColors: true });
  const cells = canvas(256, 256, (c) => {
    c.fillStyle = '#23293A';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#69718A';
    c.lineWidth = 5;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, 256); c.moveTo(0, i * 64); c.lineTo(256, i * 64); c.stroke(); }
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
  const frame = [new THREE.Mesh(sheets(rim), edging), new THREE.Mesh(sheets(dark), solar), tubes(thick, 0.13, steel), tubes(thin, 0.07, steel), boards(pillars, 1.05, 0.6, white), tubes(trunks, 0.2, steel)];
  frame[5].castShadow = true;
  return { covers: [cover, lining, glass], frame, lamps, skin: [metal, edging, solar] };
}
