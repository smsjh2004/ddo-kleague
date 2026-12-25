// The line that the stands of 서울월드컵경기장 follow: an octagon with four long sides and
// four short ones across the corners. Sides are numbered clockwise from the east, 45° of
// `t` each, so even ones are the stands and odd ones the corners between them.
import * as THREE from '../three.js';
import { ringOf } from '../shape.js';

const { lerp } = THREE.MathUtils;
export const EIGHTH = Math.PI / 4;
// Front line of the seats. The corners of the octagon lie at (43, 57) and (38, 62).
export const [X0, Z0] = [43, 62];
const [ZE, XN] = [57, 38];
const BEND = Math.tan(Math.PI / 8);
const OUT = Array.from({ length: 8 }, (_, i) => [Math.cos(i * EIGHTH), Math.sin(i * EIGHTH)]);
const MID = OUT.map(([x, z], i) => (i % 2 ? [Math.sign(x) * (X0 + XN) / 2, Math.sign(z) * (ZE + Z0) / 2] : [Math.round(x) * X0, Math.round(z) * Z0]));
const HALF = (i) => (i % 2 ? (X0 - XN) / Math.SQRT2 : i % 4 ? XN : ZE);
// Aisles run square to the pitch this far from the middle of a side, then fan out to the bend.
const CORE = (i) => (i % 2 ? 0 : i % 4 ? 22 : 44.4);
const REF = 14;

export const sideOf = (t) => ((Math.round(t / EIGHTH) % 8) + 8) % 8;
// Half the length of a side, `off` metres behind its front line.
export const half = (side, off) => HALF(side) + BEND * off;
// The point `m` metres along a side, clockwise from its middle.
export function spot(side, m, off, y = 0, out = new THREE.Vector3()) {
  const [nx, nz] = OUT[side];
  const [x, z] = MID[side];
  return out.set(x + nx * off - nz * m, y, z + nz * off + nx * m);
}
// Between `t` and metres along the side, at a given distance behind the front line.
export function metres(side, u, off) {
  const [core, end, ref] = [CORE(side), half(side, off), half(side, REF)];
  const r = Math.abs(u) * ref;
  return Math.sign(u) * (r <= core ? r : lerp(core, end, (r - core) / (ref - core)));
}
export function angleAt(side, m, off) {
  const [core, end, ref] = [CORE(side), half(side, off), half(side, REF)];
  const r = Math.abs(m);
  const u = (r <= core ? r : core + ((r - core) / (end - core)) * (ref - core)) / ref;
  return side * EIGHTH + (Math.sign(m) * u * EIGHTH) / 2;
}
const point = (t, off, y = 0, out = new THREE.Vector3()) => {
  const i = Math.round(t / EIGHTH);
  const side = ((i % 8) + 8) % 8;
  return spot(side, metres(side, (t - i * EIGHTH) / (EIGHTH / 2), off), off, y, out);
};
export const turnOf = (side) => Math.atan2(-OUT[side][0], -OUT[side][1]);
export const { at, facing, sweep } = ringOf(point, (t) => turnOf(sideOf(t)), 175);

export function merge(parts) {
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    out.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap((g) => [...g.attributes[name].array]), size));
  }
  let start = 0;
  out.setIndex(parts.flatMap((g) => { const list = [...g.index.array].map((k) => k + start); start += g.attributes.position.count; return list; }));
  return out;
}
// A sheet along the ring that bends exactly at the corners of the octagon.
export function sheet(profile, t0 = 0, t1 = 2 * Math.PI, options = {}) {
  const cuts = [t0];
  for (let i = Math.floor(t0 / EIGHTH) - 1; (i + 0.5) * EIGHTH < t1 - 1e-6; i++) if ((i + 0.5) * EIGHTH > t0 + 1e-6) cuts.push((i + 0.5) * EIGHTH);
  cuts.push(t1);
  return merge(cuts.slice(1).map((end, i) => sweep(profile, cuts[i], end, 6, options)));
}
