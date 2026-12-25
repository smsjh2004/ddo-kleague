// The line that the stands of 화성종합경기타운 follow, an ellipse, and the edge of its roof.
import * as THREE from '../three.js';
import { DEG, ringOf } from '../shape.js';

export const A = 58;
export const B = 98;
const { clamp } = THREE.MathUtils;

function point(t, off, y = 0, out = new THREE.Vector3()) {
  const nx = B * Math.cos(t);
  const nz = A * Math.sin(t);
  const len = Math.hypot(nx, nz);
  return out.set(A * Math.cos(t) + (off * nx) / len, y, B * Math.sin(t) + (off * nz) / len);
}
const turn = (t) => Math.atan2(-B * Math.cos(t), -A * Math.sin(t));
export const { at, facing, sweep } = ringOf(point, turn, 84);

// Roof outline, read off the aerial photo: a horseshoe open to the south, wide
// over the two main stands, thin behind the north end, pointed at the west tip
// and blunt at the east one. [degrees, inner edge, outer edge, height]
const ROOF = [
  [128, 21, 43, 26], [134, 18, 43, 28], [141, 13, 43, 30], [160, 9, 43, 32], [180, 8, 43, 33], [200, 9, 43, 31],
  [219, 12, 42, 28], [245, 13, 36, 25], [270, 14, 34, 24], [295, 13, 36, 25], [321, 11, 43, 28], [340, 8, 45, 31],
  [360, 7, 46, 33], [380, 7, 46, 32], [394, 9, 46, 30], [405, 14, 45, 28], [413, 20, 44, 26],
];
export function roofAt(t) {
  const d = clamp(t / DEG, ROOF[0][0], ROOF[ROOF.length - 1][0]);
  let i = 0;
  while (i < ROOF.length - 2 && d > ROOF[i + 1][0]) i++;
  const [p0, p1, p2, p3] = [ROOF[Math.max(0, i - 1)], ROOF[i], ROOF[i + 1], ROOF[Math.min(ROOF.length - 1, i + 2)]];
  const u = (d - p1[0]) / (p2[0] - p1[0]);
  const at3 = (k) => {
    const span = p2[0] - p1[0];
    const m1 = ((p2[k] - p0[k]) / (p2[0] - p0[0] || 1)) * span;
    const m2 = ((p3[k] - p1[k]) / (p3[0] - p1[0] || 1)) * span;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * p2[k] + (u3 - u2) * m2;
  };
  return { ri: at3(1), ro: at3(2), h: at3(3) };
}
