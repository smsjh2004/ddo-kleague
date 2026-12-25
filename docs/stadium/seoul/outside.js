// The outside of 서울월드컵경기장: the round deck with its ramps and drums (street map and
// aerial photos) and the open frame under the roof. town.js has everything around it.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { BACK, topOf, UPPER } from './seats.js';
import { buildTown } from './town.js';
import { at, half, sheet, spot, turnOf } from './ring.js';

const { lerp } = THREE.MathUtils;
export const DECK = 7.4;
const [DX, DZ] = [139.5, 152];
const [, TOP_Y] = topOf(UPPER);
const both = THREE.DoubleSide;
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });

export function buildOutside(root, { rough }) {
  const town = buildTown(rough);
  const add = (g, material, cast = true, to = root) => { const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m; };
  const concrete = lambert('#A9A59C', { side: both });
  const pale = lambert('#C4C0B6', { side: both });
  const dark = lambert('#3F4347', { side: both });
  const slabs = canvas(256, 256, (c) => {
    c.fillStyle = '#9A8877';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 64; i++) { const g = 150 + Math.random() * 22; c.fillStyle = `rgb(${g},${g - 18},${g - 34})`; c.fillRect((i % 8) * 32 + 1, Math.floor(i / 8) * 32 + 1, 30, 30); }
  });
  slabs.wrapS = slabs.wrapT = THREE.RepeatWrapping;
  slabs.repeat.set(1 / 12, 1 / 12);
  const oval = (r, n = 120) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 2 * Math.PI; return new THREE.Vector2(Math.cos(a) * (DX + r), Math.sin(a) * (DZ + r)); });
  const shape = new THREE.Shape(oval(0));
  const hole = new THREE.Path();
  for (let i = 0; i <= 160; i++) { const p = at((i / 160) * 2 * Math.PI, 33); if (i) hole.lineTo(p.x, p.z); else hole.moveTo(p.x, p.z); }
  shape.holes.push(hole);
  add(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ map: slabs, side: both }), false).position.y = DECK;

  // The deck's round wall: bays with openings to the shops and car park below.
  const round = (y0, y1, r, map, repeat) => {
    const pts = oval(r);
    const [position, uv, index] = [[], [], []];
    pts.forEach((p, i) => { position.push(p.x, y0, p.y, p.x, y1, p.y); uv.push((i / 120) * repeat, 0, (i / 120) * repeat, 1); if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return add(g, map);
  };
  const bays = canvas(512, 128, (c) => {
    c.fillStyle = '#B9B4A9';
    c.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ['#2B2F33', '#4A5A62', '#2B2F33', '#52626A'][i];
      c.fillRect(i * 128 + 12, 38, 104, 90);
      c.fillStyle = 'rgba(255,240,205,.5)';
      if (i % 2) for (let k = 0; k < 4; k++) c.fillRect(i * 128 + 16 + k * 25, 44, 21, 80);
    }
    c.fillStyle = '#D0CCC2';
    c.fillRect(0, 0, 512, 12);
  });
  bays.wrapS = THREE.RepeatWrapping;
  const shops = new THREE.MeshLambertMaterial({ map: bays, side: both, emissive: '#FFE9BF', emissiveMap: bays, emissiveIntensity: 0 });
  round(0, DECK + 1.1, 0, shops, 22);
  round(DECK, DECK + 1.1, -0.35, pale, 1);

  // Behind the frame: rooms, floors, and the sloping underside of the upper stand.
  const rooms = canvas(1024, 128, (c) => {
    c.fillStyle = '#6B6B69';
    c.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 16; i++) {
      c.fillStyle = ['#2E3438', '#8A8780', '#3C484F', '#2E3438'][(i * 3) % 4];
      c.fillRect(i * 64 + 5, 26, 54, 102);
      c.fillStyle = 'rgba(255,236,196,.55)';
      if (i % 4 === 2) c.fillRect(i * 64 + 9, 32, 46, 60);
    }
  });
  rooms.wrapS = THREE.RepeatWrapping;
  rooms.repeat.set(4, 1);
  const inner = new THREE.MeshLambertMaterial({ map: rooms, side: both, emissive: '#FFE2B0', emissiveMap: rooms, emissiveIntensity: 0 });
  const [backOff] = topOf(BACK);
  for (const [y0, y1, off] of [[DECK, 15.4, 46], [16.3, 22.6, 47], [23.4, 29.6, 53.4]]) add(sheet(() => [[off, y0], [off, y1]]), inner);
  for (const [y, from, to] of [[16.2, backOff + 3.2, 61], [23.3, 44.5, 61], [30.4, 55, 60.5]]) add(sheet(() => [[from, y], [to, y], [to, y - 0.9], [from, y - 0.9]]), pale);
  add(sheet(() => [[36.4, 16.5], [58.8, TOP_Y - 0.9], [58.8, TOP_Y + 0.4]]), concrete);
  const [posts, slim, rails] = [[], [], []];
  const kiosks = [];
  const steps = [];
  for (let side = 0; side < 8; side++) {
    const long = half(side, 60);
    const n = side % 2 ? 4 : side % 4 ? 13 : 17;
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1;
      const m = u * long;
      posts.push([spot(side, m, 60, DECK), spot(side, m, 60, 33.5)], [spot(side, m, 51.5, DECK), spot(side, m, 51.5, 27)]);
      slim.push([spot(side, m, 60, 30), spot(side, m, 47, 22.6)], [spot(side, m, 60, 33), spot(side, m, 65.4, 35.4 + (side % 2 ? 0.4 : 7.4) * (1 - u * u))]);
      if (side % 2) continue;
      const next = (((i + 1.5) / n) * 2 - 1) * long;
      if (i % 4 === 1 && i < n - 1) {
        // Stairs from the deck up to the first floor, outside the columns.
        for (let k = 0; k < 14; k++) steps.push([side, lerp(m, next * 1.6 - m * 0.6, k / 13), 63.2, lerp(DECK, 16, k / 13)]);
        for (const off of [61.7, 64.7]) for (const h of [0.2, 1.1]) rails.push([spot(side, m, off, DECK + h), spot(side, next * 1.6 - m * 0.6, off, 16 + h)]);
      }
      if (i % 4 === 3) kiosks.push([side, m, 65]);
    }
    for (const y of [16.2, 23.3]) for (const h of [0.5, 1.05]) rails.push([spot(side, -half(side, 61), 61, y + h), spot(side, half(side, 61), 61, y + h)]);
  }
  root.add(tubes(posts, 0.62, concrete), tubes(slim, 0.4, concrete), tubes(rails, 0.05, dark));
  const m = new THREE.Matrix4();
  const flights = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.5, 3), concrete, steps.length);
  steps.forEach(([side, a, off, y], i) => { const p = spot(side, a, off); flights.setMatrixAt(i, m.makeRotationY(turnOf(side)).setPosition(p.x, y, p.z)); });
  flights.castShadow = true;
  root.add(flights);
  // Red gates on the deck, numbered around the building.
  kiosks.forEach(([side, a, off], i) => {
    const red = lambert('#A8242C');
    const sign = new THREE.MeshLambertMaterial({ map: canvas(256, 96, (c) => { c.fillStyle = '#A8242C'; c.fillRect(0, 0, 256, 96); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 60px "IBM Plex Sans KR", sans-serif'; c.fillText('출입구', 128, 50); }) });
    const box = new THREE.Mesh(new THREE.BoxGeometry(7, 2.8, 2.6), [red, red, red, red, red, sign]);
    box.position.copy(spot(side, a, off, DECK + 1.4));
    box.rotation.y = turnOf(side);
    box.name = `gate${i}`;
    box.castShadow = true;
    root.add(box);
  });
  // A wide ramp down to the red square in the north and stairs to the car park in the east.
  const slope = (x, z, dx, dz, wide, long, treads, to = root, skins = [pale, concrete]) => {
    const [ox, oz] = [-dz * (wide / 2), dx * (wide / 2)];
    const V = (k, s, y) => new THREE.Vector3(x + dx * k + ox * s, y, z + dz * k + oz * s);
    const quad = (a, b, c, d) => [a, b, c, a, c, d];
    const put = (pts, material) => { const g = new THREE.BufferGeometry().setFromPoints(pts); g.computeVertexNormals(); add(g, material, true, to); };
    const top = [];
    for (let i = 0; i < treads; i++) {
      const [k0, k1] = [(i / treads) * long, ((i + 1) / treads) * long];
      const [y0, y1] = [DECK * (1 - i / treads), DECK * (1 - (i + 1) / treads) + 0.04];
      top.push(...quad(V(k0, -1, y0), V(k0, 1, y0), V(k1, 1, y0), V(k1, -1, y0)), ...quad(V(k1, -1, y0), V(k1, 1, y0), V(k1, 1, y1), V(k1, -1, y1)));
    }
    put(top, skins[0]);
    for (const s of [-1, 1]) put(quad(V(0, s, 0), V(long, s, 0), V(long, s, 1), V(0, s, DECK + 1.1)), skins[1]);
  };
  slope(2, -DZ + 1, 0, -1, 37, 42, 28);
  slope(DX - 4, 10, 1, 0, 14, 28, 24);
  // These come and go with the land, so they have paint of their own.
  const [stone, rock, iron] = ['#C4C0B6', '#A9A59C', '#3F4347'].map((color) => lambert(color, { side: both }));
  // The bridge over the main road to the park, open in the middle.
  const bridge = new THREE.Shape([[-41, 140], [47, 140], [44, 310], [-39, 310]].map(([x, z]) => new THREE.Vector2(x, z)));
  bridge.holes.push(new THREE.Path([[-17, 186], [21, 186], [21, 228], [-17, 228]].map(([x, z]) => new THREE.Vector2(x, z))));
  const slab = new THREE.ExtrudeGeometry(bridge, { depth: 1.1, bevelEnabled: false }).rotateX(Math.PI / 2);
  add(slab, lambert('#D6D2C8', { side: both }), true, town).position.y = DECK - 0.02;
  const [walls, piers] = [[], []];
  for (const loop of [[[-39.5, 152], [-38, 309], [43, 309], [45.5, 152]], [[-17, 186], [21, 186], [21, 228], [-17, 228], [-17, 186]]]) {
    for (let i = 0; i < loop.length - 1; i++) {
      const [[a, b], [c, d]] = [loop[i], loop[i + 1]];
      for (const h of [0.35, 0.7, 1.05]) walls.push([new THREE.Vector3(a, DECK + h, b), new THREE.Vector3(c, DECK + h, d)]);
    }
  }
  for (const z of [172, 194, 226, 250, 276, 300]) for (const x of [-32, 36]) piers.push([new THREE.Vector3(x, 0, z), new THREE.Vector3(x, DECK - 1, z)]);
  town.add(tubes(walls, 0.06, iron), tubes(piers, 0.9, rock));
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(5, 0.4, 62), lambert('#4C5964'));
  canopy.position.set(40, DECK + 4.2, 268);
  canopy.castShadow = true;
  town.add(canopy);
  slope(3, 309, 0, 1, 40, 22, 18, town, [stone, rock]);
  // Four round ramps stand against the deck, each turning up around a hollow core.
  for (const [x, z] of [[-94, -124], [98, -119], [97, 109], [-94, 108]]) {
    const [turns, rails2] = [[], []];
    const R = 11.4;
    for (let i = 0; i < 72; i++) {
      const [a, b] = [i, i + 1].map((k) => (k / 72) * 4 * Math.PI);
      const [ya, yb] = [i, i + 1].map((k) => (k / 72) * (DECK + 0.4));
      const p = (r, t, y) => new THREE.Vector3(x + Math.cos(t) * r, y, z + Math.sin(t) * r);
      turns.push(p(5, a, ya), p(R, a, ya), p(R, b, yb), p(5, a, ya), p(R, b, yb), p(5, b, yb));
      for (const r of [5, R]) turns.push(p(r, a, ya - 0.5), p(r, a, ya + 1), p(r, b, yb + 1), p(r, a, ya - 0.5), p(r, b, yb + 1), p(r, b, yb - 0.5));
      if (i % 6 === 0) rails2.push([p(R - 0.4, a, 0), p(R - 0.4, a, DECK)]);
    }
    const g = new THREE.BufferGeometry().setFromPoints(turns);
    g.computeVertexNormals();
    add(g, pale);
    root.add(tubes(rails2, 0.3, concrete));
  }
  // A round vent among the trees in the south-east, and the pool around the north-east ramp.
  const disc = (x, z, r0, r1, y, material) => add(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), material, true, town).position.set(x, y, z);
  disc(134, 159, 0, 11, 3, rock);
  disc(98, -119, 11.4, 15, 0.5, lambert('#3F8E93', { side: both }));
  town.add(tubes(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 2 * Math.PI; return [new THREE.Vector3(134 + Math.cos(a) * 10.6, 0, 159 + Math.sin(a) * 10.6), new THREE.Vector3(134 + Math.cos(a) * 10.6, 3, 159 + Math.sin(a) * 10.6)]; }), 0.35, iron));
  return { group: town, flags: [], lit: [shops, inner] };
}
