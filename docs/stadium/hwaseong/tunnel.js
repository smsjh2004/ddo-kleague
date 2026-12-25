// The middle of the west stand: the players' way out, stairs on both sides of it, the
// officials' deck above and the camera platform behind. Read off photos of match days.
// Local axes: z points at the pitch from the front wall, x runs north, y is up.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { print } from '../parts.js';
import { bearer, dress, sitter } from '../people.js';

const at = (x, y, z) => new THREE.Vector3(x, y, z);
const FACE = '"IBM Plex Sans KR", sans-serif';
const ORANGE = '#E4501F';
// Half widths: the way out, the sign over it, the outer edge of the stairs.
const [MOUTH, SIGN, STAIR] = [3.3, 3.8, 5.05];
const [HEAD, FLOOR] = [2.35, 3.25];
const DEEP = 9.5;

function join(parts) {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) out.setAttribute(name, new THREE.Float32BufferAttribute(flat.flatMap((g) => [...g.attributes[name].array]), 3));
  return out;
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
// An outline in x and y, `deep` thick, its front at z.
const slab = (points, deep, z) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: false }).translate(0, 0, z - deep);

// `walk` is the height of the walkway behind the front rows, `row(n)` gives the front edge
// and the height of row n behind it, `chair` the seat of the stands.
export function buildTunnel({ walk, row, ceiling, chair }) {
  const group = new THREE.Group();
  const lambert = (color) => new THREE.MeshLambertMaterial({ color });
  const mats = {
    concrete: lambert('#A9ACAB'), dark: lambert('#6F7476'), floor: lambert('#D5DADC'), plate: lambert('#59606A'),
    white: lambert('#EEF0F1'), black: lambert('#1C1F25'), desk: lambert('#3D4A66'), orange: lambert(ORANGE),
  };
  const parts = Object.fromEntries(Object.keys(mats).map((k) => [k, []]));
  const put = (name, ...list) => parts[name].push(...list);
  const mesh = (g, material, cast) => { const m = new THREE.Mesh(g, material); m.castShadow = Boolean(cast); m.receiveShadow = true; group.add(m); return m; };
  const [bars, thin] = [[], []];
  const rail = (path, posts = path) => {
    for (const h of [1.05, 0.7, 0.36]) for (let i = 1; i < path.length; i++) (h > 1 ? bars : thin).push([path[i - 1].clone().setY(path[i - 1].y + h), path[i].clone().setY(path[i].y + h)]);
    for (const p of posts) bars.push([p, p.clone().setY(p.y + 1.05)]);
  };
  const along = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n));

  // ---- The sign and the wall it hangs on ----
  const outline = (e) => [[-SIGN - e, HEAD - e], [SIGN + e, HEAD - e], [SIGN + e, 3.3 + e / 2], [2.3 + e / 2, 4.55 + e], [-2.3 - e / 2, 4.55 + e], [-SIGN - e, 3.3 + e / 2]];
  put('concrete', slab(outline(0), 0.35, 0));
  put('white', slab(outline(0.045), 0.05, 0.05));
  const sign = print(1520, 440, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#EC5A24');
    g.addColorStop(1, '#D94717');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.07)';
    for (const x of [-120, 90, 1180, 1390]) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 260, 0); c.lineTo(x + 390, 0); c.lineTo(x + 130, h); c.fill(); }
    // Seams of the cloth, and eyelets along its lower edge.
    c.fillStyle = 'rgba(0,0,0,.1)';
    for (let x = w / 5; x < w - 9; x += w / 5) c.fillRect(x, 0, 3, h);
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (let x = 30; x < w; x += 73) { c.beginPath(); c.arc(x, h - 14, 5, 0, 7); c.fill(); }
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 158px ${FACE}`;
    c.fillText('HWASEONG', w / 2, h * 0.4);
    c.font = `700 87px ${FACE}`;
    c.fillText('FOOTBALL CLUB', w / 2, h * 0.73);
  });
  const face = new THREE.ShapeGeometry(new THREE.Shape(outline(0).map(([x, y]) => new THREE.Vector2(x, y))));
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (face.attributes.position.getX(i) + SIGN) / (2 * SIGN), (face.attributes.position.getY(i) - HEAD) / 2.2);
  const cloth = new THREE.MeshLambertMaterial({ map: sign, emissive: '#FFFFFF', emissiveMap: sign, emissiveIntensity: 0.12 });
  mesh(face.translate(0, 0, 0.056), cloth);

  // ---- The way out ----
  for (const s of [-1, 1]) {
    put('concrete', box(0.5, HEAD, 0.5, s * (MOUTH + 0.25), HEAD / 2, -0.25));
    put('orange', box(0.09, HEAD, 0.03, s * (MOUTH + 0.02), HEAD / 2, 0.02));
  }
  const wall = print(1024, 256, (c, w, h) => {
    c.fillStyle = '#E9ECEE';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#14213F';
    c.fillRect(0, h * 0.52, w, h * 0.48);
    c.fillStyle = '#EC5A24';
    c.fillRect(0, h * 0.47, w, h * 0.05);
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = `700 62px ${FACE}`;
    c.fillStyle = '#fff';
    for (const x of [0.25, 0.75]) c.fillText('또직관', w * x, h * 0.77);
  });
  const basic = (map) => new THREE.MeshBasicMaterial({ map, color: '#B9BCC2' });
  const inside = basic(wall);
  mesh(new THREE.PlaneGeometry(DEEP, HEAD).rotateY(Math.PI / 2).translate(-MOUTH + 0.02, HEAD / 2, -DEEP / 2), inside);
  mesh(new THREE.PlaneGeometry(DEEP, HEAD).rotateY(-Math.PI / 2).translate(MOUTH - 0.02, HEAD / 2, -DEEP / 2), inside);
  const back = print(660, 236, (c, w, h) => {
    c.fillStyle = '#3A4252';
    c.fillRect(0, 0, w, h);
    // Double doors with lit panes, a lit room at each side.
    for (const [x, wide] of [[40, 130], [490, 130]]) { c.fillStyle = '#FFE9B8'; c.fillRect(x, 62, wide, 120); c.fillStyle = '#3A4252'; c.fillRect(x + wide / 2 - 3, 62, 6, 120); }
    c.fillStyle = '#C9CED6';
    c.fillRect(218, 34, 224, 202);
    c.fillStyle = '#FFF1CF';
    for (const x of [230, 336]) c.fillRect(x, 46, 94, 190);
    c.fillStyle = '#8D95A3';
    c.fillRect(326, 34, 8, 202);
    c.fillRect(312, 130, 5, 34);
    c.fillRect(343, 130, 5, 34);
  });
  mesh(new THREE.PlaneGeometry(2 * MOUTH, HEAD).translate(0, HEAD / 2, -DEEP), basic(back));
  const roof = canvas(256, 512, (c, w, h) => {
    c.fillStyle = '#4A505B';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,.25)';
    for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 3);
    c.shadowColor = '#fff';
    c.shadowBlur = 26;
    c.fillStyle = '#FFFFFF';
    for (let y = 30; y < h; y += 128) for (const x of [62, 194]) c.fillRect(x - 6, y, 12, 78);
  });
  mesh(new THREE.PlaneGeometry(2 * MOUTH, DEEP).rotateX(Math.PI / 2).translate(0, HEAD - 0.01, -DEEP / 2), new THREE.MeshBasicMaterial({ map: roof }));
  const runner = canvas(256, 512, (c, w, h) => {
    // The green of the apron runs on inside.
    c.fillStyle = '#3F7F70';
    c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(6,9,16,.6)');
    g.addColorStop(0.9, 'rgba(6,9,16,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  mesh(new THREE.PlaneGeometry(2 * MOUTH, DEEP).rotateX(-Math.PI / 2).translate(0, 0.03, -DEEP / 2), new THREE.MeshLambertMaterial({ map: runner }));
  // ---- The deck above it ----
  put('floor', box(2 * SIGN, 0.14, 6.1, 0, FLOOR - 0.07, -3.35));
  put('dark', box(2 * SIGN, FLOOR - HEAD - 0.14, 6.1, 0, (FLOOR - 0.14 + HEAD) / 2, -3.35));
  for (const s of [-1, 1]) {
    // Parapets fall away to the front, like the ends of the sign.
    const side = new THREE.Shape([[0.2, HEAD], [0.2, 3.3], [1.4, walk], [6.4, walk], [6.4, HEAD]].map(([z, y]) => new THREE.Vector2(z, y)));
    put('concrete', new THREE.ExtrudeGeometry(side, { depth: 0.2, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * SIGN - 0.1, 0, 0));
    rail([at(s * SIGN, 3.3, -0.3), at(s * SIGN, walk, -1.4), at(s * SIGN, walk, -6.3)], [at(s * SIGN, 3.3, -0.3), ...along(at(s * SIGN, walk, -1.4), at(s * SIGN, walk, -6.3), 3)]);
    rail([at(s * SIGN, 3.3, -0.2), at(s * 2.3, 4.55, -0.2)]);
  }
  rail(along(at(-2.3, 4.55, -0.2), at(2.3, 4.55, -0.2), 3));
  put('dark', box(2 * SIGN, walk - FLOOR, 0.16, 0, (walk + FLOOR) / 2, -6.35));
  // Two rows of desks with the match officials' screens.
  const crew = [];
  for (const z of [-2.1, -4.3]) {
    put('white', box(5.6, 0.05, 0.62, 0, FLOOR + 0.74, z));
    put('desk', box(5.5, 0.66, 0.04, 0, FLOOR + 0.4, z + 0.27));
    for (let i = 0; i < 5; i++) {
      const x = -2.2 + i * 1.1;
      if ((i + (z < -3 ? 1 : 0)) % 4 !== 3) crew.push([x, FLOOR + 0.02, z - 0.72, i % 2 ? '#F0641F' : '#2B3140']);
      if (i % 2 === 0) put('black', new THREE.BoxGeometry(0.4, 0.27, 0.02).rotateX(-0.25).translate(x, FLOOR + 0.9, z + 0.02), box(0.4, 0.02, 0.28, x, FLOOR + 0.775, z - 0.12));
    }
  }

  // ---- Stairs on both sides, from the track to the walkway ----
  const count = 26;
  const [rise, run] = [walk / count, 6.4 / count];
  for (const s of [-1, 1]) {
    const mid = (s * (SIGN + 0.1 + STAIR)) / 2;
    const wide = STAIR - SIGN - 0.1;
    for (let i = 0; i < count; i++) {
      const y = (i + 1) * rise;
      put('concrete', box(wide, y, run, mid, y / 2, -(i + 0.5) * run));
      put('dark', box(wide, 0.012, 0.045, mid, y + 0.004, -i * run - 0.03));
    }
    const slope = (x) => along(at(x, 0.05, -0.05), at(x, walk, -6.35), 5);
    rail(slope(s * (SIGN + 0.16)));
    rail(slope(s * (STAIR - 0.06)));
  }

  // ---- Behind the walkway: cameras, desks, then the seats in the middle ----
  const [front, base] = row(2);
  const [edge] = row(0);
  put('plate', box(2 * SIGN + 1.4, 0.1, front + 0.5 - edge + 0.9, 0, base + 0.02, -(edge - 0.9 + front + 0.5) / 2));
  put('concrete', box(2 * SIGN + 1.4, base - walk, 0.12, 0, (base + walk) / 2, -edge + 0.86));
  rail(along(at(-SIGN - 0.65, base + 0.07, -edge + 0.85), at(SIGN + 0.65, base + 0.07, -edge + 0.85), 6));
  for (const x of [-2.4, 0.9]) {
    const [y, z] = [base + 0.07, -edge + 0.05];
    for (const a of [0.5, 2.6, 4.7]) bars.push([at(x, y + 1.25, z), at(x + Math.sin(a) * 0.42, y, z + Math.cos(a) * 0.42)]);
    put('black', box(0.24, 0.3, 0.62, x, y + 1.44, z), new THREE.CylinderGeometry(0.12, 0.09, 0.42, 14).rotateX(Math.PI / 2).translate(x, y + 1.46, z + 0.5), box(0.2, 0.14, 0.05, x - 0.2, y + 1.62, z - 0.2));
    thin.push([at(x, y + 1.35, z - 0.25), at(x + 0.06, y + 1.12, z - 0.7)]);
  }
  put('desk', box(2 * SIGN - 0.8, 0.06, 0.6, 0, base + 0.82, -front - 0.1), box(2 * SIGN - 0.9, 0.7, 0.05, 0, base + 0.44, -front + 0.16));
  const seats = [];
  for (let r = 3; r < 8; r++) {
    const [off, y] = row(r);
    for (let i = 0; i < 14; i++) {
      const x = (i - 6.5) * 0.5;
      seats.push([x, y, -off - 0.42]);
      if ((i * 5 + r * 7) % 11 < (r === 7 ? 6 : 2)) crew.push([x, y + 0.02, -off - 0.38, ['#23262E', '#F0641F', '#E8E8E6', '#39445C'][(i + r) % 4]]);
    }
  }
  // White piers beside the glazed room of the guests.
  const top = row(8);
  for (const s of [-1, 1]) put('white', box(2.5, ceiling - top[1], 0.4, s * 4.7, (ceiling + top[1]) / 2, -top[0] - 1.7));
  for (let x = -3; x <= 3; x += 1.5) put('white', box(0.07, ceiling - top[1], 0.08, x, (ceiling + top[1]) / 2, -top[0] - 1.95));

  // ---- On the apron: the board for interviews, tables ----
  const wallOf = print(1024, 704, (c, w, h) => {
    c.fillStyle = '#F6F7F8';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#EC5A24';
    c.fillRect(0, 0, w, 22);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) {
      const odd = (x + y) % 2;
      c.fillStyle = odd ? '#0B1F45' : '#EC5A24';
      c.font = `700 ${odd ? 34 : 44}px ${FACE}`;
      c.fillText(odd ? 'ddojik.com' : '또직관', (x + 0.5) * (w / 5), 74 + y * 94);
    }
  });
  // Its printed side faces the stand.
  const [bx, bz] = [-12.5, 2.6];
  mesh(new THREE.PlaneGeometry(3.2, 2.2).rotateY(Math.PI).translate(bx, 1.36, bz - 0.03), new THREE.MeshLambertMaterial({ map: wallOf }), true);
  put('white', box(3.2, 2.2, 0.03, bx, 1.36, bz));
  for (const s of [-1, 1]) bars.push([at(bx + s * 1.63, 0, bz), at(bx + s * 1.63, 2.5, bz)], [at(bx + s * 1.63, 0.03, bz - 0.55), at(bx + s * 1.63, 0.03, bz + 0.45)]);
  for (const x of [6.6, -11.8]) {
    put('white', box(1.8, 0.04, 0.62, x, 0.74, 8.6));
    for (const [a, b] of [[-0.82, -0.25], [0.82, -0.25], [-0.82, 0.25], [0.82, 0.25]]) thin.push([at(x + a, 0, 8.6 + b), at(x + a, 0.73, 8.6 + b)]);
    for (const a of [-0.42, 0.42]) { seats.push([x + a, 0.02, 7.95]); if (x < 0) crew.push([x + a, 0.03, 8, '#23262E']); }
  }

  for (const [name, list] of Object.entries(parts)) if (list.length) mesh(join(list), mats[name], true);
  const steel = new THREE.MeshStandardMaterial({ color: '#C4C9CE', metalness: 0.55, roughness: 0.35 });
  const rails = [tubes(bars, 0.026, steel), tubes(thin, 0.014, steel)];
  rails[0].castShadow = true;
  group.add(...rails);

  const q = new THREE.Matrix4();
  const color = new THREE.Color();
  const chairs = new THREE.InstancedMesh(chair, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), seats.length);
  seats.forEach(([x, y, z], i) => { chairs.setMatrixAt(i, q.makeTranslation(x, y, z)); chairs.setColorAt(i, color.set('#D9C79A')); });
  group.add(chairs);
  const person = (list, geometries, tint) => geometries.forEach((g, j) => {
    const m = new THREE.InstancedMesh(g, dress(), list.length);
    list.forEach(([x, y, z, c, turn = 0], i) => { m.setMatrixAt(i, q.makeRotationY(turn).setPosition(x, y, z)); m.setColorAt(i, color.set(tint(j, c, i))); });
    m.castShadow = true;
    group.add(m);
  });
  const skin = (i) => ['#F0C4A4', '#DDA582', '#E8B998'][i % 3];
  const figure = sitter(false);
  person(crew, [figure.bodies[0], figure.hands[0], figure.face, figure.hairs[0]], (j, c, i) => (j === 0 ? c : j < 3 ? skin(i) : '#2B2422'));
  // Camera crew behind their cameras.
  person([[-2.34, base + 0.07, -edge - 0.98, '#8E8468'], [0.96, base + 0.07, -edge - 0.98, '#23262E']], bearer(), (j, c, i) => (j ? skin(i) : c));
  return { group, sign: cloth, edge: STAIR };
}
