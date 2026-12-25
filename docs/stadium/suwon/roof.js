// The two wings. Their plan is the one on the street map (OpenStreetMap), moved 3 m to undo
// the lean of its aerial picture. Heights are estimates from photos: the west wing is higher.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { lampHeads } from '../lights.js';
import { at } from './ring.js';
import { GROUND } from './outside.js';

const { lerp } = THREE.MathUtils;
// The edge over the pitch and the outer one, both from north to south.
const WINGS = [
  {
    side: -1, front: [41.6, 9], back: [27.1, 3], clear: [-62, 78],
    inner: [[-45.8, -145.9], [-49.6, -129.2], [-52.8, -116], [-55.5, -104.2], [-59.2, -88.1], [-45.4, -62.7], [-50.6, -40.3], [-52.9, -22.3], [-53.1, -0.7], [-51.6, 23.5], [-44.7, 60.4], [-56.4, 81.4], [-52, 107.8], [-49.4, 119.8], [-46.3, 132.1], [-41.9, 146.4]],
    outer: [[-75.7, -161.2], [-82.9, -149.6], [-92.7, -133], [-100.3, -115.1], [-106.7, -95.3], [-111.3, -74.8], [-114.2, -58], [-117.2, -35.7], [-118.4, -16.4], [-118.3, 6.4], [-117.2, 27.2], [-114.8, 47.5], [-111.4, 65.5], [-106.7, 82.8], [-100.1, 102.6], [-93, 121.3], [-82.9, 142.1], [-72.2, 162.1]],
  },
  {
    side: 1, front: [34, 4], back: [28, 1.5],
    inner: [[37.9, -64.2], [43.2, -47.3], [44.7, -24.4], [46.1, 0], [45.4, 21.3], [44.3, 40.4], [41.5, 57]],
    outer: [[75, -94.5], [80.5, -84.4], [87.3, -70.1], [90.2, -59.7], [94.1, -46.1], [96.6, -30.3], [98.3, -8.4], [98.3, 9.7], [97.3, 24.9], [94.8, 39.8], [92.4, 56.7], [89.8, 68.6], [86.5, 82.7], [81.2, 95]],
  },
];
const SHIFT = 3;
// A point on a chain, by its share of the length.
function along(list) {
  const run = [0];
  for (let i = 1; i < list.length; i++) run.push(run[i - 1] + Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]));
  return (v) => {
    const want = v * run.at(-1);
    let i = 0;
    while (i < run.length - 2 && run[i + 1] < want) i++;
    const u = (want - run[i]) / (run[i + 1] - run[i]);
    return [0, 1].map((n) => lerp(list[i][n], list[i + 1][n], u));
  };
}
// Where the back of the west or east stand is at a given z.
function backAt(side, z, off) {
  let [lo, hi] = [-1.3, 1.3];
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (at(mid, off).z < z) lo = mid; else hi = mid; }
  return at(side > 0 ? lo : Math.PI - lo, off);
}
const [LONG, WIDE] = [120, 26];

export function buildRoof(tops) {
  const roof = new THREE.Group();
  const [top, low, glass, lip] = [[], [], [], []];
  const glassUv = [];
  const [thick, thin] = [[], []];
  const lamps = [];
  for (const { side, front, back, inner, outer, clear } of WINGS) {
    const [off, seatTop] = tops[side < 0 ? 'W' : 'E'];
    const [edge, rear] = [along(inner), along(outer)];
    // u runs from the pitch outwards, v from north to south.
    const spot = (u, v, drop = 0) => {
      const [[ax, az], [bx, bz]] = [edge(v), rear(v)];
      const k = (2 * v - 1) ** 2;
      const y = lerp(front[0] - front[1] * k, back[0] - back[1] * k, u) + 4 * u * (1 - u) * (5 - 2 * k);
      return new THREE.Vector3(lerp(ax, bx, u) + SHIFT, y - drop, lerp(az, bz, u));
    };
    // The sheet is thin at its edges.
    const deep = (u, v) => 0.35 + 1.1 * Math.min(1, 6 * Math.min(u, 1 - u)) * Math.min(1, 20 * Math.min(v, 1 - v));
    const seen = (u, v) => { if (!clear || u > 0.24) return false; const [, z] = edge(v); return z > clear[0] && z < clear[1]; };
    const quad = (list, a, b, c, d) => list.push(a, b, c, a, c, d);
    for (let j = 0; j < LONG; j++) {
      for (let i = 0; i < WIDE; i++) {
        const [u0, u1, v0, v1] = [i / WIDE, (i + 1) / WIDE, j / LONG, (j + 1) / LONG];
        const ring = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]];
        const loop = side < 0 ? ring : [...ring].reverse();
        if (seen((u0 + u1) / 2, (v0 + v1) / 2)) {
          quad(glass, ...loop.map(([u, v]) => spot(u, v, 0.3)));
          for (const n of [0, 1, 2, 0, 2, 3]) { const p = spot(...loop[n]); glassUv.push(p.x / 2, p.z / 2); }
        } else {
          quad(top, ...loop.map(([u, v]) => spot(u, v)));
          quad(low, ...loop.map(([u, v]) => spot(u, v, deep(u, v))).reverse());
        }
      }
    }
    const rim = [...Array.from({ length: LONG }, (_, j) => [[0, j / LONG], [0, (j + 1) / LONG]]), ...Array.from({ length: LONG }, (_, j) => [[1, j / LONG], [1, (j + 1) / LONG]]),
      ...[0, 1].flatMap((v) => Array.from({ length: WIDE }, (_, i) => [[i / WIDE, v], [(i + 1) / WIDE, v]]))];
    for (const [a, b] of rim) quad(lip, spot(...a, -0.12), spot(...b, -0.12), spot(...b, 0.95), spot(...a, 0.95));

    // Trusses from the back of the stand out over the pitch, tied together lengthwise.
    let before = null;
    const n = side < 0 ? 27 : 17;
    for (let i = 0; i <= n; i++) {
      const v = 0.015 + (0.97 * i) / n;
      const chord = [[0.01, 1], [0.12, 2.7], [0.26, 4], [0.42, 4.6], [0.6, 4.2], [0.8, 2.8], [0.98, 1.2]].map(([u, d]) => spot(u, v, d));
      for (let k = 1; k < chord.length; k++) thick.push([chord[k - 1], chord[k]]);
      const upper = [0.01, 0.06, 0.19, 0.34, 0.51, 0.7, 0.89, 0.98].map((u) => spot(u, v, 0.8));
      for (let k = 0; k < chord.length; k++) thin.push([chord[k], upper[k]], [chord[k], upper[k + 1]]);
      for (let k = 1; k < upper.length; k++) thin.push([upper[k - 1], upper[k]]);
      before?.forEach((p, k) => { if (k % 2 === 0 || k === 1) thin.push([p, chord[k]]); });
      before = chord;
      // Props stand on the back of the upper stand, or on the ground beyond its ends.
      const prop = spot(0.6, v, 4.2);
      const foot = Math.abs(prop.z) < 70 ? backAt(side, prop.z, off + 0.7).setY(seatTop) : prop.clone().setY(GROUND);
      thick.push([foot, prop]);
      const last = spot(0.86, v, 2.4);
      thick.push([new THREE.Vector3(last.x, GROUND, last.z), last]);
    }
    // Six clusters of lamps hang under the edge of each wing.
    for (let c = 0; c < 6; c++) {
      const want = -50 + c * 20;
      let v = 0;
      while (v < 1 && edge(v)[1] < want) v += 0.001;
      for (let i = 0; i < 20; i++) {
        const [across, down] = [Math.floor(i / 2) - 4.5, (i % 4 === 0 || i % 4 === 3) ? 0 : 1];
        const position = spot(0.03 + down * 0.014, v + (across * 1.15) / (side < 0 ? 300 : 130), 1.7 + down * 0.15);
        lamps.push({ position, t: side < 0 ? Math.PI : 0, bank: (side > 0 ? 2 : 0) + (want > 0 ? 1 : 0) });
      }
    }
  }
  const mesh = (points, material, uv) => {
    const g = new THREE.BufferGeometry().setFromPoints(points);
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    roof.add(m);
    return m;
  };
  const both = { side: THREE.DoubleSide };
  const white = new THREE.MeshStandardMaterial({ color: '#E9ECEC', roughness: 0.6, metalness: 0.05, ...both });
  const edging = new THREE.MeshLambertMaterial({ color: '#B4BBC0', ...both });
  const sheet = mesh(top, white);
  sheet.castShadow = true;
  const lining = mesh(low, new THREE.MeshLambertMaterial({ color: '#7C848B', ...both }));
  // Milky panes in a square frame let the daylight through over the west stand.
  const lattice = canvas(64, 64, (c) => {
    c.clearRect(0, 0, 64, 64);
    c.fillStyle = 'rgba(214,224,226,.5)';
    c.fillRect(0, 0, 64, 64);
    c.strokeStyle = '#8D969C';
    c.lineWidth = 7;
    c.strokeRect(0, 0, 64, 64);
  });
  lattice.wrapS = lattice.wrapT = THREE.RepeatWrapping;
  const panes = mesh(glass, new THREE.MeshLambertMaterial({ map: lattice, transparent: true, depthWrite: false, ...both }), glassUv);
  panes.castShadow = true;
  sheet.add(new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(lip), edging));
  sheet.children[0].geometry.computeVertexNormals();
  const steel = new THREE.MeshLambertMaterial({ color: '#9BA3A9' });
  roof.add(tubes(thick, 0.24, steel), tubes(thin, 0.1, steel));
  const { bulbs, glow } = lampHeads(lamps);
  roof.add(bulbs, glow);
  return { roof, covers: [sheet, lining, panes], lamps, bulbs, glow, silver: [white, edging] };
}
