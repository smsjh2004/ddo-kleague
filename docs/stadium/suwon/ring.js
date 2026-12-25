// The line that the stands of 수원월드컵경기장 follow: a rectangle with bowed sides and round
// corners. Its size was measured against the pitch on an aerial photo.
import * as THREE from '../three.js';
import { ringOf } from '../shape.js';

const [A, B, POWER] = [45, 66, 4.5];
export const HALF = [A, B];
const STEPS = 700;

// One quarter from the east point to the south one, cut into equal steps: x, z and the
// direction away from the pitch. The other three are its mirror images.
const QUARTER = (() => {
  const fine = Array.from({ length: 12001 }, (_, i) => {
    const a = (i / 12000) * (Math.PI / 2);
    return [A * Math.cos(a) ** (2 / POWER), B * Math.sin(a) ** (2 / POWER)];
  });
  fine[12000][0] = 0;
  const walked = [0];
  for (let i = 1; i < fine.length; i++) walked.push(walked[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const total = walked.at(-1);
  let k = 0;
  const points = Array.from({ length: STEPS + 1 }, (_, i) => {
    const want = (i / STEPS) * total;
    while (k < fine.length - 2 && walked[k + 1] < want) k++;
    const u = (want - walked[k]) / (walked[k + 1] - walked[k] || 1);
    const [x, z] = [0, 1].map((n) => fine[k][n] + (fine[k + 1][n] - fine[k][n]) * u);
    const [nx, nz] = [(x / A) ** (POWER - 1) / A, (z / B) ** (POWER - 1) / B];
    const len = Math.hypot(nx, nz);
    return [x, z, nx / len, nz / len];
  });
  return { points, total };
})();

const found = [0, 0, 0, 0];
function find(t) {
  const turn = (((t / (Math.PI / 2)) % 4) + 4) % 4;
  const side = Math.floor(turn);
  const along = (side % 2 ? 1 - (turn - side) : turn - side) * STEPS;
  const i = Math.min(Math.floor(along), STEPS - 1);
  const [p, q] = [QUARTER.points[i], QUARTER.points[i + 1]];
  for (let n = 0; n < 4; n++) found[n] = p[n] + (q[n] - p[n]) * (along - i);
  const [sx, sz] = [side === 1 || side === 2 ? -1 : 1, side > 1 ? -1 : 1];
  found[0] *= sx; found[2] *= sx;
  found[1] *= sz; found[3] *= sz;
  return found;
}
function point(t, off, y = 0, out = new THREE.Vector3()) {
  const [x, z, nx, nz] = find(t);
  return out.set(x + nx * off, y, z + nz * off);
}
const turn = (t) => { const [, , nx, nz] = find(t); return Math.atan2(-nx, -nz); };
export const { at, facing, sweep } = ringOf(point, turn, (QUARTER.total * 2) / Math.PI);

// Angles by distance walked, `off` metres outside the line: marks(zone, m) lies m metres from
// the middle of a stand, clockwise seen from above. `quarter` is a quarter of the whole round.
export function walk(off) {
  const N = 4800;
  const list = [0];
  const [a, b] = [at(0, off), new THREE.Vector3()];
  for (let i = 1; i <= N; i++) { at((i / N) * 2 * Math.PI, off, 0, b); list.push(list[i - 1] + a.distanceTo(b)); a.copy(b); }
  const total = list[N];
  const quarter = total / 4;
  const angle = (zone, m) => {
    const raw = { E: 0, S: 1, W: 2, N: 3 }[zone] * quarter + m;
    const want = (raw + total) % total;
    let [lo, hi] = [0, N];
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (list[mid] <= want) lo = mid; else hi = mid; }
    const t = ((lo + (want - list[lo]) / (list[hi] - list[lo])) / N) * 2 * Math.PI;
    return raw < 0 ? t - 2 * Math.PI : raw >= total ? t + 2 * Math.PI : t;
  };
  return { quarter, angle };
}
