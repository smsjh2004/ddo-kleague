// The lines that the stands of 문수축구경기장 follow: a rectangle with round corners. Places are
// counted in bays, clockwise from the middle of the east: 64 bays, one to every mast of the
// roof. Ten lie along each long side, six along each end and eight round every corner. The
// lower stand has tighter corners than what stands above it, so there are two such lines.
import * as THREE from '../three.js';

const TURN = Math.PI / 16;
// First bay, last bay, and where the corner turns.
const PARTS = [[-5, 5], [5, 13], [13, 19], [19, 27], [27, 37], [37, 45], [45, 51], [51, 59]];

// Half the straight part of both sides, and how far the front line lies beyond it.
function line(cx, cz, r) {
  const partOf = (u) => { const w = (((u + 5) % 64) + 64) % 64 - 5; const k = PARTS.findIndex(([, b]) => w < b); return [w, k < 0 ? 7 : k]; };
  const spot = (u, off, y = 0, out = new THREE.Vector3()) => {
    const [w, k] = partOf(u);
    const [a, b] = PARTS[k];
    const d = r + off;
    if (k % 2) {
      const t = (w - a) * TURN + (k - 1) * (Math.PI / 4);
      const [x, z] = [[cx, cz], [-cx, cz], [-cx, -cz], [cx, -cz]][(k - 1) / 2];
      return out.set(x + Math.cos(t) * d, y, z + Math.sin(t) * d);
    }
    const s = ((w - a) / (b - a)) * 2 - 1;
    return [() => out.set(cx + d, y, s * cz), () => out.set(-s * cx, y, cz + d), () => out.set(-cx - d, y, -s * cz), () => out.set(s * cx, y, -cz - d)][k / 2]();
  };
  // The turn that makes +z look at the pitch.
  const turnOf = (u) => { const [w, k] = partOf(u); const t = k % 2 ? (w - PARTS[k][0]) * TURN + (k - 1) * (Math.PI / 4) : k * (Math.PI / 4); return Math.atan2(-Math.cos(t), -Math.sin(t)); };
  const long = (k, off) => (k % 2 ? ((r + off) * Math.PI) / 2 : k % 4 ? 2 * cx : 2 * cz);
  // Metres along the line from bay -5, `off` metres behind it, and back.
  const metres = (u, off) => {
    const round = Math.floor((u + 5) / 64);
    const [w, k] = partOf(u);
    let sum = 0;
    for (let i = 0; i < 8; i++) { if (round) sum += round * long(i, off); if (i < k) sum += long(i, off); }
    return sum + ((w - PARTS[k][0]) / (PARTS[k][1] - PARTS[k][0])) * long(k, off);
  };
  const bayAt = (m, off) => {
    const all = PARTS.reduce((sum, _, i) => sum + long(i, off), 0);
    const round = Math.floor(m / all);
    let left = m - round * all;
    let k = 0;
    while (k < 7 && left > long(k, off)) { left -= long(k, off); k += 1; }
    return PARTS[k][0] + (left / long(k, off)) * (PARTS[k][1] - PARTS[k][0]) + round * 64;
  };
  // Between two places: cut where a corner begins or ends, and finely round the corners.
  const cuts = (a, b) => {
    const list = [a];
    for (let u = Math.floor(a * 2 + 1.001) / 2; u < b - 0.001; u += 0.5) if (partOf(u - 0.01)[1] % 2 || partOf(u + 0.01)[1] % 2) list.push(u);
    return [...list, b];
  };
  // The sheets between neighbouring points [off, y, shade] of a profile, from bay to bay. The
  // ends may be functions of the distance behind the line.
  const band = (profile, from, to) => {
    const [f, t] = [from, to].map((e) => (typeof e === 'function' ? e : () => e));
    return profile.slice(1).flatMap(([off, y, shade], i) => {
      const [o, h] = profile[i];
      const [near, back] = [cuts(f(o), t(o)), cuts(f(off), t(off))];
      const n = Math.max(near.length, back.length);
      const at = (list, j, a, b) => (list.length === n ? list[j] : THREE.MathUtils.lerp(a, b, j / (n - 1)));
      return Array.from({ length: n - 1 }, (_, j) => {
        const [a, b] = [j, j + 1].map((q) => at(near, q, f(o), t(o)));
        const [c, d] = [j, j + 1].map((q) => at(back, q, f(off), t(off)));
        return [spot(a, o, h), spot(b, o, h), spot(d, off, y), spot(c, off, y), shade];
      });
    });
  };
  return { spot, turnOf, metres, bayAt, band, cuts, shift: (u, off, by) => bayAt(metres(u, off) + by, off) };
}

// Where the front row of the lower stand lies in the east and in the south.
export const [X0, Z0] = [47.4, 66.4];
export const FOOT = line(37.8, 56.8, 9.6);
export const RING = line(32, 51, 15.4);
// The walkway behind the lower stand is level with the square outside.
export const GROUND = 6.9;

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
// The pieces of one bay: whole on the straight sides, in two round a corner.
export const cutsOf = (u) => RING.cuts(u, u + 1).slice(1).map((b, i, list) => [i ? list[i - 1] : u, b]);
