// The main building behind the west stand of 대구iM뱅크PARK: beige panels with windows of many
// sizes, a brown middle with a long balcony, and the box for the cameras in the centre of it.
// Places are metres along the front, measured by eye on photos taken from the seats opposite.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { band, sheets, spot, turnOf } from './ring.js';

const { lerp } = THREE.MathUtils;
const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i) => { const n = Math.sin(i * 12.9898) * 43758.5453; return n - Math.floor(n); };

// From end to end, how high, and how far behind the front line of the stand.
const [A, B, H, F] = [-61.5, 58, 15.8, 10.7];
const MID = 22;
// The balcony: its underside, its top and its edge.
const [LOW, TOP, EDGE] = [9.15, 10.45, 8.2];
const BOX = [-3.9, 5.3];

// Windows [from, to, bottom, top]: first the beige parts, then the brown one.
const BEIGE = [
  [-28.9, -22.9, 10.4, 12.9], [-34.2, -30.7, 10.4, 12.9], [-40.5, -38.8, 10.4, 12.9], [-48.4, -46.8, 10.4, 12.9], [-52, -51, 11.8, 12.9], [-57.6, -54, 10.4, 12.9],
  [-28, -23.8, 6.1, 8.5], [-34.2, -31.4, 6.1, 8.5], [-40.5, -38.8, 6.1, 8.5], [-49, -46.6, 6.1, 8.5],
  [22.9, 28.2, 10.4, 12.9], [30, 33, 10.4, 12.9], [37, 38.4, 10.4, 12.9], [44, 45.3, 10.4, 12.9], [47.3, 48.3, 11.8, 12.9], [51.3, 52.3, 11.8, 12.9], [53.2, 56.6, 10.4, 12.9],
  [30, 33, 6.1, 8.5], [37, 38.4, 6.1, 8.5], [43.8, 47.6, 6.1, 8.5],
];
const BROWN = [
  [-21.3, -13.1, TOP, 13], [-12.2, -4.6, TOP, 13], [5.8, 12.9, TOP, 13], [13.8, 21.3, TOP, 13],
  [-19.8, -14.7, 6.2, 8.7], [-12.1, -11.5, 7.2, 8.7], [-2.7, 4, 6.2, 8.7], [14.5, 17.1, 6.2, 8.7],
];
const DOORS = [[-9.3, -7.9], [9.2, 10.6], [23.2, 24.8]];

// What is seen through the glass over 56 m: the sky in it by day, rooms and people by night.
const rooms = (night) => canvas(2048, 128, (c) => {
  if (night) { c.fillStyle = '#20282E'; c.fillRect(0, 0, 2048, 128); }
  let x = 0;
  for (let i = 0; x < 2048; i++) {
    const w = 90 + chance(i) * 130;
    const g = c.createLinearGradient(0, 0, 0, 128);
    const tones = night
      ? [['#F4F1E2', '#B9BDB4'], ['#DCE9EC', '#90A8B2'], ['#F1DDB0', '#A98F66'], ['#3A464E', '#262E34']][Math.floor(chance(i + 40) * 4)]
      : [['#9DB9C6', '#4C6472'], ['#86A6B5', '#3D5360'], ['#A9C1CB', '#5A7280']][i % 3];
    g.addColorStop(0, tones[0]);
    g.addColorStop(1, tones[1]);
    c.fillStyle = g;
    c.fillRect(x, 0, w + 1, 128);
    // A blind, half down.
    if (chance(i + 80) < 0.3) { c.fillStyle = night ? 'rgba(240,232,205,.8)' : 'rgba(214,214,202,.75)'; c.fillRect(x, 0, w, 30 + chance(i + 9) * 40); }
    x += w;
  }
  // Lamps on the ceiling, and people behind the glass.
  if (night) for (let i = 0; i < 60; i++) { c.fillStyle = '#FFFFFF'; c.fillRect(i * 34 + 8, 12, 14, 5); }
  for (let i = 0; i < 90; i++) {
    const [at, tall] = [chance(i + 200) * 2030, 48 + chance(i + 300) * 22];
    c.fillStyle = night ? 'rgba(24,30,38,.75)' : 'rgba(30,42,52,.5)';
    c.fillRect(at, 128 - tall, 15, tall);
    c.beginPath();
    c.arc(at + 7.5, 128 - tall - 5, 6, 0, 7);
    c.fill();
  }
  // One corner is plain light, for the small lamps on the wall.
  c.fillStyle = night ? '#FFFFFF' : '#D8DADA';
  c.fillRect(2016, 0, 32, 128);
});

// Joints between the panels of a wall, over 8 metres.
function panels(across, up, ink) {
  const map = canvas(256, 256, (c) => {
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = ink;
    for (let i = 0; i < across; i++) c.fillRect((i * 256) / across, 0, 2, 256);
    for (let i = 0; i < up; i++) c.fillRect(0, (i * 256) / up, 256, 2);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// `outer` is where the beige wall is seen down to the ground.
export function buildWest(root, { outer, rail }) {
  const add = (list, material, cast = false) => {
    const mesh = new THREE.Mesh(list.isBufferGeometry ? list : sheets(list), material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  const beige = lambert('#D8D0B2', { map: panels(2, 4, 'rgba(95,88,66,.28)'), ...both });
  const brown = lambert('#927966', { map: panels(1, 10, 'rgba(50,30,18,.28)'), ...both });
  const grey = lambert('#C4C8C9', both);
  const concrete = lambert('#B4B3AC', both);
  const roof = lambert('#A9A9A3', both);
  const glazed = new THREE.MeshStandardMaterial({ map: rooms(false), roughness: 0.3, metalness: 0.1, emissive: '#FFFFFF', emissiveMap: rooms(true), emissiveIntensity: 0, ...both });

  // Walls stand upright in steps of [m0, m1, off, y0, y1]; sides run from one depth to another.
  const wall = (m0, m1, off, y0, y1) => band(4, [[off, y0], [off, y1]], m0, m1)[0];
  const side = (m, o0, o1, y0, y1) => [spot(4, m, o0, y0), spot(4, m, o1, y0), spot(4, m, o1, y1), spot(4, m, o0, y1)];
  const lid = (m0, m1, o0, o1, y) => band(4, [[o0, y], [o1, y]], m0, m1)[0];

  add([wall(A, -MID, F, 5.5, H), wall(MID, B, F, 5.5, H), wall(A, -outer, F, 0, 5.5), wall(outer, B, F, 0, 5.5), side(A, F, 25.5, 0, H), side(B, F, 25.5, 0, H), wall(A, B, 25.5, 0, H)], beige, true);
  add([lid(A, B, 8, F, 5.5), wall(A, B, 8, 5.08, 5.5)], concrete);
  add([lid(A, B, F, 25.5, H - 0.3)], roof, true);

  // The brown middle, a little higher, with a part that comes forward over the box.
  const crest = H + 0.35;
  const [b0, b1] = [BOX[0] - 0.4, BOX[1] + 0.4];
  add([
    wall(-MID, MID, F - 0.12, 5.5, crest), side(-MID, F - 0.12, F + 0.4, 5.5, crest), side(MID, F - 0.12, F + 0.4, 5.5, crest),
    wall(b0, b1, F - 0.75, 13.1, crest + 0.2), side(b0, F - 0.75, F, 13.1, crest + 0.2), side(b1, F - 0.75, F, 13.1, crest + 0.2), lid(b0, b1, F - 0.75, F, 13.1),
  ], brown, true);
  // Metal caps on the walls.
  const caps = [];
  for (const [m0, m1, off, y] of [[A, -MID, F, H], [MID, B, F, H], [-MID, b0, F - 0.12, crest], [b1, MID, F - 0.12, crest], [b0, b1, F - 0.75, crest + 0.2]]) caps.push(wall(m0, m1, off - 0.08, y - 0.12, y + 0.06), lid(m0, m1, off - 0.08, off + 0.45, y + 0.06), wall(m0, m1, off + 0.45, H - 0.3, y + 0.06));

  // The balcony, and the camera box on it with glass on three sides.
  const slab = [wall(-MID, MID, EDGE, LOW, TOP), lid(-MID, MID, EDGE, F, LOW), lid(-MID, MID, EDGE, F, TOP), side(-MID, EDGE, F, LOW, TOP), side(MID, EDGE, F, LOW, TOP)];
  const [c0, c1] = BOX;
  slab.push(wall(c0, c1, EDGE - 0.25, LOW + 0.3, TOP + 0.55), lid(c0, c1, EDGE - 0.25, EDGE, LOW + 0.3), lid(c0, c1, EDGE - 0.25, EDGE, TOP + 0.55), lid(c0 - 0.15, c1 + 0.15, EDGE - 0.4, F, 13.1), wall(c0 - 0.15, c1 + 0.15, EDGE - 0.4, 12.9, 13.1));
  for (const m of [c0, c1]) slab.push(side(m, EDGE - 0.25, F, TOP, TOP + 0.55), side(m, EDGE - 0.25, EDGE, LOW + 0.3, TOP));
  add([...slab, ...caps], grey, true);

  // Glass: every window shows its own piece of the rooms.
  const panes = [];
  const seen = [];
  const glass = (quad, wide, i) => { const u = 0.02 + chance(i + 7) * 0.8; panes.push(quad); seen.push([u, Math.min(0.97, u + wide / 56)]); };
  const [dark, pale, blue] = [[], [], []];
  // Frames: [m, y, off, wide, high, deep].
  function frame(list, m0, m1, y0, y1, off) {
    const [m, y] = [(m0 + m1) / 2, (y0 + y1) / 2];
    for (const h of [y0, y1]) list.push([m, h, off, m1 - m0 + 0.12, 0.12, 0.16]);
    if (y1 - y0 > 1.6) list.push([m, lerp(y0, y1, 0.68), off, m1 - m0, 0.07, 0.1]);
    const n = Math.max(1, Math.round((m1 - m0) / 1.15));
    for (let i = 0; i <= n; i++) list.push([lerp(m0, m1, i / n), y, off, i % n ? 0.07 : 0.12, y1 - y0, i % n ? 0.1 : 0.16]);
  }
  BEIGE.forEach(([m0, m1, y0, y1], i) => { glass(wall(m0, m1, F - 0.03, y0, y1), m1 - m0, i); frame(dark, m0, m1, y0, y1, F - 0.06); });
  BROWN.forEach(([m0, m1, y0, y1], i) => { glass(wall(m0, m1, F - 0.15, y0, y1), m1 - m0, i + 30); frame(pale, m0, m1, y0, y1, F - 0.18); });
  DOORS.forEach(([m0, m1], i) => {
    const off = Math.abs(m0) > MID ? F : F - 0.12;
    glass(wall(m0 + 0.12, m1 - 0.12, off - 0.03, 5.6, 8), m1 - m0, i + 50);
    for (const m of [m0, (m0 + m1) / 2, m1]) blue.push([m, 6.9, off - 0.06, 0.16, 2.8, 0.18]);
    for (const y of [8, 6.4]) blue.push([(m0 + m1) / 2, y, off - 0.06, m1 - m0, y > 7 ? 0.6 : 0.14, 0.18]);
  });
  glass(wall(c0, c1, EDGE - 0.15, TOP + 0.55, 12.9), c1 - c0, 61);
  frame(pale, c0, c1, TOP + 0.55, 12.9, EDGE - 0.2);
  for (const m of BOX) glass(side(m, EDGE - 0.15, F, TOP + 0.55, 12.9), 2.4, 62 + m);
  // A row of small lamps under the top of the brown wall.
  for (let i = 0; i < 16; i++) { const m = -20.6 + i * 2.75; if (m > b0 - 0.3 && m < b1 + 0.3) continue; panes.push(wall(m - 0.11, m + 0.11, F - 0.3, 13.5, 13.72)); seen.push([0.988, 0.996]); }
  const g = sheets(panes);
  seen.forEach(([u0, u1], i) => [[u0, 0], [u1, 0], [u1, 1], [u0, 1]].forEach(([u, v], k) => g.attributes.uv.setXY(i * 4 + k, u, v)));
  add(g, glazed);

  // Chairs on the balcony.
  const chairs = [];
  for (let m = -21; m < 21.3; m += 0.62) if (m < c0 - 0.6 || m > c1 + 0.6) chairs.push([m, TOP + 0.36, 9.35, 0.48, 0.72, 0.12], [m, TOP + 0.36, 9.1, 0.48, 0.08, 0.45]);
  // Machines on the roof, and the stand of the camera over the box.
  const kit = [[0.7, crest + 0.75, F + 0.4, 5.6, 0.12, 1.6]];
  for (const m of [-56, -47, -34, -26, -15, 12, 19, 27, 36, 45, 54]) kit.push([m + chance(m) * 3, H + 0.35, 12.1 + chance(m + 1) * 1.6, 0.9 + chance(m + 2), 1.3, 0.7]);

  const [m4, scale] = [new THREE.Matrix4(), new THREE.Vector3()];
  for (const [list, tone] of [[dark, '#5C665F'], [pale, '#CBD0D1'], [blue, '#3E93CC'], [chairs, '#24344F'], [kit, '#C9CCCB']]) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lambert(tone), list.length);
    list.forEach(([m, y, off, w, h, d], i) => { const p = spot(4, m, off); mesh.setMatrixAt(i, m4.makeRotationY(turnOf(4)).scale(scale.set(w, h, d)).setPosition(p.x, y, p.z)); });
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  // Glass in front of the balcony and masts on the roof.
  add([wall(-MID, c0, EDGE + 0.08, TOP, TOP + 1), wall(c1, MID, EDGE + 0.08, TOP, TOP + 1)], lambert('#5F7F92', { transparent: true, opacity: 0.4, depthWrite: false, ...both }));
  rail(4, -MID, c0, EDGE + 0.08, TOP, 1.05, []);
  rail(4, c1, MID, EDGE + 0.08, TOP, 1.05, []);
  const masts = [[-6.4, 3.6], [-2.6, 2.2], [4.6, 2.2], [8.4, 3.2], [-36, 2.6], [33, 2.6]].map(([m, h]) => [spot(4, m, 12, H - 0.3), spot(4, m, 12, H + h)]);
  root.add(tubes(masts, 0.07, lambert('#DADDDE')));

  const plant = [];
  for (const [a, b, o0, o1, y] of [[-6.5, 6.5, 14, 22, 19], [-40, -30, 17, 23, 17.8], [32, 42, 17, 23, 17.8]]) plant.push(wall(a, b, o0, H - 0.3, y), wall(a, b, o1, H - 0.3, y), lid(a, b, o0, o1, y), side(a, o0, o1, H - 0.3, y), side(b, o0, o1, H - 0.3, y));
  add(plant, brown, true);
  return glazed;
}
