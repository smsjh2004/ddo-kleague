// The line that the stands of 대구iM뱅크PARK follow: four straight stands, joined across the
// two eastern corners. Sides are numbered clockwise from the east, 45° each, so even ones are
// the stands. Everything is laid out in metres along a side, clockwise from its middle, and
// metres behind its front line, which lies about seven metres from the pitch.
import * as THREE from '../three.js';

export const SIDE = { E: 0, S: 2, W: 4, N: 6 };
export const [X0, Z0] = [40.3, 60.2];
const [ZE, XN] = [50.7, 30.8];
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

// Roof and outer wall go round the ground in one closed line with round corners. `u` counts
// STEPS once round, clockwise from the middle of the east.
const RUNS = [['E', 8], ['', 6], ['S', 11], ['', 6], ['W', 16], ['', 6], ['N', 11], ['', 6], ['E', 8]];
export const STEPS = RUNS.reduce((sum, [, n]) => sum + n, 0);
export function loop(u, off, y = 0, out = new THREE.Vector3()) {
  let k = ((u % STEPS) + STEPS) % STEPS;
  let run = 0;
  while (k > RUNS[run][1]) { k -= RUNS[run][1]; run += 1; }
  const f = k / RUNS[run][1];
  const r = 15 + off * 0.6;
  const [x, z] = [X0 + off - r, Z0 + off - r];
  if (run % 2) {
    const a = ((run - 1) / 2 + f) * (Math.PI / 2);
    const [sx, sz] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][(run - 1) / 2];
    return out.set(sx * x + Math.cos(a) * r, y, sz * z + Math.sin(a) * r);
  }
  const [a, b] = [[[x + r, 0], [x + r, z]], [[x, z + r], [-x, z + r]], [[-x - r, z], [-x - r, -z]], [[-x, -z - r], [x, -z - r]], [[x + r, -z], [x + r, 0]]][run / 2];
  return out.set(a[0] + (b[0] - a[0]) * f, y, a[1] + (b[1] - a[1]) * f);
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
// The sheets between neighbouring points [off, y, shade] of a profile, from m0 to m1. The
// ends may be functions of the distance behind the front line.
export function band(side, profile, m0, m1) {
  const [from, to] = [m0, m1].map((m) => (typeof m === 'function' ? m : () => m));
  return profile.slice(1).map(([off, y, shade], i) => {
    const [o, h] = profile[i];
    return [spot(side, from(o), o, h), spot(side, to(o), o, h), spot(side, to(off), off, y), spot(side, from(off), off, y), shade];
  });
}
