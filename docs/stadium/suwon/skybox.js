// The floor of skyboxes between the two west stands, and the control room over them. Read off
// view photos: white walls part the boxes, each has seats on a balcony before its glass, and
// under them, behind W5, is the entrance for guests. The foundation counts 175 seats outside and
// 50 inside; how many boxes there are, and what their rooms look like, is a guess.
import * as THREE from '../three.js';
import { canvas } from '../shape.js';
import { handrail } from '../parts.js';
import { at, facing, sweep, walk } from './ring.js';

const { lerp } = THREE.MathUtils;
const FLOOR = 10.7;
const GLASS = 21.9;
const DEEP = 5;
const HIGH = 2.7;
const BOXES = 18;
const SPAN = 66;
const WIDE = (2 * SPAN) / BOXES;
const { angle } = walk(19);
// Where box i starts, from south to north as seen from above going clockwise.
const edge = (i) => angle('W', -SPAN + i * WIDE);
const TERRACE = [angle('W', -5.6), angle('W', 5.6)];

// Two rows of five on each balcony; five boxes have one seat less.
export function skyboxSeats() {
  const seats = [];
  for (let i = 0; i < BOXES; i++) {
    for (const row of [0, 1]) {
      const n = row && i % 4 === 1 ? 4 : 5;
      for (let k = 0; k < n; k++) {
        const t = lerp(edge(i), edge(i + 1), 0.5 + ((k - (n - 1) / 2) * 0.62) / WIDE);
        const p = at(t, 19.15 + row * 0.9, FLOOR + row * 0.35);
        seats.push({ x: p.x, y: p.y, z: p.z, t, ry: facing(t), row, line: row + 1, along: 0, zone: 'W', section: String.fromCharCode(65 + i), level: 1, back: true, home: false, away: false, open: false, sky: true, patch: 'sky' });
      }
    }
  }
  return seats;
}
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });

export function buildSkyboxes(root, bars) {
  const both = { side: THREE.DoubleSide };
  const white = lambert('#E6E8E8', both);
  const add = (g, material, cast = false) => { const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
  const [t0, t1] = [edge(0), edge(BOXES)];
  add(sweep(() => [[27, FLOOR - 0.4], [18.2, FLOOR - 0.4], [18.2, FLOOR + 0.28], [18.4, FLOOR + 0.28], [18.4, FLOOR]], t0, t1, 90), white, true);
  add(sweep(() => [[18.4, FLOOR], [19.55, FLOOR], [19.55, FLOOR + 0.35], [20.75, FLOOR + 0.35], [20.75, FLOOR], [GLASS, FLOOR]], t0, t1, 90), lambert('#8E9294', both));
  const rail = (a, b) => handrail({ at: (t, off, y) => at(t, off + 18.25, y) }, bars, a, b, FLOOR + 0.12);
  rail(t0, t1);

  // The entrance behind W5 with its two wooden doors, under a slab that juts out.
  const FRONT = 14.4;
  add(sweep(() => [[18.4, FLOOR - 0.4], [FRONT, FLOOR - 0.4], [FRONT, FLOOR - 0.05], [18.4, FLOOR - 0.05]], ...TERRACE, 14), white, true);
  const lobby = canvas(1024, 256, (c) => {
    c.fillStyle = '#DDE2E2';
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = '#6E4B36';
    for (const x of [60, 850]) c.fillRect(x, 30, 114, 226);
    c.fillStyle = '#33464F';
    c.fillRect(330, 40, 364, 120);
    c.fillStyle = '#4B6470';
    c.fillRect(338, 48, 172, 104);
    c.fillRect(516, 48, 170, 104);
  });
  const hall = add(new THREE.BoxGeometry(10.4, 3.4, 2.6), white, true);
  at(Math.PI, 17.3, FLOOR - 2.1, hall.position);
  hall.rotation.y = facing(Math.PI);
  const face = add(new THREE.PlaneGeometry(10.4, 2.6), lambert('#FFFFFF', { map: lobby }));
  at(Math.PI, 15.98, FLOOR - 1.7, face.position);
  face.rotation.y = facing(Math.PI);

  // One set of parts, repeated in every box. In a box, z points to the pitch from the glass.
  const spots = Array.from({ length: BOXES }, (_, i) => (edge(i) + edge(i + 1)) / 2);
  const walls = Array.from({ length: BOXES + 1 }, (_, i) => edge(i));
  const m = new THREE.Matrix4();
  const repeat = (g, material, places = spots, cast = false) => {
    const mesh = new THREE.InstancedMesh(g, material, places.length);
    places.forEach((t, i) => { const p = at(t, GLASS, FLOOR); mesh.setMatrixAt(i, m.makeRotationY(facing(t)).setPosition(p.x, p.y, p.z)); });
    mesh.frustumCulled = false;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  const room = WIDE - 0.1;
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  // The walls between boxes run out over the balcony and slope down to the rail.
  const fin = new THREE.Shape([[-DEEP, 0], [3.35, 0], [3.35, 1.15], [2.1, HIGH], [-DEEP, HIGH]].map(([z, y]) => new THREE.Vector2(z, y)));
  repeat(new THREE.ExtrudeGeometry(fin, { depth: 0.16, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.08, 0, 0), white, walls, true);

  const back = canvas(1024, 384, (c) => {
    c.fillStyle = '#D8CDBC';
    c.fillRect(0, 0, 1024, 384);
    c.fillStyle = '#8A6A4C';
    c.fillRect(300, 0, 440, 384);
    c.strokeStyle = 'rgba(50,30,15,.35)';
    c.lineWidth = 3;
    for (let x = 300; x <= 740; x += 44) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 384); c.stroke(); }
    c.fillStyle = '#12161C';
    c.fillRect(400, 96, 240, 138);
    c.fillStyle = '#2E7D3B';
    c.fillRect(408, 104, 224, 122);
    c.fillStyle = '#5D4634';
    c.fillRect(840, 84, 128, 300);
    c.fillStyle = '#D9D4C8';
    c.fillRect(852, 230, 10, 28);
    // A sideboard for food, with a fridge beside it.
    c.fillStyle = '#F2F0EB';
    c.fillRect(48, 238, 210, 146);
    c.fillStyle = '#3A3F45';
    c.fillRect(48, 228, 210, 12);
    c.fillRect(196, 252, 54, 126);
    const glow = c.createLinearGradient(0, 0, 0, 200);
    glow.addColorStop(0, 'rgba(255,236,196,.55)');
    glow.addColorStop(1, 'rgba(255,236,196,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 1024, 200);
  });
  const ceiling = canvas(256, 256, (c) => {
    c.fillStyle = '#C9C6BE';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#FFF6DF';
    for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { c.beginPath(); c.arc(32 + i * 64, 76 + k * 104, 8, 0, 7); c.fill(); }
  });
  const shining = (map) => lambert('#FFFFFF', { map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0.2 });
  const lit = [shining(back), shining(ceiling)];
  repeat(new THREE.PlaneGeometry(room, HIGH).translate(0, HIGH / 2, 0.06 - DEEP), lit[0]);
  repeat(new THREE.PlaneGeometry(room, DEEP + 0.7).rotateX(Math.PI / 2).translate(0, HIGH, 0.35 - DEEP / 2), lit[1]);
  repeat(new THREE.PlaneGeometry(room, DEEP).rotateX(-Math.PI / 2).translate(0, 0.02, -DEEP / 2), lambert('#3B4658'));
  const sofa = lambert('#5C6C82');
  for (const g of [box(2.3, 0.42, 0.8, -1.7, 0.21, -3.1), box(2.3, 0.45, 0.2, -1.7, 0.62, -3.42), box(0.18, 0.6, 0.8, -2.86, 0.3, -3.1), box(0.18, 0.6, 0.8, -0.54, 0.3, -3.1)]) repeat(g, sofa);
  repeat(box(1.2, 0.05, 0.6, -1.7, 0.42, -2.1), lambert('#E7E2D8'));
  repeat(box(1, 0.4, 0.4, -1.7, 0.2, -2.1), lambert('#6B5340'));
  // A bar with three stools along the glass.
  repeat(box(3.4, 0.05, 0.42, 1.2, 1.05, -0.4), lambert('#6B5340'));
  for (const x of [0.1, 1.2, 2.3]) {
    repeat(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 14).translate(x, 0.76, -0.95), lambert('#7C2632'));
    repeat(new THREE.CylinderGeometry(0.03, 0.16, 0.74, 8).translate(x, 0.37, -0.95), lambert('#A9AEB2'));
  }
  // Sliding glass doors in dark frames.
  const frame = lambert('#3A4148');
  const n = 5;
  for (let i = 0; i <= n; i++) repeat(box(0.07, HIGH, 0.09, (i / n - 0.5) * (room - 0.1), HIGH / 2, 0), frame);
  for (const y of [0.05, 2.15, HIGH - 0.05]) repeat(box(room, 0.09, 0.09, 0, y, 0), frame);
  repeat(new THREE.PlaneGeometry(room, HIGH).translate(0, HIGH / 2, 0.01), new THREE.MeshStandardMaterial({ color: '#BFD8E4', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false, ...both }));
  return lit;
}

// A window band under a wider storey with a strip of windows, between two tall piers.
export function controlRoom({ off, y, half, deep, high }) {
  const group = new THREE.Group();
  const add = (g, material) => { const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; group.add(m); };
  const [grey, pale] = [lambert('#A9AFB3'), lambert('#DDE0E1')];
  const glazing = (cols, dark) => canvas(1024, 128, (c) => {
    c.fillStyle = '#8D949A';
    c.fillRect(0, 0, 1024, 128);
    const w = 1024 / cols;
    for (let i = 0; i < cols; i++) {
      c.fillStyle = dark[(i * 5) % dark.length];
      c.fillRect(i * w + 3, 5, w - 6, 118);
      c.fillStyle = 'rgba(255,255,255,.12)';
      c.beginPath(); c.moveTo(i * w + w * 0.3, 5); c.lineTo(i * w + w * 0.62, 5); c.lineTo(i * w + w * 0.3, 123); c.lineTo(i * w + 3, 123); c.fill();
    }
  });
  const shining = (map) => lambert('#FFFFFF', { map, emissive: '#FFE9BF', emissiveMap: map, emissiveIntensity: 0.2 });
  const lit = [shining(glazing(14, ['#5E7480', '#6C838E', '#4F646F'])), shining(glazing(20, ['#27343D', '#31424D', '#1F2A32']))];
  const low = high * 0.42;
  add(new THREE.BoxGeometry(2 * half - 1.6, low, deep - 1.1).translate(0, low / 2, -0.55 - deep / 2), grey);
  add(new THREE.PlaneGeometry(2 * half - 2, low - 0.4).translate(0, low / 2, -1.08), lit[0]);
  add(new THREE.BoxGeometry(2 * half, high - low, deep).translate(0, (high + low) / 2, -deep / 2), grey);
  add(new THREE.PlaneGeometry(2 * half - 4, 1.35).translate(0, high - 1.15, 0.02), lit[1]);
  add(new THREE.BoxGeometry(2 * half + 0.8, 0.3, deep + 0.8).translate(0, high + 0.15, -deep / 2), pale);
  const side = new THREE.Shape([[0.7, 0], [0.1, low], [-deep, low], [-deep, 0]].map(([z, h]) => new THREE.Vector2(-z, h)));
  for (const s of [-1, 1]) {
    add(new THREE.ExtrudeGeometry(side, { depth: 1.2, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * (half - 0.6) - 0.6, 0, 0), pale);
    add(new THREE.BoxGeometry(4, 5.4, 3).translate(s * (half - 2), high + 2.7, -deep + 2), pale);
  }
  at(Math.PI, off, y, group.position);
  group.rotation.y = facing(Math.PI);
  return { group, lit };
}
