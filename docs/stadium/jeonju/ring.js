// The line that the stands of 전주월드컵경기장 follow: four straight stands and four short
// sides across the corners. Sides are numbered clockwise from the east, 45° each, so even
// ones are the stands. Everything is laid out in metres along a side, clockwise from its
// middle, and metres behind its front line.
import * as THREE from '../three.js';

export const SIDE = { E: 0, S: 2, W: 4, N: 6 };
// Front line of the seats, half the straight part of the long and of the short sides.
export const [X0, Z0] = [44, 61.6];
const [ZE, XN] = [51, 33.4];
// The walkway behind the lower stand is level with the square outside.
export const GROUND = 8.1;
const BEND = Math.tan(Math.PI / 8);
const OUT = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);
const MID = OUT.map(([x, z], i) => (i % 2 ? [(Math.sign(x) * (X0 + XN)) / 2, (Math.sign(z) * (ZE + Z0)) / 2] : [Math.round(x) * X0, Math.round(z) * Z0]));

// Half the length of a side, `off` metres behind its front line.
export const half = (side, off) => (side % 2 ? (X0 - XN) / Math.SQRT2 : side % 4 ? XN : ZE) + BEND * off;
export function spot(side, m, off, y = 0, out = new THREE.Vector3()) {
  const [nx, nz] = OUT[side];
  const [x, z] = MID[side];
  return out.set(x + nx * off - nz * m, y, z + nz * off + nx * m);
}
// The turn that makes +z look at the pitch.
export const turnOf = (side) => Math.atan2(-OUT[side][0], -OUT[side][1]);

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
// The sheets between neighbouring points [off, y, shade] of a profile, from m0 to m1. The
// ends may be functions of the distance behind the front line.
export function band(side, profile, m0, m1) {
  const [from, to] = [m0, m1].map((m) => (typeof m === 'function' ? m : () => m));
  return profile.slice(1).map(([off, y, shade], i) => {
    const [o, h] = profile[i];
    return [spot(side, from(o), o, h), spot(side, to(o), o, h), spot(side, to(off), off, y), spot(side, from(off), off, y), shade];
  });
}
// All the way round, or on some sides only.
export const round = (profile, sides = [0, 1, 2, 3, 4, 5, 6, 7]) => sides.flatMap((side) => band(side, profile, (off) => -half(side, off), (off) => half(side, off)));
