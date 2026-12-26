// People: seated ones for the stands and benches, running ones for the pitch.
// A vertex colour is a tone of the instance colour, unless it is lifted: +2 is a
// tone of the person's trousers, +4 a colour of its own (eyes, shoes, a phone).
import * as THREE from './three.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);
const own = (hex) => { const c = new THREE.Color(hex); return [c.r + 4, c.g + 4, c.b + 4]; };
const trousers = (k) => [k + 2, k + 2, k + 2];

function paint(g, tone) {
  const flat = g.index ? g.toNonIndexed() : g;
  const v = flat.attributes.position;
  const color = [];
  for (let i = 0; i < v.count; i++) {
    const c = typeof tone === 'function' ? tone(v.getX(i), v.getY(i), v.getZ(i)) : tone;
    color.push(...(Array.isArray(c) ? c : [c, c, c]));
  }
  flat.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return flat;
}
function join(parts) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const lists = parts.map((q) => q.attributes[name].array);
    const all = new Float32Array(lists.reduce((n, list) => n + list.length, 0));
    lists.reduce((at, list) => { all.set(list, at); return at + list.length; }, 0);
    g.setAttribute(name, new THREE.Float32BufferAttribute(all, 3));
  }
  return g;
}

// Lambert that understands the lifted colours. `code` may move the vertices.
export function dress({ uniforms = {}, head = '', color = '', turn = '', move = '' } = {}) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${head}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
  vec3 cloth = vec3(0.028, 0.034, 0.055);
  if (color.r > 3.5) vColor.rgb = color.rgb - 4.0;
  ${color}
  if (color.r > 1.5 && color.r < 3.5) vColor.rgb = (color.rgb - 2.0) * cloth;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${turn}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${move}`);
  };
  material.customProgramCacheKey = () => `person ${head}${color}${turn}${move}`;
  return material;
}

// A closed skin through level rings: [height, half width, half depth, middle in z].
const between = (list, k) => {
  const i = Math.min(Math.floor(k), list.length - 2);
  const u = k - i;
  const [a, b, c, d] = [list[Math.max(i - 1, 0)], list[i], list[i + 1], list[Math.min(i + 2, list.length - 1)]];
  return b.map((_, n) => b[n] + 0.5 * u * (c[n] - a[n] + u * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + u * (3 * (b[n] - c[n]) + d[n] - a[n]))));
};
function loft(rings, levels, around, shape) {
  const position = [];
  const index = [];
  for (let r = 0; r <= levels; r++) {
    const [y, rx, rz, cz] = between(rings, (r / levels) * (rings.length - 1));
    for (let i = 0; i < around; i++) {
      const a = (i / around) * 2 * Math.PI;
      const [out, up] = shape ? shape(a, y) : [0, 0];
      position.push(Math.sin(a) * (Math.max(rx, 0.002) + out), y + up, Math.cos(a) * (Math.max(rz, 0.002) + out) + cz);
    }
  }
  for (let r = 0; r < levels; r++) {
    for (let i = 0; i < around; i++) {
      const [a, b] = [r * around + i, r * around + ((i + 1) % around)];
      index.push(a, b, a + around, b, b + around, a + around);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const HEAD = [
  [1.066, 0.012, 0.012, 0.012], [1.074, 0.04, 0.042, 0.006], [1.1, 0.066, 0.071, -0.013], [1.14, 0.08, 0.092, -0.028], [1.19, 0.089, 0.104, -0.037],
  [1.235, 0.092, 0.109, -0.041], [1.275, 0.086, 0.102, -0.043], [1.306, 0.066, 0.08, -0.044], [1.325, 0.036, 0.044, -0.045], [1.331, 0.003, 0.003, -0.045],
];
const kit = (fine) => ({
  limb(a, b, r, r2 = r) {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const long = p.distanceTo(q);
    const g = new THREE.CapsuleGeometry(r, long, fine ? 3 : 1, fine ? 10 : 5);
    const v = g.attributes.position;
    for (let i = 0; i < v.count; i++) { const k = lerp(1, r2 / r, clamp(v.getY(i) / long + 0.5, 0, 1)); v.setX(i, v.getX(i) * k); v.setZ(i, v.getZ(i) * k); }
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, q.clone().sub(p).normalize());
    return g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn).setPosition(p.lerp(q, 0.5)));
  },
  ball: (r, detail = fine) => new THREE.SphereGeometry(r, detail ? 10 : 5, detail ? 7 : 4),
  skin: (rings, shape) => loft(rings, fine ? 18 : 7, fine ? 24 : 9, shape),
  hand(p, side) {
    const parts = [paint(this.ball(0.036).scale(0.8, 0.62, 1.25).translate(...p), 1)];
    if (fine) parts.push(paint(this.ball(0.014, false).scale(0.9, 0.9, 2).translate(p[0] - side * 0.03, p[1] + 0.008, p[2] - 0.004), 0.97));
    return parts;
  },
  face() {
    const parts = [
      paint(this.skin([[1.0, 0.052, 0.054, -0.062], [1.05, 0.046, 0.05, -0.052], [1.12, 0.048, 0.056, -0.044]]), (x, y) => lerp(0.86, 0.7, clamp((y - 1.03) / 0.06, 0, 1))),
      // Warmer cheeks, shade under the chin.
      paint(this.skin(HEAD), (x, y, z) => { const k = lerp(0.82, 1, smoothstep(y, 1.07, 1.12)); const blush = z > 0.02 ? 0.09 * Math.exp(-((Math.abs(x) - 0.05) ** 2 + (y - 1.155) ** 2) / 0.0006) : 0; return [k, k * (1 - blush), k * (1 - blush)]; }),
    ];
    for (const s of [-1, 1]) {
      parts.push(paint(this.ball(0.0095, false).scale(0.85, 1.15, 0.45).translate(s * 0.034, 1.193, 0.0605), own('#1D1512')));
      if (!fine) continue;
      parts.push(
        paint(this.ball(0.024).scale(0.42, 1.15, 0.75).translate(s * 0.091, 1.182, -0.038), 0.9),
        paint(this.limb([s * 0.022, 1.2235, 0.0655], [s * 0.047, 1.2205, 0.056], 0.0034), own('#33251E')),
      );
    }
    if (fine) {
      parts.push(
        paint(this.ball(0.0125).scale(0.85, 1.45, 0.95).translate(0, 1.168, 0.067), 0.97),
        ...[-1, 1].map((s) => paint(this.limb([0, 1.1195, 0.0635], [s * 0.019, 1.1245, 0.0585], 0.0032), own('#A6574E'))),
      );
    }
    return parts;
  },
  // A scalp that rises above the head behind the hairline and sinks into it before it.
  scalp(line, thick, tone) {
    const g = this.skin(HEAD, (a, y) => {
      const k = smoothstep(y, line(Math.cos(a)) - 0.008, line(Math.cos(a)) + 0.02);
      return [lerp(-0.012, thick, k) * (1 - smoothstep(y, 1.322, 1.331)), k * thick * smoothstep(y, 1.24, 1.33)];
    });
    return paint(g, tone);
  },
});
// Hair falls lower at the back than at the sides, and stays off the forehead.
const line = (front, side, back) => (c) => (c > 0 ? lerp(side, front, smoothstep(c, 0.1, 0.75)) : lerp(side, back, smoothstep(-c, 0.05, 0.6)));
const strands = (x, y, z) => { const a = Math.atan2(x, z + 0.045); return 0.78 + 0.16 * Math.sin(a * 17 + y * 30) + (y - 1.2) * 1.4; };
function hairs(k) {
  const cut = line(1.25, 1.196, 1.105);
  const dark = own('#231B18');
  const brim = k.ball(0.082).scale(0.95, 0.07, 1.05).rotateX(0.16).translate(0, 1.243, 0.062);
  return [
    join([k.scalp(cut, 0.011, strands)]),
    join([k.scalp(line(1.24, 1.19, 1.095), 0.02, strands)]),
    // Down to the shoulders.
    join([k.scalp(line(1.248, 1.14, 1.08), 0.015, strands), paint(k.skin([[0.955, 0.05, 0.018, -0.128], [1, 0.088, 0.034, -0.118], [1.08, 0.1, 0.052, -0.098], [1.17, 0.102, 0.075, -0.082], [1.24, 0.09, 0.07, -0.07]]), strands)]),
    // A cap over short hair; the instance colour is the cap's.
    join([k.scalp(cut, 0.007, dark), k.scalp(line(1.238, 1.232, 1.222), 0.017, (x, y) => 0.86 + (y - 1.24) * 1.6), paint(brim, 0.72), paint(k.ball(0.008, false).translate(0, 1.35, -0.045), 0.7)]),
  ];
}

const TORSO = [
  [0.41, 0.13, 0.1, -0.04], [0.47, 0.162, 0.122, -0.045], [0.58, 0.158, 0.116, -0.052], [0.7, 0.168, 0.12, -0.062], [0.82, 0.186, 0.12, -0.072], [0.9, 0.188, 0.104, -0.076],
  [0.95, 0.158, 0.086, -0.076], [0.985, 0.104, 0.068, -0.07], [1.012, 0.064, 0.06, -0.064], [1.03, 0.056, 0.055, -0.06],
];
// Elbow, wrist and hand of the arm on side s.
const POSES = [
  (s) => [[s * 0.238, 0.67, -0.03], [s * 0.125, 0.585, 0.2], [s * 0.1, 0.578, 0.25]],
  (s) => [[s * 0.25, 0.69, 0.04], [s * 0.075, 0.83, 0.235], [s * 0.028, 0.86, 0.28]],
  (s) => (s > 0 ? [[0.245, 0.71, 0.06], [0.11, 0.915, 0.26], [0.085, 0.955, 0.285]] : POSES[0](s)),
  (s) => [[s * 0.3, 1.08, 0], [s * 0.235, 1.31, 0.05], [s * 0.225, 1.375, 0.06]],
];
export const CHEER = 3;

export function sitter(fine) {
  const k = kit(fine);
  // Cloth is darker low down and in the folds at the waist.
  const cloth = (x, y) => clamp(0.62 + (y - 0.45) * 0.72, 0.55, 1.02) - 0.05 * Math.max(0, Math.sin(y * 52)) * (1 - smoothstep(y, 0.5, 0.68));
  const legs = [];
  for (const s of [-1, 1]) {
    legs.push(
      paint(k.limb([s * 0.085, 0.505, -0.02], [s * 0.1, 0.505, 0.33], 0.074, 0.062), trousers(0.95)),
      paint(k.limb([s * 0.1, 0.47, 0.35], [s * 0.1, 0.12, 0.375], 0.058, 0.05), trousers(0.72)),
      paint(k.ball(0.055).scale(0.8, 0.7, 1.75).translate(s * 0.1, 0.055, 0.42), own(s > 0 ? '#D5D7DB' : '#D5D7DB')),
      paint(k.ball(0.057).scale(0.84, 0.28, 1.8).translate(s * 0.1, 0.022, 0.42), own('#8F949C')),
    );
  }
  const bodies = [];
  const hands = [];
  for (const pose of POSES) {
    const body = [paint(k.skin(TORSO), cloth), ...legs];
    const skin = [];
    if (fine) body.push(paint(new THREE.TorusGeometry(0.057, 0.011, 6, 18).rotateX(Math.PI / 2).translate(0, 1.024, -0.061), 0.7));
    for (const s of [-1, 1]) {
      const [elbow, wrist, hand] = pose(s);
      body.push(paint(k.limb([s * 0.178, 0.89, -0.074], elbow, 0.057, 0.048), cloth), paint(k.limb(elbow, wrist, 0.047, 0.036), (x, y) => cloth(x, y + 0.08)));
      skin.push(...k.hand(hand, s));
    }
    if (pose === POSES[2]) body.push(paint(new THREE.BoxGeometry(0.072, 0.145, 0.009).rotateX(0.2).translate(0.062, 0.99, 0.298), own('#16181D')), paint(new THREE.PlaneGeometry(0.064, 0.132).rotateY(Math.PI).rotateX(0.2).translate(0.062, 0.99, 0.292), own('#BFD8F5')));
    bodies.push(join(body));
    hands.push(join(skin));
  }
  const scarf = [paint(new THREE.TorusGeometry(0.078, 0.027, fine ? 8 : 4, fine ? 26 : 9).rotateX(Math.PI / 2).scale(1, 1.15, 0.92).translate(0, 1.0, -0.062), (x, y, z) => (Math.floor(Math.atan2(x, z) * 3.2 + 20) % 2 ? own('#F1F1EE') : 0.95))];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) scarf.push(paint(new THREE.BoxGeometry(0.062, 0.041, 0.02).rotateX(-0.12).translate(s * (0.046 + i * 0.001), 0.965 - i * 0.04, 0.03 + Math.min(i, 3) * 0.009), i % 2 ? own('#F1F1EE') : 0.95));
  }
  const sink = (g) => g.translate(0, -0.032, 0);
  return { bodies, hands, face: sink(join(k.face())), hairs: hairs(k).map(sink), scarf: join(scarf) };
}

// The same person from far away: few faces, dark hair, trousers.
export function distant(few = false) {
  const shirt = (x, y) => clamp(0.6 + (y - 0.45) * 0.8, 0.55, 1.02);
  const parts = [paint(loft([[0.42, 0.15, 0.11, -0.05], [0.7, 0.165, 0.118, -0.062], [0.89, 0.188, 0.104, -0.075], [1.02, 0.06, 0.056, -0.06]], few ? 2 : 3, few ? 5 : 8), shirt)];
  for (const s of [-1, 1]) {
    parts.push(
      paint(new THREE.CylinderGeometry(0.052, 0.045, 0.42, few ? 3 : 5, 1, true).rotateX(-0.75).translate(s * 0.2, 0.72, 0.06), shirt),
      paint(new THREE.CylinderGeometry(0.066, 0.072, 0.38, few ? 3 : 5, 1, few).rotateX(Math.PI / 2).translate(s * 0.095, 0.505, 0.1), trousers(0.95)),
      paint(new THREE.CylinderGeometry(0.058, 0.05, 0.42, few ? 3 : 4, 1, true).translate(s * 0.1, 0.26, 0.26), trousers(0.7)),
    );
  }
  const hair = own('#241C19');
  return { body: join(parts), head: paint(new THREE.SphereGeometry(0.108, few ? 5 : 9, few ? 4 : 7).scale(0.9, 1.2, 1).translate(0, 1.2, -0.04), (x, y, z) => (y > 1.262 || z < -0.05 - (1.2 - y) * 0.5 ? hair : 1)) };
}

// Someone across the ground, a few points tall on the screen, all in one piece.
export function speck() {
  const [skin, hair] = [own('#E8BD9E'), own('#241C19')];
  const quad = (list) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => list[i]), 3)); g.computeVertexNormals(); return g; };
  return join([
    // Three-sided, flat in front.
    paint(loft([[0.45, 0.22, 0.14, 0.03], [0.9, 0.235, 0.135, 0.05], [1.05, 0.05, 0.05, 0.05]], 2, 3).rotateY(Math.PI), (x, y) => clamp(0.62 + (y - 0.45) * 0.8, 0.55, 1)),
    paint(quad([[-0.16, 0.57, 0], [-0.16, 0.57, 0.32], [0.16, 0.57, 0.32], [0.16, 0.57, 0]]), trousers(0.95)),
    paint(new THREE.SphereGeometry(0.135, 4, 2).scale(0.9, 1.15, 1).translate(0, 1.19, -0.04), (x, y, z) => (y > 1.25 || z < -0.08 ? hair : skin)),
  ]);
}

// ---- Players. Drawn standing; the shader swings arms and legs about hip and shoulder. ----
// Returns [shirt, shorts and socks, skin, everything in one]. `shade` leaves out what a shadow
// does not show.
export function runner(fine = true, shade = false) {
  const k = kit(fine);
  const groups = [[], [], []];
  const add = (n, g, tone, limb = [0, 0]) => {
    const flat = paint(g, tone);
    flat.setAttribute('limb', new THREE.Float32BufferAttribute(Array.from({ length: flat.attributes.position.count }, () => limb).flat(), 2));
    groups[n].push(flat);
  };
  const up = (g) => g.translate(0, 0.45, 0.045);
  add(0, k.skin([[0.92, 0.158, 0.11, 0], [1, 0.156, 0.108, 0], [1.14, 0.168, 0.112, 0], [1.28, 0.19, 0.115, -0.004], [1.37, 0.192, 0.1, -0.008], [1.425, 0.16, 0.084, -0.01], [1.46, 0.105, 0.068, -0.008], [1.488, 0.066, 0.06, -0.006]]), (x, y) => 0.78 + (y - 0.92) * 0.42);
  if (!shade) add(0, new THREE.TorusGeometry(0.062, 0.011, fine ? 6 : 3, fine ? 18 : 9).rotateX(Math.PI / 2).translate(0, 1.486, -0.006), own('#F4F4F4'));
  add(1, k.skin([[0.83, 0.13, 0.1, 0], [0.88, 0.162, 0.118, 0], [0.97, 0.155, 0.108, 0]]), 0.9);
  k.face().forEach((g) => { up(g); groups[2].push(g); });
  if (!shade) groups[2].push(up(k.scalp(line(1.25, 1.196, 1.105), 0.013, own('#211916'))));
  for (const s of [-1, 1]) {
    const [leg, arm] = [[1, s], [2, s]];
    add(0, k.limb([s * 0.188, 1.385, -0.006], [s * 0.245, 1.21, -0.006], 0.062, 0.066), 0.95, arm);
    add(2, k.limb([s * 0.238, 1.23, -0.006], [s * 0.262, 1.13, -0.006], 0.044, 0.04), 0.94, arm);
    add(2, k.limb([s * 0.262, 1.13, -0.006], [s * 0.258, 0.91, -0.006], 0.04, 0.03), 0.98, arm);
    add(2, k.ball(0.036).scale(0.75, 1.3, 0.95).translate(s * 0.258, 0.86, -0.004), 1, arm);
    add(1, k.limb([s * 0.088, 0.87, 0], [s * 0.098, 0.66, 0], 0.088, 0.094), 0.86, leg);
    add(2, k.limb([s * 0.096, 0.68, 0], [s * 0.1, 0.47, 0.004], 0.066, 0.05), 0.95, leg);
    add(1, k.limb([s * 0.1, 0.42, 0], [s * 0.1, 0.13, -0.008], 0.053, 0.038), 1, leg);
    add(1, k.ball(0.05).scale(0.8, 0.72, 1.95).translate(s * 0.1, 0.045, 0.045), own('#1A1D24'), leg);
  }
  return [...groups, groups.flat()].map((parts) => {
    const g = join(parts);
    g.setAttribute('limb', new THREE.Float32BufferAttribute(parts.flatMap((q) => (q.attributes.limb ? [...q.attributes.limb.array] : new Array(q.attributes.position.count * 2).fill(0))), 2));
    return g;
  });
}
// Someone on their feet with both hands on a pole in front of them: [clothes, skin].
export function bearer() {
  const k = kit(true);
  const [body, skin] = [[], []];
  body.push(
    paint(k.skin([[0.86, 0.16, 0.112, 0], [1, 0.158, 0.11, 0], [1.14, 0.168, 0.112, 0], [1.28, 0.19, 0.115, -0.004], [1.37, 0.192, 0.1, -0.008], [1.425, 0.16, 0.084, -0.01], [1.46, 0.105, 0.068, -0.008], [1.488, 0.066, 0.06, -0.006]]), (x, y) => 0.78 + (y - 0.92) * 0.42),
    paint(k.skin([[0.8, 0.13, 0.1, 0], [0.88, 0.156, 0.112, 0]]), trousers(0.9)),
    k.scalp(line(1.25, 1.196, 1.105), 0.013, own('#211916')).translate(0, 0.45, 0.045),
  );
  for (const s of [-1, 1]) {
    const hand = [s * 0.012, s > 0 ? 1.0 : 1.3, s > 0 ? 0.3 : 0.39];
    const elbow = [s * 0.25, s > 0 ? 1.1 : 1.16, 0.12];
    body.push(
      paint(k.limb([s * 0.185, 1.385, -0.006], elbow, 0.06, 0.05), 0.95),
      paint(k.limb(elbow, [s * 0.05, hand[1], hand[2] - 0.03], 0.049, 0.038), 1),
      paint(k.limb([s * 0.088, 0.84, 0], [s * 0.115, 0.46, 0.01], 0.088, 0.066), trousers(0.95)),
      paint(k.limb([s * 0.115, 0.46, 0.01], [s * 0.125, 0.11, -0.01], 0.062, 0.05), trousers(0.75)),
      paint(k.ball(0.055).scale(0.85, 0.75, 1.9).translate(s * 0.13, 0.045, 0.045), own('#D5D7DB')),
    );
    skin.push(paint(k.ball(0.042).scale(0.95, 1.1, 0.95).translate(...hand), 1));
  }
  k.face().forEach((g) => skin.push(g.translate(0, 0.45, 0.045)));
  return [join(body), join(skin)];
}
// How a player moves. act: where in the step, how much of a run, how far through a kick,
// how far the arms are up. The shadows use the same lines, so they always match.
export const POSE = {
  head: `attribute vec2 limb; attribute vec4 act;
vec3 hinge(vec3 p, vec2 at, float a) { vec2 d = p.yz - at; return vec3(p.x, at.x + d.x * cos(a) + d.y * sin(a), at.y + d.y * cos(a) - d.x * sin(a)); }
vec3 twist(vec3 p, float a) { return vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a)); }
vec3 splay(vec3 p, vec2 at, float a) { vec2 d = p.xy - at; return vec3(at.x + d.x * cos(a) - d.y * sin(a), at.y + d.y * cos(a) + d.x * sin(a), p.z); }`,
  set: `float beat = act.x + (limb.y > 0.0 ? 0.0 : 3.14159);
  float pace = act.y;
  bool arm = limb.x > 1.5;
  float bend;
  float swing;
  if (arm) {
    // Bent more on the way forward, and carried closer in a sprint.
    bend = 0.22 + pace * (1.15 + 0.3 * sin(beat + 3.14159));
    swing = -0.85 * sin(beat) * pace + 0.05;
    if (act.z > 0.0) swing += (limb.y > 0.0 ? -0.7 : 0.8) * sin(act.z * 3.14159);
    bend = mix(bend, 0.18, act.w);
    swing = mix(swing, 2.75, act.w);
  } else {
    // The knee folds as the leg comes through, and gives a little when the foot lands.
    float through = max(0.0, cos(beat));
    bend = -(0.07 + pace * (0.16 + 1.75 * pow(through, 1.4) + 0.22 * max(0.0, sin(beat - 0.5))));
    swing = pace * (0.78 * sin(beat) + 0.14) + 0.03;
    if (act.z > 0.0) {
      float hold = smoothstep(0.0, 0.12, act.z) * (1.0 - smoothstep(0.78, 1.0, act.z));
      float back = smoothstep(0.0, 0.26, act.z);
      float hit = smoothstep(0.26, 0.52, act.z);
      bool foot = limb.y > 0.0;
      swing = mix(swing, foot ? mix(-0.85 * back, 1.15, hit) : 0.12, hold);
      bend = mix(bend, foot ? mix(-1.5 * back, -0.08, smoothstep(0.3, 0.46, act.z)) : -0.32, hold);
    }
  }
  bool lower = position.y < (arm ? 1.13 : 0.46);
  vec2 joint = arm ? vec2(1.13, -0.006) : vec2(0.46, 0.0);
  vec2 root = arm ? vec2(1.385, -0.006) : vec2(0.88, 0.0);
  float wide = arm ? limb.y * (0.1 + 0.16 * pace + 0.1 * act.w + 0.5 * sin(act.z * 3.14159)) : 0.0;
  // Shoulders turn against the hips; the head stays with the ball.
  float yaw = (arm ? 1.0 : limb.x > 0.5 ? 0.0 : smoothstep(0.95, 1.3, position.y) * (1.0 - smoothstep(1.43, 1.5, position.y))) * (0.24 * sin(act.x) * pace - 0.35 * sin(act.z * 3.14159));`,
  move: `if (limb.x > 0.5) {
    if (lower) transformed = hinge(transformed, joint, bend);
    transformed = hinge(transformed, root, swing);
    if (arm) transformed = splay(transformed, vec2(limb.y * 0.188, 1.385), wide);
  }
  transformed = twist(transformed, yaw);
  // Lowest when the legs are furthest apart.
  transformed.y += (abs(cos(act.x)) - 1.0) * 0.085 * pace + 0.05 * pace * pace;`,
};
export const running = () => dress({
  head: POSE.head,
  turn: `${POSE.set}
  if (limb.x > 0.5) {
    if (lower) objectNormal = hinge(objectNormal, vec2(0.0), bend);
    objectNormal = hinge(objectNormal, vec2(0.0), swing);
    if (arm) objectNormal = splay(objectNormal, vec2(0.0), wide);
  }
  objectNormal = twist(objectNormal, yaw);`,
  move: POSE.move,
});
