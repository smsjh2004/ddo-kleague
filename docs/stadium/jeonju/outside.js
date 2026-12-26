// The back of the stands, the raised square of red brick around them and the ramps that lead
// up to it. The outlines of the square and the ramps come from OpenStreetMap; heights, stairs
// and boxes are read off aerial photos by eye.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { band, GROUND, half, sheets, spot } from './ring.js';
import { buildTown } from './town.js';

const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const line = (text) => text.split(' ').map((p) => p.split(',').map(Number));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The edge of the square, without the four arms of steps in the west.
const EDGE = line('111,19 110,-22 106,-46 100,-67 96,-80 84,-98 70,-112 54,-120 21,-129 -9,-131 -42,-126 -82,-109 -98,-90 -104,-77 -118,-82 -111,-69 -116,-46 -120,-13 -120,23 -114,52 -109,68 -109,73 -115,87 -102,82 -93,97 -81,109 -61,119 -36,127 -9,130 14,129 43,123 70,112 83,102 95,85 102,66 104,63 110,39');
// Steps from the square down to the west: both ends of the upper and of the lower step.
const ARMS = [['-118,-82', '-111,-69', '-158,-98', '-162,-85'], ['-109,73', '-115,87', '-161,96', '-158,105']].map((a) => a.map((p) => line(p)[0]));
// Ramps for cars, inner and outer edge, from the ground in the east up to the road in the west.
const RAMPS = [
  [line('100,-67 96,-80 84,-98 70,-112 54,-120 21,-129 -9,-131 -42,-126 -82,-109 -98,-90 -104,-77'), line('116,-72 98,-105 84,-120 62,-133 20,-142 -25,-142 -58,-136 -83,-124 -102,-109 -110,-97 -118,-82')],
  [line('102,66 95,85 83,102 70,112 43,123 14,129 -9,130 -36,127 -61,119 -81,109 -93,97 -102,82'), line('117,71 106,94 100,106 81,123 53,137 27,143 -1,146 -43,144 -78,130 -99,114 -107,103 -115,87')],
];
// `n` + 1 points at equal steps along a line.
function even(points, n) {
  const run = [0];
  for (let i = 1; i < points.length; i++) run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  let i = 0;
  return Array.from({ length: n + 1 }, (_, k) => {
    const want = (k / n) * run.at(-1);
    while (i < run.length - 2 && run[i + 1] < want) i++;
    const u = (want - run[i]) / (run[i + 1] - run[i]);
    return [0, 1].map((d) => points[i][d] + (points[i + 1][d] - points[i][d]) * u);
  });
}
const trace = (c, points) => { c.beginPath(); points.forEach(([x, z]) => c.lineTo(x, z)); c.closePath(); };

// Red brick in a pale grid that follows the stands, and the grey road along the west edge.
const DECK = 270;
const brickMap = () => canvas(2048, 2048, (c) => {
  c.scale(2048 / DECK, 2048 / DECK);
  c.translate(DECK / 2, DECK / 2);
  c.fillStyle = '#9A5D49';
  c.fillRect(-DECK / 2, -DECK / 2, DECK, DECK);
  for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? 'rgba(70,30,20,.10)' : 'rgba(225,170,140,.10)'; c.fillRect((Math.random() - 0.5) * DECK, (Math.random() - 0.5) * DECK, 1 + Math.random() * 2, 0.6); }
  c.strokeStyle = '#D9CDBF';
  c.lineWidth = 0.55;
  for (let off = 36; off < 96; off += 8.5) { trace(c, Array.from({ length: 8 }, (_, i) => { const p = spot(i, half(i, off), off); return [p.x, p.z]; })); c.stroke(); }
  for (let side = 0; side < 8; side++) for (let k = -4; k <= 4; k++) {
    const [a, b] = [30, 100].map((off) => spot(side, (k / 4) * half(side, off), off));
    c.beginPath(); c.moveTo(a.x, a.z); c.lineTo(b.x, b.z); c.stroke();
  }
  const west = EDGE.slice(EDGE.findIndex(([x, z]) => x === -111 && z === -69), EDGE.findIndex(([x, z]) => x === -109 && z === 73) + 1);
  c.beginPath();
  west.forEach(([x, z]) => c.lineTo(x + 7, z));
  c.lineJoin = 'round';
  c.strokeStyle = '#C9C3B8'; c.lineWidth = 15.5; c.stroke();
  c.strokeStyle = '#6B6C6D'; c.lineWidth = 12.5; c.stroke();
  c.strokeStyle = '#DDB44A'; c.lineWidth = 0.35; c.stroke();
});

export function buildOutside(shell, { rough, glazed }) {
  const stay = (g, material, cast = true) => { const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; shell.add(m); return m; };
  // What stands on the square comes into view together with it.
  const group = new THREE.Group();
  const add = (g, material, cast = false) => { const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
  const pale = lambert('#D5D3CB', both);
  const brick = lambert('#8E5443', both);
  const grey = lambert('#A5A49D', both);

  // Behind every stand: a glass front on the square, a floor of red tiles over it with a rail,
  // and a wall with windows up to the seats.
  const [walls, edges, tiles, slopes] = [[], [], [], []];
  const rails = [];
  const reach = { 0: 60, 2: 41, 4: 60, 6: 41 };
  const window = (side, off, y0, y1, long, tile) => {
    const g = sheets(band(side, [[off, y0], [off, y1]], -long, long));
    [[-long, 0], [long, 0], [long, 1], [-long, 1]].forEach(([m, v], i) => g.attributes.uv.setXY(i, m / tile, v));
    stay(g, glazed, false);
  };
  for (const side of [0, 2, 4, 6]) {
    const long = reach[side];
    const floor = 15.4;
    walls.push(...band(side, [[41, GROUND], [41, GROUND + 0.8]], -long, long), ...band(side, [[41, GROUND + 4.6], [41, floor]], -long, long), ...band(side, [[43, floor], [43, floor + 1]], -long, long), ...band(side, [[43, floor + 3.8], [43, 22.4]], -long, long));
    for (const s of [-1, 1]) walls.push([spot(side, s * long, 41, GROUND), spot(side, s * long, 30.6, GROUND), spot(side, s * long, 30.6, 16), spot(side, s * long, 41, 21)]);
    window(side, 41, GROUND + 0.8, GROUND + 4.6, long, 44);
    window(side, 43, floor + 1, floor + 3.8, long, 44);
    tiles.push(...band(side, [[41, floor], [51, floor]], -long, long));
    edges.push(...band(side, [[41, floor - 0.5], [51, floor - 0.5], [51, floor + 0.5], [50.8, floor + 0.5], [50.8, floor]], -long, long));
    const n = Math.round(long / 2.4);
    for (let i = -n; i <= n; i++) rails.push([spot(side, (i / n) * long, 50.9, floor + 0.5), spot(side, (i / n) * long, 50.9, floor + 1.3)]);
    rails.push([spot(side, -long, 50.9, floor + 1.3), spot(side, long, 50.9, floor + 1.3)]);
    // Straight flights of steps along the front lead up to it.
    for (const s of [-1, 1]) {
      const m = s * (side % 4 ? 20 : 34);
      const [a, b] = [m, m + s * 16];
      for (const [d, y] of [[0, 0], [0, -0.7], [0, 1]]) slopes.push([spot(side, a, 51 + d, GROUND + y), spot(side, b, 51 + d, floor + y), spot(side, b, 54.4 + d, floor + y), spot(side, a, 54.4 + d, GROUND + y)].map((p, i) => (y === 1 && i > 1 ? spot(side, i === 2 ? b : a, 51.1, i === 2 ? floor + 1 : GROUND + 1) : p)));
      slopes.push([spot(side, a, 54.4, GROUND - 0.4), spot(side, b, 54.4, floor - 0.7), spot(side, b, 54.4, floor + 1), spot(side, a, 54.4, GROUND + 1)]);
      tiles.push(...band(side, [[50.9, floor], [54.4, floor]], Math.min(b, b + s * 3), Math.max(b, b + s * 3)));
    }
    for (let i = -6; i <= 6; i++) rails.push([spot(side, (i / 6) * long, 49.5, GROUND), spot(side, (i / 6) * long, 49.5, floor - 0.4)]);
  }
  stay(sheets(walls), pale);
  add(sheets(edges), lambert('#D5D3CB', both), true);
  add(sheets(tiles), brick);
  add(sheets(slopes), grey, true);
  group.add(tubes(rails, 0.1, lambert('#B9BCB8')));

  const shape = new THREE.Shape(EDGE.map(([x, z]) => new THREE.Vector2(x, -z)));
  shape.holes.push(new THREE.Path(Array.from({ length: 8 }, (_, i) => { const p = spot(i, half(i, 30.4), 30.4); return new THREE.Vector2(p.x, -p.z); })));
  const deck = new THREE.ShapeGeometry(shape);
  const { position, uv } = deck.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / DECK + 0.5, position.getY(i) / DECK + 0.5);
  add(deck.rotateX(-Math.PI / 2), lambert('#FFFFFF', { map: brickMap() })).position.y = GROUND - 0.03;

  // The wall under its edge: arches with shops in green glass in the west, plain elsewhere, with
  // a red band on top.
  const arcade = canvas(512, 128, (c) => {
    c.fillStyle = '#CFCBC0';
    c.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#2E3A38';
      c.fillRect(i * 128 + 14, 26, 100, 102);
      c.fillStyle = i % 2 ? '#2F8F83' : '#3E9F93';
      c.fillRect(i * 128 + 18, 34, 92, 40);
      c.fillStyle = '#5E7F7B';
      for (let k = 0; k < 4; k++) c.fillRect(i * 128 + 18 + k * 23.5, 80, 20, 48);
    }
  });
  arcade.wrapS = THREE.RepeatWrapping;
  const [front, plain, red, posts] = [[], [], [], []];
  EDGE.forEach(([x, z], i) => {
    const [a, b] = EDGE[(i + 1) % EDGE.length];
    const west = x < -108 && a < -108 && Math.abs(z) < 72 && Math.abs(b) < 72;
    const q = (y0, y1) => [V(x, y0, z), V(a, y0, b), V(a, y1, b), V(x, y1, z)];
    (west ? front : plain).push(q(-0.1, GROUND - 0.6));
    // Open to the steps and the ramps in the west.
    if ((x < -95 && a < -95 && Math.min(Math.abs(z), Math.abs(b)) > 68 && Math.max(Math.abs(z), Math.abs(b)) > 81.5) || (x < -110 && a < -110 && Math.abs(b) > 80)) return;
    red.push(q(GROUND - 0.6, GROUND + 1));
    const n = Math.max(1, Math.round(Math.hypot(a - x, b - z) / 3));
    for (let k = 0; k < n; k++) { const [px, pz] = [x + ((a - x) * k) / n, z + ((b - z) * k) / n]; posts.push([V(px, GROUND + 1, pz), V(px, GROUND + 1.5, pz)]); }
    posts.push([V(x, GROUND + 1.5, z), V(a, GROUND + 1.5, b)]);
  });
  const shops = sheets(front);
  for (let i = 0; i < shops.attributes.uv.count; i++) shops.attributes.uv.setXY(i, shops.attributes.position.getZ(i) / 34, i % 4 > 1 ? 1 : 0);
  add(shops, lambert('#FFFFFF', { map: arcade, ...both }), true);
  add(sheets(plain), lambert('#D5D3CB', both), true);
  add(sheets(red), lambert('#A23B31', both));
  group.add(tubes(posts, 0.05, lambert('#C9CDCB')));

  // The ramps, with red walls on both sides.
  const [road, sides] = [[], []];
  for (const [inner, outer] of RAMPS) {
    const n = 44;
    const [p, q] = [even(inner, n), even(outer, n)];
    const high = (k) => GROUND * Math.min(1, (1.06 * k) / n);
    for (let k = 0; k < n; k++) {
      const [y0, y1] = [high(k), high(k + 1)];
      const at = ([x, z], y) => V(x, y, z);
      road.push([at(p[k], y0 - 0.05), at(p[k + 1], y1 - 0.05), at(q[k + 1], y1 - 0.05), at(q[k], y0 - 0.05)]);
      sides.push([at(q[k], -0.1), at(q[k + 1], -0.1), at(q[k + 1], y1 + 1), at(q[k], y0 + 1)]);
    }
  }
  add(sheets(road), lambert('#77787A', both));
  add(sheets(sides), lambert('#A9483A', both), true);

  // Broad steps of brick in the west.
  const treads = [];
  for (const [a, b, c, d] of ARMS) {
    const n = 27;
    for (let k = 0; k < n; k++) {
      const at = (p, r, u, y) => V(p[0] + (r[0] - p[0]) * u, y, p[1] + (r[1] - p[1]) * u);
      const [u0, u1] = [k / n, (k + 1) / n];
      const y = GROUND * (1 - u1);
      treads.push([at(a, c, u0, y), at(b, d, u0, y), at(b, d, u1, y), at(a, c, u1, y), 1], [at(a, c, u0, GROUND * (1 - u0)), at(b, d, u0, GROUND * (1 - u0)), at(b, d, u0, y), at(a, c, u0, y), 0.7]);
      for (const [p, r] of [[a, c], [b, d]]) treads.push([at(p, r, u0, -0.1), at(p, r, u1, -0.1), at(p, r, u1, y + 0.8), at(p, r, u0, y + 0.8), 1.15]);
    }
  }
  add(sheets(treads), lambert('#94594A', { vertexColors: true, ...both }), true);

  // Boxes for the gates on the square, in yellow, blue and green, and three steel towers.
  const boxes = [[-84, 58, 0.5, '#E3A62B'], [-93, 36, 0.2, '#2C6F63'], [-84, -58, -0.5, '#E3A62B'], [-93, -36, -0.2, '#2C6F63'], [-68, 96, 0.9, '#2F5F9B'], [-68, -96, -0.9, '#2F5F9B'], [82, 72, -0.6, '#E3A62B'], [82, -72, 0.6, '#E3A62B'], [96, 32, 0, '#2F5F9B'], [96, -32, 0, '#2F5F9B'], [28, 108, 1.5, '#2C6F63'], [-28, -108, 1.5, '#2C6F63']];
  const stall = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 3.2, 7).translate(0, 1.6, 0), lambert('#FFFFFF'), boxes.length);
  const lid = new THREE.InstancedMesh(new THREE.BoxGeometry(3.8, 0.25, 8).translate(0, 3.3, 0), lambert('#E9EAE6'), boxes.length);
  const m = new THREE.Matrix4();
  boxes.forEach(([x, z, turn, color], i) => { for (const b of [stall, lid]) b.setMatrixAt(i, m.makeRotationY(turn).setPosition(x, GROUND, z)); stall.setColorAt(i, new THREE.Color(color)); });
  stall.castShadow = lid.castShadow = true;
  group.add(stall, lid);
  const steel = [];
  for (const [x, z, high, y] of [[-101, 62, 34, GROUND], [-101, -62, 34, GROUND], [-140, 84, 30, 0]]) {
    const corner = (k, h) => V(x + ((k & 1) * 2 - 1) * (1.6 - (h / high) * 0.8), y + h, z + (((k >> 1) & 1) * 2 - 1) * (1.6 - (h / high) * 0.8));
    for (let h = 0; h < high; h += 3.4) for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) steel.push([corner(a, h), corner(a, h + 3.4)], [corner(a, h), corner(b, h + 3.4)], [corner(a, h + 3.4), corner(b, h + 3.4)]);
  }
  group.add(tubes(steel, 0.09, lambert('#9BA1A3')));

  // By night green light washes the walls, the floor of red tiles and the edge of the square,
  // and white lamps shine up the masts. All of it is one sheet of light that only adds.
  const [place, light, faces] = [[], [], []];
  const GREEN = [0, 0.34, 0.045];
  // A sheet from at(0, 0) to at(1, 1) with nu by nv cells, as bright as `power` says.
  const wash = (at, nu, nv, power, tone = GREEN) => {
    const base = place.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = at(i / nu, j / nv);
      const k = power(i / nu, j / nv);
      place.push(p.x, p.y, p.z);
      light.push(...tone.map((c) => c * k));
      if (i < nu && j < nv) { const a = base + j * (nu + 1) + i; faces.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
    }
  };
  const bump = (x) => Math.max(0, 1 - Math.abs(x)) ** 2;
  for (const side of [0, 2, 4, 6]) {
    const long = reach[side];
    const main = side === 4 ? 1 : 0.55;
    const n = side % 4 ? 48 : 72;
    const wave = (u) => 0.55 + 0.45 * Math.cos(u * (side % 4 ? 8 : 12) * 2 * Math.PI) ** 2;
    const across = (u) => (2 * u - 1) * long;
    wash((u, v) => spot(side, across(u), 42.9 + 0.2, 15.45 + v * 6.9), n, 4, (u, v) => main * wave(u) * (0.35 + 0.65 * v));
    wash((u, v) => spot(side, across(u), 43 + v * 7.7, 15.5), n, 4, (u, v) => main * (0.15 + 0.7 * v * v));
    wash((u, v) => spot(side, across(u), 51.06, 14.9 + v), n, 1, () => main * 0.4);
    // Warm white light at the doors under it.
    wash((u, v) => spot(side, across(u), 41.1, GROUND + 0.1 + v * 6), n, 4, (u, v) => 0.4 * Math.cos(u * (side % 4 ? 5 : 7) * Math.PI) ** 6 * (1 - v), [1, 0.86, 0.7]);
  }
  // The back of the press rooms.
  wash((u, v) => spot(4, (2 * u - 1) * 27.8, 48.15, 23.1 + v * (6.1 - 1.8 * (2 * u - 1) ** 2)), 28, 4, (u, v) => 1 + 0.5 * (1 - v));
  // Along the edge of the square, strongest at both ends.
  EDGE.forEach(([x, z], i) => {
    const [a, b] = EDGE[(i + 1) % EDGE.length];
    // Not on the arms where the steps begin.
    if (Math.abs(x) > 108 && Math.abs(z) > 72 && Math.abs(b) > 68) return;
    const strong = (pz) => Math.min(1, Math.max(0, (Math.abs(pz) - 62) / 40)) * (0.55 + 0.45 * Math.cos(pz / 7));
    const at = (u) => [x + (a - x) * u, z + (b - z) * u];
    wash((u, v) => { const [px, pz] = at(u); const s = 1 - (v * 13) / Math.hypot(px, pz); return V(px * s, GROUND + 0.12, pz * s); }, 4, 5, (u, v) => 0.55 * strong(at(u)[1]) * (1 - v) ** 1.6);
    wash((u, v) => { const [px, pz] = at(u); const s = 1 - 0.15 / Math.hypot(px, pz); return V(px * s, GROUND + 0.1 + v * 0.95, pz * s); }, 4, 1, (u) => 0.8 * strong(at(u)[1]));
  });
  for (const x of [-63, 63]) for (const z of [-76, 76]) wash((u, v) => V(x + (u - 0.5) * 24, GROUND + 0.16, z + (v - 0.5) * 24), 12, 12, (u, v) => 1.3 * bump(Math.hypot(u - 0.5, v - 0.5) * 2) ** 1.5, [0.9, 0.97, 1]);
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  sheet.setAttribute('color', new THREE.Float32BufferAttribute(light, 3));
  sheet.setIndex(faces);
  const shine = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...both }));
  group.add(shine);
  const night = (dark) => { shine.visible = dark > 0.02; shine.material.color.setScalar(dark); };

  const lit = buildTown(group, { rough, edge: EDGE });
  return { group, lit, night };
}
