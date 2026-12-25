// What stands among the seats: tables, the wooden decks of E9, the family boxes behind W5 and
// the railings. Shapes and colours follow the view photos named in ./model.js.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { at, facing, sweep } from './ring.js';

const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const glass = () => new THREE.MeshStandardMaterial({ color: '#A9D3E6', transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.15, side: THREE.DoubleSide, depthWrite: false });

// How deep and high every kind of table is: 'box' closed cabinets of E1, 'frame' the white ones
// with blue ends beside W5, 'cloth' the long blue ones upstairs, 'wood' on the decks of E9.
export const DEEP = { box: 0.4, frame: 0.36, cloth: 0.7, wood: 0.42 };
const HIGH = 0.76;

// `at` is the middle of a table on its floor; its front faces the pitch.
export function buildTables(root, tables) {
  const m = new THREE.Matrix4();
  const wide = new THREE.Matrix4();
  const tint = new THREE.Color();
  const white = new THREE.Color('#F4F6F7');
  // `ends` puts the shape at both ends of a table and does not stretch it.
  const add = (kinds, g, material, { ends = false, paint = null } = {}) => {
    const list = tables.filter((t) => kinds.includes(t.kind)).flatMap((t) => (ends ? [[t, -1], [t, 1]] : [[t, 0]]));
    const mesh = new THREE.InstancedMesh(g, material, list.length);
    list.forEach(([t, s], i) => {
      m.makeRotationY(t.ry).setPosition(t.at.x, t.at.y, t.at.z);
      mesh.setMatrixAt(i, m.multiply(ends ? wide.makeTranslation(s * (t.long / 2 - 0.02), 0, 0) : wide.makeScale(t.long, 1, 1)));
      mesh.setColorAt(i, paint ? white : tint.set(t.colour));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
  };
  const box = (x, y, z, up, on = 0) => new THREE.BoxGeometry(x, y, z).translate(0, up, on);
  const plain = lambert('#FFFFFF');
  // A pressed panel: a rim around a flat field.
  const panel = lambert('#FFFFFF', { map: canvas(256, 128, (c) => {
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, 256, 128);
    c.strokeStyle = 'rgba(40,50,65,.45)';
    c.lineWidth = 2;
    c.strokeRect(9, 11, 238, 104);
  }) });
  const holes = lambert('#FFFFFF', { map: canvas(256, 128, (c) => {
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = 'rgba(60,75,95,.55)';
    for (let x = 14; x < 246; x += 9) for (let y = 40; y < 112; y += 9) { c.beginPath(); c.arc(x, y, 1.9, 0, 7); c.fill(); }
  }) });
  for (const kind of ['box', 'frame', 'cloth']) {
    const d = DEEP[kind];
    const front = d / 2 - 0.02;
    const own = kind === 'frame' ? { paint: true } : {};
    add([kind], box(1, 0.045, d, HIGH - 0.0225), plain, own);
    // The panel ends a little above the floor.
    add([kind], box(0.998, HIGH - 0.12, 0.03, (HIGH + 0.03) / 2, front), kind === 'frame' ? holes : panel, own);
    add([kind], box(0.04, HIGH - 0.02, d - 0.01, (HIGH - 0.02) / 2), plain, { ends: true });
  }
  // White fields in the blue ends, and a pale edge on the long tables.
  add(['frame'], box(0.05, HIGH - 0.2, DEEP.frame - 0.1, (HIGH - 0.02) / 2), plain, { ends: true, paint: true });
  add(['cloth'], box(1.004, 0.03, 0.02, HIGH - 0.02, -DEEP.cloth / 2), plain, { paint: true });
  add(['wood'], box(1, 0.05, DEEP.wood, 0.735), plain);
  add(['wood'], box(1, 0.69, 0.05, 0.345, 0.17), plain, { paint: true });
}

// Arms and legs of the chairs at the tables, which seats elsewhere do not have.
export function buildArms(root, seats) {
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  const parts = [-0.235, 0.235].flatMap((x) => [
    new THREE.BoxGeometry(0.045, 0.035, 0.36).translate(x, 0.63, -0.02),
    new THREE.BoxGeometry(0.03, 0.3, 0.05).rotateX(-0.25).translate(x, 0.48, -0.16),
    new THREE.BoxGeometry(0.035, 0.42, 0.05).rotateX(0.18).translate(x * 0.9, 0.2, -0.08),
  ]);
  for (const g of parts) {
    const mesh = new THREE.InstancedMesh(g, lambert('#FFFFFF'), seats.length);
    seats.forEach((s, i) => { mesh.setMatrixAt(i, m.makeRotationY(s.ry).setPosition(s.x, s.y, s.z)); mesh.setColorAt(i, color.set(s.arms)); });
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}

// Table and chairs share one deep floor, two treads wide: the front tread is filled up to the
// height of the next. Where there are no tables the treads stay and serve as stairs.
export function buildFloors(root, floors, map) {
  const material = lambert('#B9BAB6', { map, vertexColors: true, side: THREE.DoubleSide });
  for (const { t0, t1, off, y, tread, drop } of floors) {
    const n = Math.max(2, Math.ceil(Math.abs(t1 - t0) * 40));
    const slab = new THREE.Mesh(sweep(() => [[off + 0.01, y - drop, 0.8], [off + 0.01, y, 0.95], [off + tread + 0.02, y, 0.95]], t0, t1, n, { metres: true }), material);
    slab.receiveShadow = true;
    root.add(slab);
    for (const t of [t0, t1]) {
      const [a, b, c, d] = [[off, y - drop], [off + tread, y - drop], [off + tread, y], [off, y]].map(([o, h]) => at(t, o, h));
      const g = new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, d]);
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(18).fill(0.8), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0.1, 0, 0.1, 0.1, 0, 0, 0.1, 0.1, 0, 0.1], 2));
      g.computeVertexNormals();
      root.add(new THREE.Mesh(g, material));
    }
  }
}

// Seven decks over the 22 rows of E9. `row` is where their chairs stand, in treads.
export const DECKS = Array.from({ length: 7 }, (_, i) => {
  const [from, to] = [(i * 22) / 7, ((i + 1) * 22) / 7];
  return { from, to, row: from + 1.75, y: 1.3 + Math.ceil(to - 1) * 0.35 + 0.06 };
});
export function buildDecks(root, t0, t1, { tread }) {
  const wood = canvas(256, 256, (c) => {
    c.fillStyle = '#6A4A37';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = ['rgba(255,220,180,.07)', 'rgba(0,0,0,.08)', 'rgba(0,0,0,0)'][i % 3];
      c.fillRect(0, i * 32, 256, 32);
      c.fillStyle = 'rgba(20,10,5,.75)';
      c.fillRect(0, i * 32, 256, 3);
    }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(8, 8);
  const planks = lambert('#FFFFFF', { map: wood, side: THREE.DoubleSide });
  const screen = glass();
  const posts = [];
  DECKS.forEach(({ from, to, y }, i) => {
    const low = i ? DECKS[i - 1].y : 1.3;
    const [a, b] = [from * tread + 0.02, to * tread + 0.02];
    const deck = new THREE.Mesh(sweep(() => [[a, low - 0.3], [a, y], [b, y]], t0, t1, 14, { metres: true }), planks);
    deck.castShadow = deck.receiveShadow = true;
    root.add(deck, new THREE.Mesh(sweep(() => [[a + 0.06, y + 0.05], [a + 0.06, y + 0.72]], t0, t1, 14), screen));
    for (let k = 0; k <= 8; k++) { const p = at(t0 + ((t1 - t0) * k) / 8, a + 0.06, y); posts.push([p, p.clone().setY(y + 0.76)]); }
  });
  root.add(tubes(posts, 0.025, new THREE.MeshStandardMaterial({ color: '#B9BEC2', metalness: 0.6, roughness: 0.35 })));
}

// Six boxes on a raised floor, parted by low walls with glass on them.
export function familyBoxes(root, { off, y, tread, rise }) {
  const box = new THREE.Group();
  const add = (g, material, cast = false) => { const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; box.add(m); };
  const [grey, pane] = [lambert('#A9B4BC'), glass()];
  const base = y + 13.5 * rise;
  const [front, back] = [0, -2.3];
  add(new THREE.BoxGeometry(10.7, 1, 0.08).translate(0, 0.2, front), grey, true);
  add(new THREE.PlaneGeometry(10.7, 0.35).translate(0, 0.87, front), pane);
  add(new THREE.BoxGeometry(10.7, 0.9, 1).translate(0, 0.17, front - 0.5), grey);
  add(new THREE.BoxGeometry(10.7, 1.3, 1.4).translate(0, 0.4, front - 1.62), grey);
  const side = new THREE.Shape([[0, 0], [0, 0.7], [-back, 1.45], [-back, 0]].map(([z, h]) => new THREE.Vector2(z, h)));
  const over = new THREE.Shape([[0, 0.7], [0, 1.05], [-back, 1.8], [-back, 1.45]].map(([z, h]) => new THREE.Vector2(z, h)));
  const rails = [];
  for (let i = 0; i <= 6; i++) {
    const x = (i - 3) * 1.78;
    add(new THREE.ExtrudeGeometry(side, { depth: 0.05, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x - 0.025, 0, 0), grey, true);
    add(new THREE.ShapeGeometry(over).rotateY(Math.PI / 2).translate(x, 0, 0), pane);
    rails.push([new THREE.Vector3(x, 1.05, 0), new THREE.Vector3(x, 1.8, back)]);
  }
  box.add(tubes(rails, 0.035, lambert('#DCE4E9')));
  at(Math.PI, off + 13.75 * tread, base, box.position);
  box.rotation.y = facing(Math.PI);
  root.add(box);
}

// Posts, two rails and close upright bars, drawn on a clear strip.
let picket;
export function fence({ at: spot, sweep: strip }, bars, t0, t1, off, y, tall) {
  picket ??= (() => {
    const map = canvas(256, 64, (c) => {
      c.clearRect(0, 0, 256, 64);
      c.fillStyle = '#C4CBD0';
      for (let i = 0; i < 8; i++) c.fillRect(i * 32 + 12, 0, 5, 64);
      c.fillRect(0, 0, 256, 3);
      c.fillRect(0, 61, 256, 3);
    });
    map.wrapS = THREE.RepeatWrapping;
    return new THREE.MeshLambertMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  })();
  let long = 0;
  for (let i = 0; i < 60; i++) long += spot(t0 + ((t1 - t0) * i) / 60, off).distanceTo(spot(t0 + ((t1 - t0) * (i + 1)) / 60, off));
  const n = Math.max(1, Math.round(long / 2));
  for (let i = 0; i <= n; i++) {
    const [a, b] = [i, i + 1].map((k) => t0 + ((t1 - t0) * k) / n);
    bars.push([spot(a, off, y), spot(a, off, y + tall)]);
    if (i < n) for (const h of [tall, tall - 0.22]) bars.push([spot(a, off, y + h), spot(b, off, y + h)]);
  }
  const g = strip(() => [[off, y + 0.05], [off, y + tall - 0.24]], t0, t1, Math.ceil(n / 2));
  // One tile of the picture is 1.1 metres.
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.round(long / 1.1));
  return new THREE.Mesh(g, picket);
}
