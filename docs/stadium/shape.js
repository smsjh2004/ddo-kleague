// Measurements and mesh helpers shared by the stadium and what stands around it.
// x is east, z is south, y is up. Everything around the pitch is laid out along one
// line around it: at(t, off) is the point `off` metres outside it at angle t
// (0 east, 90° south, 180° west, 270° north). Every stadium has its own line.
import * as THREE from './three.js';

export const DEG = Math.PI / 180;
const { lerp } = THREE.MathUtils;

// The line around one pitch. `at(t, off, y, out)` is a point on it and `facing(t)` the
// rotation that turns +z toward the pitch. `mean` is its middle radius in metres.
export function ringOf(at, facing, mean) {
  // A sheet swept along the ring. profile(t) lists [off, y, shade] points; each pair
  // of neighbours becomes a strip with its own normals, so steps keep hard edges.
  // The ends may be angles, or functions of the offset for a slanted end.
  function sweep(profile, t0, t1, segments, { smooth = false, flip = false, metres = false } = {}) {
    const from0 = typeof t0 === 'function' ? t0 : () => t0;
    const to0 = typeof t1 === 'function' ? t1 : () => t1;
    const first = profile(from0(0));
    const count = first.length;
    const position = [];
    const uv = [];
    const color = [];
    const index = [];
    const p = new THREE.Vector3();
    const run = [0];
    for (let i = 1; i < count; i++) run.push(run[i - 1] + Math.hypot(first[i][0] - first[i - 1][0], first[i][1] - first[i - 1][1]));
    const strips = smooth ? [[0, count - 1]] : Array.from({ length: count - 1 }, (_, i) => [i, i + 1]);
    for (const [from, to] of strips) {
      const start = position.length / 3;
      const width = to - from + 1;
      for (let s = 0; s <= segments; s++) {
        const pts = profile(lerp(from0(0), to0(0), s / segments));
        for (let i = from; i <= to; i++) {
          const t = lerp(from0(pts[i][0]), to0(pts[i][0]), s / segments);
          at(t, pts[i][0], pts[i][1], p);
          position.push(p.x, p.y, p.z);
          if (metres) uv.push((t * mean) / 8, run[i] / 8);
          else uv.push(s / segments, (i - from) / (width - 1));
          const shade = pts[i][2] ?? 1;
          color.push(shade, shade, shade);
        }
      }
      for (let s = 0; s < segments; s++) {
        for (let i = 0; i < width - 1; i++) {
          const a = start + s * width + i;
          const b = a + width;
          if (flip) index.push(a, b, a + 1, a + 1, b, b + 1);
          else index.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  return { at, facing, sweep };
}

// Pictures with words are painted again once the typeface is there. Its style sheet comes
// after the page, so the page does not wait for it.
const link = document.getElementById('type');
const sheet = new Promise((done) => { if (!link || link.media === 'all') done(); else link.addEventListener('load', done); });
export const typeface = (text) => sheet.then(() => document.fonts.load('700 90px "IBM Plex Sans KR"', text));

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  // The graphics card has its own copy of a large picture, so this one can go.
  if (w * h >= 2048 * 2048) map.onUpdate = () => { c.width = c.height = 1; map.onUpdate = null; };
  return map;
}

// Whatever is smaller than a point of the screen flickers as the view moves, so it changes
// with its distance. `tall` is the height of the screen in points; `grain` tells how many
// metres one point covers there.
export const tall = { value: 1000 };
export const GRAIN = `uniform float tall;
float grain(vec3 p) {
  vec4 at = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  return 2.0 * max(-at.z, 0.0) / (projectionMatrix[1][1] * tall);
}
`;
// Bars and ropes never get thinner than a point, but fade instead.
function wire(material) {
  const m = material.clone();
  // Whoever changes the colour of the first changes both.
  m.color = material.color;
  m.transparent = true;
  m.depthWrite = false;
  m.userData.fades = true;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.tall = tall;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GRAIN}varying float vThin;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float wide = max(1.0, 0.55 * grain(vec3(0.0, position.y, 0.0)) / length(position.xz));
  transformed.xz *= wide;
  vThin = 1.0 / wide;`);
    shader.fragmentShader = `varying float vThin;\n${shader.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vThin;');
  };
  return m;
}
// Leaves out the faces that look down, for things only seen from above.
export function topOnly(g) {
  const p = g.attributes.position;
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  const keep = [];
  for (let i = 0; i < p.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k));
    if (b.sub(a).cross(c.sub(a)).normalize().y > -0.45) keep.push(i, i + 1, i + 2);
  }
  const top = new THREE.BufferGeometry();
  for (const [name, { array, itemSize: n }] of Object.entries(g.attributes)) top.setAttribute(name, new THREE.Float32BufferAttribute(keep.flatMap((i) => [...array.subarray(i * n, i * n + n)]), n));
  return top;
}

export function tubes(pairs, radius, material) {
  const g = new THREE.CylinderGeometry(radius, radius, 1, 6, 1, true);
  const thin = radius <= 0.1;
  const mesh = new THREE.InstancedMesh(g, thin ? wire(material) : material, pairs.length);
  // Drawn after the shadows on the pitch, which would otherwise lie on it.
  if (thin) mesh.renderOrder = 1.5;
  const up = new THREE.Vector3(0, 1, 0);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const dir = new THREE.Vector3();
  pairs.forEach(([a, b], i) => {
    dir.subVectors(b, a);
    const len = dir.length();
    q.setFromUnitVectors(up, dir.divideScalar(len));
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, len, 1)));
  });
  return mesh;
}

// Whether a spot lies inside an outline. Most lie outside the box around it, which is
// quickly told.
const boxes = new WeakMap();
export function within(poly, x, z) {
  let box = boxes.get(poly);
  if (!box) {
    box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [a, b] of poly) box = [Math.min(box[0], a), Math.min(box[1], b), Math.max(box[2], a), Math.max(box[3], b)];
    boxes.set(poly, box);
  }
  if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) return false;
  let on = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) on = !on;
  }
  return on;
}
