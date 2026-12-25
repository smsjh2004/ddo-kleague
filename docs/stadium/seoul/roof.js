// The roof of 서울월드컵경기장: folded white cloth between trusses, shaped like a shield
// kite, with a clear crescent along each touchline and sixteen masts that hold it up.
// Its outline and opening come from the street map.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { half, merge, spot } from './ring.js';

const { lerp } = THREE.MathUtils;
// Corners of the eight sides, clockwise from the east side's north end.
const TIP = [[109, -88], [109, 88], [72, 128], [-72, 128], [-109, 88], [-109, -88], [-72, -128], [72, -128]];
const [RX, RZ] = [74, 96];
// The opening is cut straight along both touchlines.
export const CHORD = 46;
const REACH = RZ * Math.sqrt(1 - (CHORD / RX) ** 2);
const PANELS = [14, 4, 11, 4, 14, 4, 11, 4];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Low at the eight tips and arched between them.
export function eave(side, f) {
  const [a, b] = [TIP[side], TIP[(side + 1) % 8]];
  const rise = side % 2 ? 0.7 : side % 4 ? 10.1 : 8.8;
  return V(lerp(a[0], b[0], f), 37.5 + rise * 4 * f * (1 - f), lerp(a[1], b[1], f));
}
// Heights over the pitch, worked out from photos taken in the stands.
const ringY = (x) => 52 + 1.2 * (x / RX) ** 2;
function hoop(x, z) {
  const a = Math.atan2(z / RZ, x / RX);
  const p = V(RX * Math.cos(a), 0, RZ * Math.sin(a));
  return p.setY(ringY(p.x));
}
// From the inner ring (0) to the eave (1), hanging a little in between.
function rafter(side, f, u, drop = 0) {
  const out = eave(side, f);
  const p = hoop(out.x, out.z).lerp(out, u);
  p.y -= drop + 1.5 * 4 * u * (1 - u) * 0.5;
  return p;
}
const GUTTER = 0.86;
// Height of the roof above a point on the ground.
function roofAt(x, z) {
  let [best, y] = [Infinity, 0];
  for (let side = 0; side < 8; side++) for (let i = 0; i <= 24; i++) for (let j = 0; j <= 12; j++) {
    const p = rafter(side, i / 24, j / 12);
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) [best, y] = [d, p.y];
  }
  return y;
}

function sheets(lift, clear = false, dim = 1) {
  const parts = [];
  const strip = (rows, shade) => {
    const g = new THREE.BufferGeometry();
    const n = rows[0].length;
    const [position, uv, color, index] = [[], [], [], []];
    rows.forEach((row, i) => row.forEach((p, j) => {
      position.push(p.x, p.y + lift, p.z);
      uv.push(j / (n - 1), i / (rows.length - 1));
      const k = typeof shade === 'function' ? shade(j / (n - 1), i / (rows.length - 1)) : shade;
      color.push(k, k, k);
    }));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    parts.push(g);
  };
  const steps = [0, 0.17, 0.34, 0.52, 0.7, GUTTER];
  if (!clear) PANELS.forEach((n, side) => {
    for (let k = 0; k < n; k++) {
      const [a, m, b] = [k / n, (k + 0.5) / n, (k + 1) / n];
      const line = (f, deep) => steps.map((u) => rafter(side, f, u, deep * (0.9 + 2 * u)));
      const [l, c, r] = [line(a, 0), line(m, 1), line(b, 0)];
      // Two leaves fold down to a valley in the middle of every panel.
      strip([l, c], 1);
      strip([c, r], dim);
      // Outside the cloth runs a flat metal edge.
      const rim = (f, deep) => [rafter(side, f, GUTTER, deep), rafter(side, f, GUTTER, -0.35), rafter(side, f, 1), rafter(side, f, 1, 1)];
      strip([rim(a, 0), rim(m, 2.6), rim(b, 0)], 0.66);
    }
  });
  if (clear) for (const s of [-1, 1]) {
    const rows = [];
    for (let i = 0; i <= 28; i++) {
      const z = s * lerp(-REACH, REACH, i / 28);
      const outer = RX * Math.sqrt(Math.max(0, 1 - (z / RZ) ** 2));
      rows.push([0, 0.25, 0.5, 0.75, 1].map((u) => { const x = lerp(outer, CHORD, u); return V(s * x, ringY(outer) - 0.25 - 0.5 * u * (outer / RX), z); }));
    }
    strip(rows, 1);
  }
  return merge(parts);
}

export function buildRoof() {
  const weave = canvas(128, 128, (c) => {
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = 'rgba(70,80,95,.05)';
    for (let i = 0; i < 128; i += 32) c.fillRect(i, 0, 1.4, 128);
  });
  const cloth = new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: weave, roughness: 0.6, metalness: 0.02, side: THREE.DoubleSide, vertexColors: true });
  // Light spreads through the cloth, so its folds are never as dark as a hard roof's.
  cloth.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * 0.55 + normal);');
  };
  // Daylight comes through the cloth, so its underside takes the light from above.
  const lining = new THREE.MeshLambertMaterial({ color: '#B4AD9F', side: THREE.DoubleSide, vertexColors: true });
  lining.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz + normal * 0.35);');
  };
  const top = new THREE.Mesh(sheets(0), cloth);
  top.castShadow = top.receiveShadow = true;
  const under = new THREE.Mesh(sheets(-0.3, false, 0.5), lining);
  // Clear sheets in a dark grid along both touchlines; the sky shows through.
  const panes = canvas(256, 512, (c) => {
    c.fillStyle = 'rgba(196,216,232,.42)';
    c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) if ((i * 7 + j * 5) % 4 === 0) { c.fillStyle = 'rgba(232,240,246,.30)'; c.fillRect(j * 32, i * 42.67, 32, 42.67); }
    c.fillStyle = 'rgba(72,76,82,.95)';
    for (let i = 0; i <= 12; i++) c.fillRect(0, i * 42.67 - 2, 256, 4);
    for (let j = 0; j <= 8; j++) c.fillRect(j * 32 - 1.5, 0, 3, 512);
  });
  panes.wrapS = panes.wrapT = THREE.RepeatWrapping;
  panes.repeat.set(1, 4);
  const glass = new THREE.Mesh(sheets(0, true), new THREE.MeshLambertMaterial({ map: panes, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  glass.castShadow = true;
  const [thick, thin, brown] = [[], [], []];
  const truss = (points, down, wide) => {
    // Two chords above, one below, laced together.
    for (let i = 0; i < points.length - 1; i++) {
      const [p, q] = [points[i], points[i + 1]];
      const side = q.clone().sub(p).setY(0).normalize().cross(V(0, 1, 0)).multiplyScalar(wide);
      const mid = p.clone().lerp(q, 0.5).add(V(0, -down, 0));
      const low = (a) => a.clone().add(V(0, -down, 0));
      brown.push([p.clone().add(side), q.clone().add(side)], [p.clone().sub(side), q.clone().sub(side)], [low(p), low(q)]);
      thin.push([p.clone().add(side), mid], [p.clone().sub(side), mid], [mid, q.clone().add(side)], [mid, q.clone().sub(side)]);
    }
  };
  PANELS.forEach((n, side) => {
    for (let k = 0; k < n; k++) truss([0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => rafter(side, k / n, u, 0.55)), 1.9, 0.55);
    truss(Array.from({ length: n * 2 + 1 }, (_, i) => rafter(side, i / (n * 2), 0.97, 0.8)), 1.3, 0.5);
  });
  truss(Array.from({ length: 81 }, (_, i) => { const a = (i / 80) * 2 * Math.PI; return hoop(RX * Math.cos(a), RZ * Math.sin(a)).add(V(0, -0.5, 0)); }), 2.6, 0.8);
  const lamps = [];
  for (const s of [-1, 1]) {
    const y = (z) => { const o = RX * Math.sqrt(Math.max(0, 1 - (z / RZ) ** 2)); return [o, ringY(o)]; };
    const rim = Array.from({ length: 41 }, (_, i) => { const z = lerp(-REACH, REACH, i / 40); return V(s * (CHORD + 0.8), y(z)[1] - 0.9, z); });
    truss(rim, 2.2, 0.9);
    // Rafters and glazing bars under the clear part.
    for (let i = 1; i < 16; i++) {
      const z = lerp(-REACH, REACH, i / 16);
      const [o, h] = y(z);
      if (o - CHORD < 2) continue;
      truss([0, 0.34, 0.67, 1].map((u) => V(s * lerp(CHORD, o, u), h - 0.9, z)), 1.5, 0.4);
    }
    for (const u of [0.25, 0.5, 0.75]) {
      for (let i = 0; i < 28; i++) { const [a, b] = [i, i + 1].map((j) => { const z = lerp(-REACH, REACH, j / 28); const [o, h] = y(z); return V(s * lerp(o, CHORD, u), h - 0.75, z); }); thin.push([a, b]); }
    }
    // Floodlights hang in eight clusters along the inner edge.
    for (const z of [-66, -47, -29, -11, 11, 29, 47, 66]) {
      const h = y(z)[1] - 3.6;
      for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) lamps.push({ position: V(s * (CHORD + 3.6), h - r * 0.95, z + (i - 2.5) * 1.3), t: s > 0 ? 0 : Math.PI, bank: (s > 0 ? 2 : 0) + (z > 0 ? 1 : 0) });
      thick.push([V(s * (CHORD + 3.8), h - 1.5, z - 4), V(s * (CHORD + 3.8), h - 1.5, z + 4)], [V(s * (CHORD + 3.8), h + 0.55, z - 4), V(s * (CHORD + 3.8), h + 0.55, z + 4)]);
      for (const e of [-3.6, 0, 3.6]) thick.push([V(s * (CHORD + 3.8), h + 2.2, z + e), V(s * (CHORD + 3.8), h - 1.5, z + e)]);
    }
  }
  // Loudspeakers in black boxes under the inner ring.
  const speakers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 1.7, 1.5), new THREE.MeshLambertMaterial({ color: '#1B1D20' }), 10);
  [[0, 1], [26, 0.94], [-26, 0.94]].flatMap(([x, k]) => [[x, k * RZ], [x, -k * RZ]]).concat([[CHORD + 1, 24], [CHORD + 1, -24], [-CHORD - 1, 24], [-CHORD - 1, -24]]).forEach(([x, z], i) => {
    speakers.setMatrixAt(i, new THREE.Matrix4().makeRotationY(Math.atan2(-x, -z)).setPosition(x, ringY(x) - 4.2, z));
  });
  const steel = new THREE.MeshLambertMaterial({ color: '#8C8883' });
  const web = new THREE.MeshLambertMaterial({ color: '#A09C96' });
  const frame = [tubes(brown, 0.14, steel), tubes(thin, 0.07, web), tubes(thick, 0.09, steel), speakers];

  // Sixteen masts: two behind the middle of every side and one at each bend, with cables
  // to the roof. The long sides have two more columns that end under it.
  const [columns, spires, cables, slender] = [[], [], [], []];
  const feet = [];
  for (const side of [0, 4]) for (const m of [-23.4, 23.4]) feet.push(spot(side, m, 55));
  for (const side of [2, 6]) for (const m of [-23.6, 23.6]) feet.push(spot(side, m, 55));
  for (const side of [0, 2, 4, 6]) for (const e of [-1, 1]) feet.push(spot(side, e * half(side, 55), 55));
  const [low, high] = [V(0, 0, 0), V(0, 0, 0)];
  for (const side of [0, 4]) for (const m of [-8.6, 8.6]) { const p = spot(side, m, 55); slender.push([p.clone().setY(31.8), p.clone().setY(roofAt(p.x, p.z) - 1)]); }
  feet.forEach((p, i) => {
    const long = i < 8;
    low.copy(p).setY(31.8);
    high.copy(p).setY(long ? 70 : 67.6);
    const roof = roofAt(p.x, p.z);
    columns.push([low.clone(), p.clone().setY(roof + 0.4)]);
    spires.push([p.clone().setY(roof), high.clone()]);
    const inward = hoop(p.x, p.z);
    const out = p.clone().sub(inward).setY(0).normalize();
    const along = V(-out.z, 0, out.x);
    const foot = (reach, by) => p.clone().addScaledVector(out, reach).addScaledVector(along, by);
    const tip = high.clone().add(V(0, -0.4, 0));
    for (const by of [-9, 9]) cables.push([tip, foot(-(p.distanceTo(inward.setY(0)) - 1), by).setY(52.4)], [tip, foot(long ? 9 : 7, by).setY(long ? 44.6 : 38.4)]);
    inward.setY(ringY(inward.x));
  });
  const pale = new THREE.MeshLambertMaterial({ color: '#D5D9DC' });
  const masts = [tubes([...columns, ...slender], 0.8, pale), tubes(spires, 0.6, new THREE.MeshLambertMaterial({ color: '#7C8187' })), tubes(cables, 0.045, web)];
  masts[0].castShadow = masts[1].castShadow = true;

  // Lamps at the foot of every panel wash the cloth with warm light.
  const wash = canvas(128, 128, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 128, 128);
    const g = c.createRadialGradient(64, 120, 2, 64, 120, 122);
    g.addColorStop(0, '#FFE9C4');
    g.addColorStop(0.2, '#D9A865');
    g.addColorStop(0.55, '#8A6438');
    g.addColorStop(1, '#000');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const leaves = [];
  PANELS.forEach((n, side) => {
    for (let k = 0; k < n; k++) {
      const position = [];
      const uv = [];
      for (const [f, e, deep] of [[k / n, 0, 0], [(k + 0.5) / n, 0.5, 1], [(k + 1) / n, 1, 0]]) {
        for (const [u, v] of [[0.25, 1], [GUTTER, 0]]) { const p = rafter(side, f, u, deep * (0.9 + 2 * u) + 0.42); position.push(p.x, p.y, p.z); uv.push(e, v); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(position.length).fill(1), 3));
      g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]);
      g.computeVertexNormals();
      leaves.push(g);
    }
  });
  const warm = new THREE.MeshLambertMaterial({ color: '#000000', emissive: '#FFFFFF', emissiveMap: wash, emissiveIntensity: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const glow = new THREE.Mesh(merge(leaves), warm);
  return { top, under, glass, cloth, frame, masts, glow, warm, lamps, web };
}
