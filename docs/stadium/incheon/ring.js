// The line that the stands of 인천축구전용경기장 follow: four straight sides joined by round
// corners. `s` runs in metres along the front line, clockwise from the middle of the east, and
// `off` is how far behind it something lies. Front lines and heights were measured on photos of
// 2026 with the lines of the pitch as a ruler.
import * as THREE from '../three.js';

export const [X0, Z0, R] = [42, 62, 14];
const [HE, HS] = [Z0 - R, X0 - R];
const ARC = (R * Math.PI) / 2;
// Straight pieces have the normal [x, z]; corners turn on from the one before.
const PIECES = [[HE, 0], [ARC, 0, 1], [2 * HS, 1], [ARC, 1, 1], [2 * HE, 2], [ARC, 2, 1], [2 * HS, 3], [ARC, 3, 1], [HE, 4]];
export const LONG = PIECES.reduce((sum, [n]) => sum + n, 0);
export const MID = { E: 0, S: LONG / 4, W: LONG / 2, N: (LONG * 3) / 4 };
const JOINTS = PIECES.reduce((list, [n]) => [...list, list.at(-1) + n], [0]);
const wrap = (s) => ((s % LONG) + LONG) % LONG;

// The way out of the ground at `s`: its angle, and the front line there.
function frame(s) {
  let k = wrap(s);
  const i = PIECES.findIndex(([n]) => { if (k <= n) return true; k -= n; return false; });
  const [, quarter, bend] = PIECES[i];
  const a = (quarter + (bend ? k / ARC : 0)) * (Math.PI / 2);
  const [nx, nz] = [Math.cos(a), Math.sin(a)];
  if (bend) { const [cx, cz] = [[HS, HE], [-HS, HE], [-HS, -HE], [HS, -HE]][quarter]; return [cx + nx * R, cz + nz * R, nx, nz]; }
  const m = i ? k - PIECES[i][0] / 2 : k;
  const at = i === PIECES.length - 1 ? k - HE : m;
  const [px, pz] = [[X0, 0], [0, Z0], [-X0, 0], [0, -Z0], [X0, 0]][quarter];
  return [px - nz * at, pz + nx * at, nx, nz];
}
export function spot(s, off, y = 0, out = new THREE.Vector3()) {
  const [x, z, nx, nz] = frame(s);
  return out.set(x + nx * off, y, z + nz * off);
}
// The turn that makes +z look at the pitch.
export const turnOf = (s) => { const [, , nx, nz] = frame(s); return Math.atan2(-nx, -nz); };

// Corners grow longer toward the back: metres from the start of the line, `off` metres behind it.
function run(s, off) {
  const turns = Math.floor(s / LONG);
  let k = s - turns * LONG;
  let sum = turns * (LONG + 2 * Math.PI * off);
  for (const [n, , bend] of PIECES) { const part = Math.min(k, n); sum += bend ? (part * (R + off)) / R : part; k -= part; if (k <= 0) break; }
  return sum;
}
export const reach = (s0, s1, off) => run(s1, off) - run(s0, off);
// The place `m` metres on from s0, `off` metres behind the front line.
export function along(s0, m, off) {
  let [a, b] = m < 0 ? [s0 + m, s0] : [s0, s0 + m];
  for (let i = 0; i < 24; i++) { const mid = (a + b) / 2; if (reach(s0, mid, off) < m) a = mid; else b = mid; }
  return (a + b) / 2;
}

// Where a sheet from s0 to s1 has to be cut so that it follows the corners.
export function cuts(s0, s1) {
  const list = [s0];
  for (let t = Math.floor(s0 / LONG); t <= Math.floor(s1 / LONG); t++) PIECES.forEach(([n, , bend], i) => {
    const from = JOINTS[i] + t * LONG;
    for (let k = 0; k <= (bend ? 9 : 1); k++) { const s = from + (k * n) / (bend ? 9 : 1); if (s > list.at(-1) + 1e-6 && s < s1 - 1e-6) list.push(s); }
  });
  return [...list, s1];
}
// Four-cornered sheets [a, b, c, d, shade], with a picture that repeats every 8 metres.
export function sheets(list) {
  const [position, uv, color, index] = [[], [], [], []];
  list.forEach(([a, b, c, d, shade = 1], i) => {
    const [wide, high] = [a.distanceTo(b) / 8, b.distanceTo(c) / 8];
    const from = (a.x + a.z) / 8;
    [a, b, c, d].forEach((p, k) => {
      position.push(p.x, p.y, p.z);
      uv.push(from + (k % 3 ? wide : 0), k > 1 ? high : 0);
      color.push(shade, shade, shade);
    });
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
// The sheets between neighbouring points [off, y, shade] of a profile, from s0 to s1.
export function band(profile, s0, s1) {
  const at = cuts(s0, s1);
  return profile.slice(1).flatMap(([off, y, shade], i) => {
    const [o, h] = profile[i];
    return at.slice(1).map((b, k) => [spot(at[k], o, h), spot(b, o, h), spot(b, off, y), spot(at[k], off, y), shade]);
  });
}
// A picture stretched once along a strip from s0 to s1, readable from the pitch.
export function strip(s0, s1, off, y0, y1, repeat = 1, lean = 0) {
  const g = sheets(band([[off, y0], [off + lean, y1]], s0, s1));
  const at = cuts(s0, s1);
  const long = reach(s0, s1, off);
  at.slice(1).forEach((b, k) => { const [u, v] = [at[k], b].map((s) => (reach(s0, s, off) / long) * repeat); [[u, 0], [v, 0], [v, 1], [u, 1]].forEach(([p, q], j) => g.attributes.uv.setXY(k * 4 + j, p, q)); });
  return g;
}
