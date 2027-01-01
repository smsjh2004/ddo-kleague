// The outside of 문수축구경기장: 64 concrete frames under the stands, open walkways between them,
// red stairs, the main building in the west, and the park and the city around.
import * as THREE from '../three.js';
import { tubes } from '../shape.js';
import { print } from '../parts.js';
import { ticket } from '../field.js';
import { boxes, buildOffice, buildShops, plainWall } from './glass.js';
import { GROUND, RING, sheets } from './ring.js';
import { buildTown } from './town.js';

const FACE = '"IBM Plex Sans KR", sans-serif';
const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Floors of the walkways: the square, the middle stand and the upper one.
export const DECKS = [GROUND, 12, 17.7];
const ALL = [-5, 59];

// What belongs to the building goes into `body`; the rest comes back as a group of its own, as
// the page fades it out.
export function buildOutside(body, { rough, kit }) {
  const group = new THREE.Group();
  const add = (g, material, cast = false, into = body) => {
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  };
  const concrete = lambert('#B9B6AD', { ...both, vertexColors: true });
  // A frame as a flat shape [off, y], as thick as a pillar, at every mast line.
  const frames = [];
  const SHAPE = [[[30.4, GROUND - 1], [32.2, GROUND - 1], [32.2, 19.6], [30.4, 19]], [[30.4, 19], [32.2, 19.6], [33.4, 21.4], [30.8, 22.1]], [[30.8, 22.1], [33.4, 21.4], [38.9, 27.2], [38.9, 28.6]], [[20.6, GROUND - 1], [21.8, GROUND - 1], [21.8, 15], [20.6, 14.5]]];
  for (let u = -5; u < 59; u++) {
    const n = RING.turnOf(u);
    const side = V(Math.cos(n), 0, -Math.sin(n));
    for (const quad of SHAPE) {
      const at = (s) => quad.map(([off, y]) => RING.spot(u, off, y).addScaledVector(side, s * 0.45));
      const [p, q] = [at(-1), at(1)];
      frames.push([...p, 0.9], [...q, 0.9]);
      for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; frames.push([p[i], p[k], q[k], q[i], 1]); }
    }
  }
  add(sheets(frames), concrete, true);
  // The steps of the upper stand seen from below, and the walkways with their rails.
  const back = [];
  for (let r = 0; r < 17; r++) { const [o, y] = [25 + r * 0.8, 18.5 + (r - 1) * 0.61]; back.push([o, y - 0.3, 0.66], [o + 0.8, y - 0.3, 0.95]); }
  add(sheets(RING.band(back, ...ALL)), concrete);
  add(sheets(RING.band([[24.4, DECKS[2] - 0.35], [32.6, DECKS[2] - 0.35, 0.7], [32.6, DECKS[2] + 0.1, 1], [24.4, DECKS[2] + 0.02, 0.9]], ...ALL)), concrete);
  add(sheets(RING.band([[22, DECKS[1] - 0.4], [33.4, DECKS[1] - 0.4, 0.7], [33.4, DECKS[1] + 0.1, 1], [22, DECKS[1] + 0.02, 0.9]], ...ALL)), concrete);
  const shops = buildShops(add, body, 22.6, DECKS[1] - 0.4);
  const rear = sheets(RING.band([[26.2, DECKS[1]], [26.2, DECKS[2] - 0.3]], ...ALL));
  const at = rear.attributes.uv;
  for (let i = 0; i < at.count; i += 4) { const from = Math.round(at.getX(i)); const wide = Math.max(1, Math.round((at.getX(i + 1) - at.getX(i)) * 0.8)); [[0, 0], [wide, 0], [wide, 1], [0, 1]].forEach(([x, y], k) => at.setXY(i + k, from + x, y)); }
  add(rear, plainWall());

  const [rails, fence] = [[], []];
  const rail = (list, line, tall, bars) => { for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; for (const h of bars) list.push([a.clone().setY(a.y + h), b.clone().setY(b.y + h)]); list.push([a, a.clone().setY(a.y + tall)]); } };
  const round = (off, y, k = 2) => Array.from({ length: 64 * k + 1 }, (_, i) => RING.spot(-5 + i / k, off, y));
  rail(rails, round(32.5, DECKS[2], 3), 1.1, [0.35, 0.72, 1.1]);
  rail(rails, round(33.3, DECKS[1], 3), 1.1, [0.35, 0.72, 1.1]);
  // Upright bars: close together on top of the stand, wider on the walkways and in the fence.
  const [upright, posts] = [[], []];
  const close = (list, off, y, tall, step) => { const n = Math.round(RING.metres(59, off) / (rough ? step * 2.5 : step)); for (let i = 0; i < n; i++) { const p = RING.spot(RING.bayAt((i * RING.metres(59, off)) / n, off), off, y); list.push([p, p.clone().setY(y + tall)]); } };
  close(upright, 38.75, 28.8, 1.4, 0.3);
  close(upright, 33.3, DECKS[1], 1.1, 0.45);
  close(upright, 32.5, DECKS[2], 1.1, 0.45);
  close(posts, 47, GROUND + 0.15, 1.95, 0.4);
  // The fence round the walkway, and the white one on top of the stand.
  rail(fence, round(47, GROUND, rough ? 2 : 4), 2.1, [0.15, 2.1]);
  rail(rails, round(38.75, 28.7, rough ? 2 : 6), 1.5, [0.1, 0.8, 1.5]);

  const steps = [];
  // Stairs: grey steps and landings on red beams, up from the square to a landing between the
  // frames, and on to the next floor.
  const [beams, plates] = [[], []];
  const grip = [];
  const bar = (p, q) => {
    for (const h of [0.12, 1.05]) grip.push([p.clone().setY(p.y + h), q.clone().setY(q.y + h)]);
    const n = Math.max(1, Math.round(p.distanceTo(q) / (rough ? 0.9 : 0.3)));
    for (let i = 0; i <= n; i++) { const s = p.clone().lerp(q, i / n); grip.push([s.clone().setY(s.y + 0.12), s.clone().setY(s.y + 1.05)]); }
  };
  const beam = (p, q, deep = 0.42) => {
    const out = V(q.z - p.z, 0, p.x - q.x).normalize().multiplyScalar(0.09);
    const [l, r] = [-1, 1].map((s) => [p, q].map((v) => v.clone().addScaledVector(out, s)));
    const down = (v) => v.clone().setY(v.y - deep);
    for (const [a, b] of [l, r]) beams.push([down(a), down(b), b, a, 1]);
    beams.push([l[0], l[1], r[1], r[0], 1], [down(l[0]), down(l[1]), down(r[1]), down(r[0]), 0.6]);
  };
  for (let u = -4; u < 59; u += 4) {
    if (u > 28 && u < 37) continue;
    const WIDE = 2;
    const flight = (u0, y0, u1, y1, off) => {
      const [a, b, c, d] = [RING.spot(u0, off, y0), RING.spot(u1, off, y1), RING.spot(u1, off + WIDE, y1), RING.spot(u0, off + WIDE, y0)];
      const turn = Math.atan2(b.x - a.x, b.z - a.z);
      const n = 16;
      const deep = Math.hypot(b.x - a.x, b.z - a.z) / n;
      for (let i = 0; i < n; i++) { const p = a.clone().add(d).lerp(b.clone().add(c), (i + 0.5) / n).multiplyScalar(0.5); plates.push([p.x, y0 + ((y1 - y0) * (i + 1)) / n - 0.05, p.z, turn, WIDE, 0.1, deep + 0.04]); }
      beam(a, b); beam(d, c);
      bar(a, b); bar(d, c);
    };
    const land = (u0, u1, y, off, open) => {
      const q = [RING.spot(u0, off, y), RING.spot(u1, off, y), RING.spot(u1, off + WIDE, y), RING.spot(u0, off + WIDE, y)];
      const low = q.map((p) => p.clone().setY(y - 0.12));
      steps.push([...q, 1], [...low, 0.55], [low[3], low[2], q[2], q[3], 0.9], [low[0], low[1], q[1], q[0], 0.9]);
      for (const [p, r] of [[low[0], low[1]], [low[3], low[2]], [low[0], low[3]], [low[1], low[2]]]) beam(p, r, 0.34);
      bar(q[3], q[2]);
      if (!open) bar(q[0], q[1]);
    };
    flight(u + 0.12, GROUND, u + 0.95, 9.5, 35.5);
    land(u + 0.95, u + 1.25, 9.5, 35.5);
    flight(u + 1.25, 9.5, u + 2.05, 12.05, 35.5);
    land(u + 2.05, u + 2.5, 12.05, 33.4, true);
    land(u + 2.05, u + 2.5, 12.05, 35.5, true);
  }
  add(sheets(steps), lambert('#B5B4AE', { ...both, vertexColors: true }), true);
  body.add(boxes(plates, lambert('#BDBCB6')));
  add(sheets(beams), lambert('#B4232C', { ...both, vertexColors: true }), true);
  body.add(tubes(grip, 0.022, lambert('#AEB3B7')), tubes(rails, 0.03, lambert('#E3E7EA')), tubes(upright, 0.014, lambert('#DADFE3')));
  group.add(tubes(fence, 0.03, lambert('#E3E7EA')), tubes(posts, 0.014, lambert('#DADFE3')));

  // Tall banners hang between the frames beside the squares in the north-west and the south-west.
  const poster = (paper, ink, word) => lambert('#FFFFFF', { ...both, map: print(512, 1024, (c) => {
    c.fillStyle = paper;
    c.fillRect(0, 0, 512, 1024);
    c.fillStyle = ink;
    c.globalAlpha = 0.14;
    for (let i = -2; i < 9; i++) { c.beginPath(); c.moveTo(0, i * 150); c.lineTo(512, i * 150 - 260); c.lineTo(512, i * 150 - 190); c.lineTo(0, i * 150 + 70); c.fill(); }
    c.globalAlpha = 1;
    if (word === '또직관') ticket(c, 256, 360, 210, '#FFFFFF', paper);
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 ${word === '또직관' ? 130 : 110}px ${FACE}`;
    c.fillText(word, 256, word === '또직관' ? 620 : 512, 460);
  }) });
  const prints = [poster(kit, '#FFD400', 'ULSAN'), poster('#0F2F80', '#FFFFFF', '또직관')];
  const hung = [[], []];
  [20, 21, 22, 23, 24, 38, 39, 40, 41, 42, 43, 9, 54].forEach((u, i) => hung[i % 2].push(u));
  hung.forEach((list, k) => {
    const LINE = [[38.95, 28.2], [37.2, 24.6], [35.3, 21.2], [33.9, 17.8], [33.5, 13.8]];
    const quads = list.flatMap((u) => LINE.slice(1).map(([o, y], i) => { const [p, h] = LINE[i]; return [RING.spot(u + 0.95, p, h), RING.spot(u + 0.05, p, h), RING.spot(u + 0.05, o, y), RING.spot(u + 0.95, o, y)]; }));
    const mesh = add(sheets(quads), prints[k], true);
    quads.forEach((_, n) => { const i = n % 4; [[0, 1 - i / 4], [1, 1 - i / 4], [1, 0.75 - i / 4], [0, 0.75 - i / 4]].forEach(([x, y], q) => mesh.geometry.attributes.uv.setXY(n * 4 + q, x, y)); });
  });

  const office = buildOffice(group);

  const town = new THREE.Group();
  town.position.y = GROUND;
  group.add(town);
  const { lit } = buildTown(town, { rough });
  return { group, lit: [office, shops, ...lit] };
}
