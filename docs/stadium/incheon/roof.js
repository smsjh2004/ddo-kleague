// The roof of 인천축구전용경기장: a ring over the east, the south and the west whose two arms end
// high over the north in a thick blunt visor. A strip of glass runs along its inner
// edge. The outline is that of OpenStreetMap; heights were worked out from photos with the
// lines of the pitch as a ruler, and what lies between them is drawn by eye.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { DECK, HIGH, topEast, topWest } from './seats.js';
import { MID, sheets, X0 } from './ring.js';

const { lerp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// From the northern tip over the east to the middle of the south; the west is its mirror image.
// [inner edge x, z, height, outer edge x, z, height]
const HALF = [
  [37, -95, 26.6, 39.4, -97.5, 22.4], [39.6, -83, 29.8, 48, -88, 19.6], [42, -71.5, 31.6, 58, -75, 17.6], [44, -60, 34.8, 64.8, -63, 16], [45.3, -48, 36.8, 70.5, -51, 14.8],
  [46, -33, 38.3, 76.5, -34.5, 14], [46.3, -16, 39.2, 80.4, -16, 13.8], [46.4, 0, 39.7, 81.8, 0, 14], [46.3, 14, 39.2, 81, 15, 14], [46, 27, 38.1, 79, 30, 14],
  [45.3, 38, 37.1, 75.4, 43.5, 14], [43.8, 47, 36.3, 70.8, 56, 14], [41, 54, 35.8, 65, 68.5, 14.3], [37.4, 59.4, 35.4, 58, 79.3, 14.8], [32.8, 63.6, 35.2, 50.4, 87.6, 15.6],
  [27.2, 66.8, 35.1, 42.2, 94, 16.8], [21, 68.7, 35, 33, 99.6, 18], [14, 69.7, 35, 23, 103.6, 19], [7, 70, 35, 11.6, 106.6, 19.4], [0, 70, 35, 0, 107.6, 19.5],
];
const PLAN = [...HALF, ...HALF.slice(0, -1).reverse().map(([a, b, c, d, e, f]) => [-a, b, c, -d, e, f])];
const lines = [0, 3].map((k) => new THREE.CatmullRomCurve3(PLAN.map((p) => V(p[k], p[k + 2], p[k + 1])), false, 'centripetal'));
const N = (PLAN.length - 1) * 3;
const [inner, outer] = lines.map((line) => Array.from({ length: N + 1 }, (_, i) => line.getPoint(i / N)));
// The glass ends where the arms begin to sink.
const GLASS = [9, N - 9];
const visor = (i) => { const t = Math.max(0, 1 - Math.min(i, N - i) / 13); return t * t * (3 - 2 * t); };
// A section through the ring: level at first, then ever steeper down to the outer edge.
function surf(i, v, drop = 0) {
  const [a, b] = [inner[i], outer[i]];
  const wide = Math.hypot(b.x - a.x, b.z - a.z);
  const k = Math.min(v * wide, 14) / Math.max(wide, 0.1);
  const flat = Math.min(3.8, (a.y - b.y) * 0.18);
  const p = a.clone().lerp(b, v);
  const part = Math.max(0, (v - k) / Math.max(1 - k, 1e-3));
  p.y = a.y - flat * (k * wide) / 14 - (a.y - b.y - flat) * part ** 2.1;
  // Toward the ends the top stays level up to a round nose, and the face below it turns inward.
  const w = visor(i);
  if (w) {
    const t = v * (Math.PI / 2);
    const u = Math.sin(t) ** 0.8 - 0.16 * v ** 6;
    const y = p.y;
    p.lerp(a.clone().lerp(b, u), w);
    p.y = lerp(y, b.y + (a.y - b.y) * Math.max(0, Math.cos(t)) ** 0.5, w);
  }
  p.y -= drop;
  return p;
}
const wideAt = (i) => Math.hypot(outer[i].x - inner[i].x, outer[i].z - inner[i].z);
const at14 = (i) => Math.min(1, 14 / wideAt(i));

const THICK = 1.1;
// The ceiling lies under the metal, and behind it where the face of a visor turns inward.
function under(i, v) {
  const p = surf(i, v);
  const w = visor(i);
  const back = (w * v * v) / Math.max(1, wideAt(i));
  return p.lerp(inner[i].clone().setY(p.y), Math.min(0.5, back)).setY(p.y - THICK * (1 - 0.85 * w * v ** 3));
}
// How high one can build under the roof at a place.
let samples;
export function underRoof(x, z) {
  samples ??= Array.from({ length: N + 1 }, (_, i) => Array.from({ length: 31 }, (_, k) => surf(i, k / 30, THICK))).flat();
  return samples.reduce((best, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(best.x - x, best.z - z) ? p : best)).y;
}
// Where a wall under the outer edge stands, and how high it reaches.
export function skirt(i) {
  const v = Math.max(0.5, 1 - 4.5 / wideAt(i)) * (1 - visor(i)) + visor(i) * 0.97;
  const p = surf(i, v, THICK - 0.1);
  const edge = surf(i, 1);
  // Under a visor it stands a step behind the lower edge of the face, and ends at it.
  if (visor(i) > 0.02) p.lerp(edge.clone().multiplyScalar(1 - 1.2 / Math.hypot(edge.x, edge.z)), Math.min(1, visor(i) * 3));
  return p.setY(Math.min(p.y, edge.y + 0.5 - 0.45 * Math.min(1, visor(i) * 3)));
}
export const COUNT = N;

export function buildRoof() {
  const [low, clear, rim, ribs] = [[], [], [], []];
  const quad = (list, i, v0, v1, d, shade) => { const [a, b] = [v0, v1].map((v) => (typeof v === 'function' ? v : () => v)); const at = d ? under : surf; list.push([at(i, a(i)), at(i + 1, a(i + 1)), at(i + 1, b(i + 1)), at(i, b(i)), shade]); };
  const part = (k) => (i) => lerp(at14(i), 1, k);
  for (let i = 0; i < N; i++) {
    const glazed = i >= GLASS[0] && i < GLASS[1];
    if (glazed) quad(clear, i, 0, at14, 0);
    const from = glazed ? at14 : () => 0;
    for (let k = 0; k < 8; k++) quad(low, i, (n) => lerp(from(n), 1, k / 8), (n) => lerp(from(n), 1, (k + 1) / 8), THICK, 1 - k * 0.045);
    // The pale band along the inner edge, and the rounded lower edge outside.
    const [a, b] = [inner[i], inner[i + 1]];
    const down = (p, y) => p.clone().setY(p.y + y);
    rim.push([down(a, 0.35), down(b, 0.35), down(b, -0.95), down(a, -0.95), 1.1], [down(a, -0.95), down(b, -0.95), surf(i + 1, 0.05, 1.5), surf(i, 0.05, 1.5), 0.75]);
    rim.push([surf(i, 1), surf(i + 1, 1), under(i + 1, 1), under(i, 1), 0.7]);
  }
  // The very ends are closed.
  for (const i of [0, N]) for (let k = 0; k < 12; k++) rim.push([surf(i, k / 12), surf(i, (k + 1) / 12), under(i, (k + 1) / 12), under(i, k / 12), 0.95]);
  const seams = canvas(256, 64, (c) => {
    c.fillStyle = '#F5F6F7';
    c.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(80,90,105,.2)'; c.fillRect(i * 32, 0, 2, 64); }
  });
  seams.wrapS = seams.wrapT = THREE.RepeatWrapping;
  const both = { side: THREE.DoubleSide };
  const metal = new THREE.MeshStandardMaterial({ color: '#C3C8CE', map: seams, roughness: 0.5, metalness: 0.15, ...both });
  // The metal is one smooth skin; its seams run down the slope, 8 metres to a picture.
  const [position, uv, color, index] = [[], [], [], []];
  for (const [a, b] of [[0, GLASS[0]], [GLASS[0], GLASS[1]], [GLASS[1], N]]) {
    const wide = 16;
    const first = position.length / 3;
    let run = 0;
    for (let i = a; i <= b; i++) {
      const from = a === GLASS[0] ? at14(i) : 0;
      if (i > a) run += outer[i].distanceTo(outer[i - 1]) / 8;
      let down = 0;
      let last = null;
      for (let k = 0; k <= wide; k++) {
        const p = surf(i, lerp(from, 1, k / wide));
        if (last) down += p.distanceTo(last) / 8;
        last = p;
        position.push(p.x, p.y, p.z);
        uv.push(run, down);
        color.push(1, 1, 1);
        const n = first + (i - a) * (wide + 1) + k;
        if (i < b && k < wide) index.push(n, n + 1, n + wide + 2, n, n + wide + 2, n + wide + 1);
      }
    }
  }
  const skin = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['uv', uv, 2], ['color', color, 3]]) skin.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  skin.setIndex(index);
  skin.computeVertexNormals();
  const cover = new THREE.Mesh(skin, metal);
  cover.castShadow = cover.receiveShadow = true;
  const lining = new THREE.Mesh(sheets(low), new THREE.MeshLambertMaterial({ color: '#767F89', vertexColors: true, ...both }));
  const glass = new THREE.Mesh(sheets(clear), new THREE.MeshBasicMaterial({ color: '#5AA2DA', transparent: true, opacity: 0.5, depthWrite: false, ...both }));
  const edging = new THREE.MeshLambertMaterial({ color: '#C9CED4', vertexColors: true, ...both });

  // The truss under the glass, and the ribs that carry the metal behind it.
  const [thick, thin, beams, white] = [[], [], [], []];
  const node = (i) => { const w = at14(i); return { a: surf(i, 0, 1), b: surf(i, w * 0.5, 0.35), c: surf(i, w, 0.5), d: surf(i, w * 0.28, 3.1), e: surf(i, w * 0.78, 3.3) }; };
  for (let i = GLASS[0]; i < GLASS[1]; i++) {
    const [p, q] = [node(i), node(i + 1)];
    for (const k of 'bcde') thick.push([p[k], q[k]]);
    thin.push([p.a, p.c], [p.a, p.d], [p.d, p.b], [p.b, p.e], [p.e, p.c], [p.d, p.e], [p.a, q.b], [q.b, p.c], [p.d, q.b], [p.e, q.b], [p.d, q.e]);
  }
  for (let k = 1; k < 5; k++) for (let i = 9; i < N - 9; i++) thin.push([surf(i, part(k / 5)(i), 1.1), surf(i + 1, part(k / 5)(i + 1), 1.1)]);
  // Great curved ribs behind the upper stands, with two arms each that reach for the truss.
  for (let i = 12; i <= N - 12; i += 3) {
    const a = part(0.18)(i);
    let b = part(0.66)(i);
    // Beside the long stands they come down behind the last row.
    const mid = surf(i, b);
    const beside = Math.abs(mid.z) < 62;
    if (beside) {
      const [tier, top] = mid.x > 0 ? [HIGH.E, topEast(MID.E + mid.z)] : [HIGH.W, topWest(MID.W - mid.z)];
      while (b < 0.97 && Math.abs(surf(i, b).x) < X0 + tier.off + top * tier.tread + 1.5) b += 0.01;
    }
    const foot = surf(i, b, 0).setY(DECK);
    const list = Array.from({ length: 6 }, (_, k) => surf(i, lerp(b, a, k / 5), 1.5));
    beams.push([foot, list[0]]);
    for (let k = 1; k < 6; k++) beams.push([list[k - 1], list[k]]);
    for (const s of [-1, 1]) { const j = THREE.MathUtils.clamp(i + s, GLASS[0], GLASS[1]); ribs.push([beside ? foot.clone().lerp(list[0], 0.94) : surf(i, part(0.5)(i), 0).setY(lerp(DECK, list[2].y, 0.62)), node(j).e]); }
  }
  // White struts zigzag from the glass houses up to the truss of the visors, which shows below.
  const props = [];
  for (const side of [0, 1]) {
    const at = (i, v, d) => surf(side ? N - i : i, v, d);
    const zig = [at(1, 0.2, 1.4), at(2, 0.16, 1).setY(DECK), at(5, 0.2, 1.4), at(6, 0.42, 1).setY(DECK), at(8, 0.22, 1.4), at(9, 0.5, 1).setY(DECK), at(11, 0.3, 1.6)];
    zig.slice(1).forEach((p, k) => props.push([zig[k], p]));
    for (let i = 0; i < GLASS[0]; i++) {
      const [p, q] = [at(i, 0.04, 1.2), at(i + 1, 0.04, 1.2)];
      const [r, s] = [at(i, 0.2, 2.6), at(i + 1, 0.2, 2.6)];
      thick.push([p, q], [r, s]);
      thin.push([p, r], [p, s], [r, at(i, 0.45, 1.3)], [s, at(i, 0.45, 1.3)]);
    }
  }
  // The catwalk: a white floor with rails, hung from the truss.
  const walk = [];
  const path = (i, d, y) => { const p = surf(i, at14(i) * d, 0); p.y = p.y - 6.6 + y; return p; };
  for (let i = GLASS[0] + 3; i < GLASS[1] - 3; i++) {
    walk.push([path(i, 0.62, 0), path(i + 1, 0.62, 0), path(i + 1, 0.74, 0), path(i, 0.74, 0)], [path(i, 0.62, -0.35), path(i + 1, 0.62, -0.35), path(i + 1, 0.62, 0.05), path(i, 0.62, 0.05)]);
    for (const d of [0.62, 0.74]) { for (const h of [0.55, 1.1]) white.push([path(i, d, h), path(i + 1, d, h)]); white.push([path(i, d, 0), path(i, d, 1.1)]); }
    white.push([path(i, 0.68, 0), node(i).e]);
  }

  // Floodlights in groups along the catwalk.
  const lamps = [];
  for (const side of [1, -1]) for (const [x, z] of [[48, -28], [48, -8], [48, 12], [48, 30], [44, 48], [37, 60], [0, 70]]) {
    let best = 0;
    for (let i = GLASS[0]; i < GLASS[1]; i++) if (Math.hypot(inner[i].x - side * x, inner[i].z - z) < Math.hypot(inner[best].x - side * x, inner[best].z - z)) best = i;
    const [p, q] = [surf(best, at14(best) * 0.3, 4.1), surf(best + 1, at14(best + 1) * 0.3, 4.1)];
    const run = q.clone().sub(p).setY(0).normalize();
    // Over the middle of the south hangs a single small one.
    for (let k = 0; k < (x ? 8 : 1); k++) { const spot = p.clone().addScaledVector(run, (k % 4) * 1.15 - 1.7).add(V(0, Math.floor(k / 4) * -0.85, 0)); lamps.push({ position: spot, t: Math.atan2(spot.z, spot.x), bank: (side > 0 ? 2 : 0) + Number(z > 2) }); }
  }
  const steel = new THREE.MeshLambertMaterial({ color: '#A5ACB4' });
  const pale = new THREE.MeshLambertMaterial({ color: '#E4E7EA', ...both });
  const frame = [new THREE.Mesh(sheets(rim), edging), new THREE.Mesh(sheets(walk), pale), tubes(thick, 0.17, steel), tubes(thin, 0.085, steel), tubes(beams, 0.48, steel), tubes(ribs, 0.24, steel), tubes(props, 0.42, pale), tubes(white, 0.045, pale)];
  frame[4].castShadow = true;
  return { covers: [cover, lining, glass], frame, lamps, skin: [metal, edging, glass.material], hang: (x, z) => inner.reduce((p, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(p.x - x, p.z - z) ? q : p)).clone() };
}
