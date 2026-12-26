// What keeps the page light: still parts drawn together, and quick lines of sight.
import * as THREE from './three.js';

// Hundreds of small still meshes become a few big ones: whatever shares a picture, a side and
// its shadows, or else a material. `keep` holds the objects that move or hide and the
// materials that change.
const WHITE = new THREE.Color('#FFFFFF');
export function bake(root, keep) {
  root.updateMatrixWorld(true);
  const piles = new Map();
  const plain = (m) => m.isMeshLambertMaterial && !m.transparent && !m.polygonOffset && !m.emissiveMap && !m.alphaMap && !m.alphaTest && !m.emissive.getHex() && !Object.hasOwn(m, 'onBeforeCompile');
  const walk = (o) => {
    if (keep.has(o) || !o.visible) return;
    const m = o.material;
    if (o.isMesh && !o.isInstancedMesh && !o.renderOrder && !Array.isArray(m) && !m.isShaderMaterial) {
      const own = keep.has(m) || !plain(m);
      const key = [own ? m.uuid + Object.keys(o.geometry.attributes).sort() : [m.map?.uuid, m.side, m.flatShading], o.castShadow, o.receiveShadow].join();
      if (!piles.has(key)) piles.set(key, []);
      piles.get(key).push(o);
    }
    o.children.forEach(walk);
  };
  walk(root);
  const v = new THREE.Vector3();
  const turn = new THREE.Matrix4();
  for (const list of piles.values()) {
    if (list.length < 2) continue;
    const corners = list.reduce((n, { geometry: g }) => n + (g.index ?? g.attributes.position).count, 0);
    const [position, normal, color] = [0, 0, 0].map(() => new Float32Array(corners * 3));
    const [first] = list;
    const own = keep.has(first.material) || !plain(first.material);
    const uv = (own ? first.geometry.attributes.uv : first.material.map) && new Float32Array(corners * 2);
    let k = 0;
    for (const { geometry: g, material: m, matrixWorld } of list) {
      const { position: p, normal: n, color: c, uv: u } = g.attributes;
      const count = (g.index ?? p).count;
      // Mirrored parts are wound the other way round.
      const back = matrixWorld.determinant() < 0;
      turn.copy(matrixWorld).invert().transpose();
      for (let i = 0; i < count; i++, k++) {
        const one = back && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i;
        const at = g.index ? g.index.getX(one) : one;
        v.fromBufferAttribute(p, at).applyMatrix4(matrixWorld).toArray(position, k * 3);
        v.fromBufferAttribute(n, at).transformDirection(turn).toArray(normal, k * 3);
        const tones = m.vertexColors && c;
        const { r, g: green, b } = own ? WHITE : m.color;
        color[k * 3] = r * (tones ? c.getX(at) : 1);
        color[k * 3 + 1] = green * (tones ? c.getY(at) : 1);
        color[k * 3 + 2] = b * (tones ? c.getZ(at) : 1);
        if (uv) { uv[k * 2] = u.getX(at); uv[k * 2 + 1] = u.getY(at); }
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['color', color, 3], ['uv', uv, 2]]) if (data) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    const material = own ? first.material : first.material.clone();
    if (!own) {
      material.color.set('#FFFFFF');
      material.vertexColors = true;
    }
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    root.add(mesh);
    // One with parts of its own stays for them, but is not drawn.
    list.forEach((o) => { if (o.children.length) o.layers.mask = 0; else o.removeFromParent(); });
  }
}

// How far a line goes before it meets one of the meshes, or Infinity. Triangles are sorted
// into squares on the ground, so only the few along the way are looked at. `counts` may turn
// a hit down.
const CELL = 6;
const key = (x, z) => (x + 4096) * 8192 + z + 4096;
export function sightLine(meshes) {
  let cells = null;
  let tri;
  let single;
  let seen;
  let turn = 0;
  let box;
  function build() {
    cells = new Map();
    const v = new THREE.Vector3();
    const all = [];
    const sides = [];
    for (const mesh of meshes) {
      const { index, attributes: { position: p } } = mesh.geometry;
      const count = (index ?? p).count;
      const side = [mesh.material].flat()[0].side === THREE.DoubleSide ? 0 : mesh.matrixWorld.determinant() < 0 ? -1 : 1;
      for (let i = 0; i < count; i++) {
        v.fromBufferAttribute(p, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
        all.push(v.x, v.y, v.z);
        if (i % 3 === 0) sides.push(side);
      }
    }
    tri = new Float32Array(all);
    single = new Int8Array(sides);
    seen = new Uint32Array(sides.length);
    box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < sides.length; i++) {
      const [a, b, c] = [i * 9, i * 9 + 3, i * 9 + 6];
      const [x0, x1, z0, z1] = [Math.min(tri[a], tri[b], tri[c]), Math.max(tri[a], tri[b], tri[c]), Math.min(tri[a + 2], tri[b + 2], tri[c + 2]), Math.max(tri[a + 2], tri[b + 2], tri[c + 2])].map((n) => Math.floor(n / CELL));
      box = [Math.min(box[0], x0), Math.min(box[1], z0), Math.max(box[2], x1), Math.max(box[3], z1)];
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const id = key(x, z); const list = cells.get(id); if (list) list.push(i); else cells.set(id, [i]); }
    }
  }
  // Möller and Trumbore's test.
  function meet(i, o, d) {
    const a = i * 9;
    const [ax, ay, az] = [tri[a], tri[a + 1], tri[a + 2]];
    const [ux, uy, uz, vx, vy, vz] = [tri[a + 3] - ax, tri[a + 4] - ay, tri[a + 5] - az, tri[a + 6] - ax, tri[a + 7] - ay, tri[a + 8] - az];
    const [px, py, pz] = [d.y * vz - d.z * vy, d.z * vx - d.x * vz, d.x * vy - d.y * vx];
    const det = ux * px + uy * py + uz * pz;
    if (single[i] ? det * single[i] < 1e-9 : Math.abs(det) < 1e-9) return Infinity;
    const [sx, sy, sz] = [o.x - ax, o.y - ay, o.z - az];
    const u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) return Infinity;
    const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
    const w = (d.x * qx + d.y * qy + d.z * qz) / det;
    return w < 0 || u + w > 1 ? Infinity : (vx * qx + vy * qy + vz * qz) / det;
  }
  return (o, d, near = 0, far = Infinity, counts = null) => {
    if (!cells) build();
    turn += 1;
    let best = Infinity;
    let [x, z] = [Math.floor(o.x / CELL), Math.floor(o.z / CELL)];
    const [sx, sz] = [d.x < 0 ? -1 : 1, d.z < 0 ? -1 : 1];
    const step = (n) => (Math.abs(n) < 1e-9 ? Infinity : CELL / Math.abs(n));
    const [dx, dz] = [step(d.x), step(d.z)];
    let tx = dx === Infinity ? Infinity : ((x + (sx > 0 ? 1 : 0)) * CELL - o.x) / d.x;
    let tz = dz === Infinity ? Infinity : ((z + (sz > 0 ? 1 : 0)) * CELL - o.z) / d.z;
    for (let from = 0; from <= Math.min(far, best);) {
      for (const i of cells.get(key(x, z)) ?? []) {
        if (seen[i] === turn) continue;
        seen[i] = turn;
        const t = meet(i, o, d);
        if (t >= near && t <= far && t < best && (!counts || counts(t))) best = t;
      }
      if (tx === Infinity && tz === Infinity) break;
      if (tx < tz) { from = tx; x += sx; tx += dx; } else { from = tz; z += sz; tz += dz; }
      if (sx > 0 ? x > box[2] : x < box[0]) break;
      if (sz > 0 ? z > box[3] : z < box[1]) break;
    }
    return best;
  };
}

// The programs that draw the shadows are made by the renderer itself, at the first frame,
// while everything waits. Here they are asked for beforehand, by drawing with materials like its own.
const BACK = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
export function compileShadows(renderer, scene, camera, lit = scene) {
  const kinds = new Map();
  const own = new Map();
  scene.traverseVisible((o) => {
    if (!o.isMesh || !o.castShadow || Array.isArray(o.material)) return;
    const { side, shadowSide, alphaTest, map } = o.material;
    const like = { side: shadowSide ?? BACK[side], map: alphaTest > 0 ? map : null, alphaTest: alphaTest > 0 ? 0.5 : 0 };
    const key = [like.side, like.map?.uuid, Boolean(o.isInstancedMesh), Boolean(o.instanceColor)].join();
    if (!kinds.has(key)) kinds.set(key, new THREE.MeshDepthMaterial(like));
    own.set(o, o.material);
    o.material = kinds.get(key);
  });
  const stage = new THREE.WebGLRenderTarget(1, 1);
  renderer.setRenderTarget(stage);
  const seen = new Set();
  const some = [...own.keys()].filter((o) => !seen.has(o.material) && seen.add(o.material));
  const ready = Promise.all(some.map((o) => renderer.compileAsync(o, camera, lit)));
  renderer.setRenderTarget(null);
  own.forEach((material, o) => { o.material = material; });
  return ready.then(() => stage.dispose());
}

// Gets ready only what is to be seen now; the rest would keep the first picture waiting.
export function compileSeen(renderer, scene, camera) {
  const whole = [];
  scene.traverse((o) => {
    if (o.children.every((c) => c.visible)) return;
    whole.push([o, o.children]);
    o.children = o.children.filter((c) => c.visible);
  });
  const ready = Promise.all([compileShadows(renderer, scene, camera), renderer.compileAsync(scene, camera)]);
  whole.forEach(([o, children]) => { o.children = children; });
  return ready;
}
