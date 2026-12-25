// The neighbourhood around 서울월드컵경기장. land.js has the street map; the red square, the
// open-air stage, the trees and the cars follow aerial photos.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { AREAS, HOUSES, PATHS, RIVER, ROADS, STREAMS } from './land.js';

const both = THREE.DoubleSide;
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const line = (text) => text.split(' ').map((p) => p.split(',').map(Number));
const lines = (text) => text.split(';').map(line);
// Side of the whole picture and of the sharper one in its middle, in metres.
const [WIDE, NEAR, CELL] = [1900, 800, 12.5];
const chance = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

// The trees between the stadium and the stream, and around the stage north of it.
const GROVES = [
  '150,-95 178,-150 196,-120 210,-50 222,20 240,90 256,160 268,196 224,196 214,150 204,108 212,86 200,34 193,-18 182,-64',
  '52,-262 70,-258 112,-240 128,-216 150,-196 170,-214 158,-262 146,-320 134,-372 92,-330 70,-300 54,-282',
  '66,-206 74,-196 96,-190 112,-206 100,-216 82,-214', '-104,-196 -66,-186 -62,-206 -44,-226 -46,-300 -60,-316 -84,-246 -120,-232',
  '-190,120 -168,106 -152,130 -120,150 -90,166 -88,188 -130,192 -200,168', '78,150 96,136 120,120 146,104 172,128 128,196 70,196',
  '-206,-20 -190,-26 -192,6 -210,2',
];
// Car parks with the turn of their rows.
const LOTS = [['-150,125 -124,113 -121,74 -133,46 -139,13 -190,17 -183,60 -165,102', 0.25], ['-184,-24 -177,-62 -160,-106 -133,-141 -105,-118 -131,-57 -140,-22', 0.35], ['-224,265 -127,447 -65,426 -39,422 -38,239 -134,227', -0.35], ['-267,-72 -248,-120 -223,-111 -242,-63', 0.35], ['-301,351 -266,290 -243,276 -170,404 -211,436 -257,415', -0.45], ['163,428 106,430 48,423 47,235 132,221', -0.2], ['190,133 127,91 143,59 152,31 169,36 174,-11 162,-63 148,-54 136,-84 120,-111 134,-123 153,-91 169,-99 182,-64 193,-18 193,34 202,34 215,87', 0.1]];
const inside = (poly, x, z) => {
  let on = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [[a, b], [c, d]] = [poly[i], poly[j]];
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) on = !on;
  }
  return on;
};
const of = (...kinds) => AREAS.filter(([k]) => kinds.includes(k)).flatMap(([, text]) => lines(text));

// Wooded hills rise from the edge of their outline. How high is ours: a map has no heights.
const HILLS = of('wood').filter((p) => { const xs = p.map(([x]) => x); return Math.max(...xs) - Math.min(...xs) > 180; });
function rise(x, z) {
  let y = 0;
  for (const p of HILLS) {
    if (!inside(p, x, z)) continue;
    let near = Infinity;
    for (let i = 0; i < p.length; i++) {
      const [[a, b], [c, d]] = [p[i], p[(i + 1) % p.length]];
      const long = (c - a) ** 2 + (d - b) ** 2;
      const k = long ? THREE.MathUtils.clamp(((x - a) * (c - a) + (z - b) * (d - b)) / long, 0, 1) : 0;
      near = Math.min(near, Math.hypot(x - a - k * (c - a), z - b - k * (d - b)));
    }
    y = Math.max(y, 62 * (1 - Math.exp(-near / 95)));
  }
  return y;
}

const trace = (c, points, close) => { c.beginPath(); points.forEach(([x, z]) => c.lineTo(x, z)); if (close) c.closePath(); };
const fills = (c, polys, color) => { c.fillStyle = color; polys.forEach((p) => { trace(c, p, true); c.fill(); }); };
const strokes = (c, list, color, width) => { c.strokeStyle = color; c.lineWidth = width; list.forEach((p) => { trace(c, p); c.stroke(); }); };

// The ground seen from above, `size` metres across.
function picture(size, pixels) {
  const S = pixels / size;
  const fine = S > 3;
  return canvas(pixels, pixels, (c) => {
    c.scale(S, S);
    c.translate(size / 2, size / 2);
    c.lineJoin = c.lineCap = 'round';
    c.fillStyle = '#A9A698';
    c.fillRect(-size / 2, -size / 2, size, size);
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${i % 2 ? '120,140,80' : '88,92,80'},.08)`; c.beginPath(); c.arc((chance(i) - 0.5) * size, (chance(i + 0.5) - 0.5) * size, 1 + chance(i + 0.2) * 7, 0, 7); c.fill(); }
    fills(c, of('park', 'grass'), '#6F8A49');
    fills(c, of('wood'), '#4C6637');
    fills(c, GROVES.map(line), '#5E7A41');
    fills(c, of('play'), '#C9B083');
    // Paving round the building: asphalt to the south, red brick to the north and east.
    c.fillStyle = '#8D8A83';
    c.beginPath(); c.ellipse(0, 0, 160, 172, 0, 0, 7); c.fill();
    // The square west of the hill is sand, those by the pond are pale stone.
    const square = (p) => { const [x, z] = middle(p); return z > 420 ? '#D3CBBB' : x < -200 ? '#BFAC90' : '#94695A'; };
    of('plaza').forEach((p) => fills(c, [p], square(p)));
    fills(c, [line('-19,-160 -64,-184 -40,-214 -36,-300 54,-306 72,-262 122,-128 150,-108 128,-84 105,-108 84,-130 40,-154')], '#94695A');
    if (fine) {
      // Rings and rows in the brick, the pale round square and the one beside it.
      c.save();
      trace(c, line('-19,-160 -64,-184 -40,-214 -36,-300 54,-306 72,-262 122,-128 150,-108 128,-84 105,-108 84,-130 40,-154'), true);
      c.clip();
      c.strokeStyle = 'rgba(255,228,205,.15)';
      c.lineWidth = 0.5;
      for (let r = 26; r < 190; r += 7) { c.beginPath(); c.arc(10, -268, r, 0, 7); c.stroke(); }
      for (let k = 0; k < 36; k++) { c.beginPath(); c.moveTo(10 + Math.cos(k / 5.73) * 24, -268 + Math.sin(k / 5.73) * 24); c.lineTo(10 + Math.cos(k / 5.73) * 190, -268 + Math.sin(k / 5.73) * 190); c.stroke(); }
      c.restore();
    }
    c.fillStyle = '#CDBBA6';
    c.beginPath(); c.arc(10, -266, 20, 0, 7); c.fill();
    c.strokeStyle = '#B79E88'; c.lineWidth = 0.8;
    for (const r of [7, 14, 19.4]) { c.beginPath(); c.arc(10, -266, r, 0, 7); c.stroke(); }
    c.save();
    c.translate(10, -294); c.rotate(0.1);
    for (const [r, color] of [[7, '#E3DDD2'], [5.4, '#7E7A75'], [3.8, '#E3DDD2'], [2.2, '#7E7A75']]) { c.fillStyle = color; c.fillRect(-r, -r, 2 * r, 2 * r); }
    c.restore();

    // Water: the pond, the streams and their grassy banks.
    c.fillStyle = c.strokeStyle = '#667F40';
    c.lineWidth = 84;
    RIVERS.forEach((p) => { trace(c, p, true); c.stroke(); });
    strokes(c, STREAMS.flatMap(([, t]) => lines(t)), '#667F40', 22);
    fills(c, [...RIVERS, ...of('water')], '#5C7B80');
    strokes(c, STREAMS.flatMap(([, t]) => lines(t)), '#5C7B80', 5);
    c.strokeStyle = 'rgba(214,206,184,.75)'; c.lineWidth = 1.4;
    of('water').filter((p) => !RIVERS.some((r) => r[0][1] === p[0][1])).forEach((p) => { trace(c, p, true); c.stroke(); });

    for (const lot of of('lot')) { trace(c, lot, true); c.fillStyle = '#7B7D7E'; c.fill(); }
    if (fine) for (const [text, turn] of LOTS) {
      const poly = line(text);
      c.save();
      trace(c, poly, true);
      c.clip();
      c.translate(...middle(poly));
      c.rotate(turn);
      c.strokeStyle = 'rgba(255,255,255,.75)';
      c.lineWidth = 0.22;
      for (let x = -120; x <= 120; x += 17) for (let z = -130; z < 130; z += 2.5) { c.beginPath(); c.moveTo(x - 5, z); c.lineTo(x + 5, z); c.stroke(); }
      c.restore();
    }
    for (const [kind, text] of PATHS) strokes(c, lines(text), { bike: '#84584C', steps: '#CFC7B6', foot: '#D2C5A8' }[kind], kind === 'bike' ? 4 : 2.4);
    for (const p of of('pitch')) {
      trace(c, p, true); c.fillStyle = '#4C8A3B'; c.fill();
      c.strokeStyle = '#EEF3EA'; c.lineWidth = 0.4; c.stroke();
    }
    // Roads: kerbs, asphalt, then the yellow line and the lanes.
    const all = ROADS.flatMap(([w, rank, , text]) => lines(text).map((p) => [w, rank, p]));
    for (const rank of [0, 1, 2]) {
      const some = all.filter((r) => r[1] === rank);
      some.forEach(([w, , p]) => strokes(c, [p], rank ? '#C3BFB4' : '#A39F95', w + (rank ? 6 : 1.4)));
      some.forEach(([w, , p]) => strokes(c, [p], ['#808284', '#6E7072', '#595C5F'][rank], w));
    }
    const beside = (p, by) => p.map(([x, z], i) => { const [a, b] = [p[Math.max(0, i - 1)], p[Math.min(p.length - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (by * (b[1] - a[1])) / l, z + (by * (b[0] - a[0])) / l]; });
    for (const [w, rank, p] of all) {
      if (rank < 2 || w < 8) continue;
      c.setLineDash([4, 5]);
      for (let m = -Math.floor(w / 6.8); m <= w / 6.8; m++) if (Math.abs(m * 3.4) < w / 2 - 1.5) strokes(c, [beside(p, m * 3.4)], 'rgba(255,255,255,.7)', 0.35);
      c.setLineDash([]);
    }
    c.save();
    // The stage north of the building: a fan of grey steps that opens to the east.
    c.translate(64, -232);
    c.rotate(0.08);
    for (let r = 42; r > 6; r -= 3) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, -0.62, 0.72); c.closePath(); c.fillStyle = (r / 3) % 2 ? '#5F6266' : '#75787B'; c.fill(); }
    c.fillStyle = '#5E7A41';
    for (const a of [-0.3, 0.05, 0.4]) { c.beginPath(); c.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); c.arc(0, 0, 40, a - 0.055, a + 0.055); c.fill(); }
    c.restore();
  });
}
function middle(poly) { return poly.reduce(([a, b], [x, z]) => [a + x / poly.length, b + z / poly.length], [0, 0]); }

// 불광천 and 홍제천: the water that runs off the map.
const RIVERS = [line(RIVER), ...of('water').filter((p) => p.some(([, z]) => z < -1000))];

// How thick the trees stand, 0 to 1, two metres to a dot; nothing grows on roads or roofs.
function growth() {
  const n = WIDE / 2;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.scale(0.5, 0.5);
  x.translate(WIDE / 2, WIDE / 2);
  x.lineJoin = x.lineCap = 'round';
  x.fillStyle = '#000';
  x.fillRect(-WIDE / 2, -WIDE / 2, WIDE, WIDE);
  const main = ROADS.filter(([, rank]) => rank === 2);
  main.forEach(([w, , , t]) => strokes(x, lines(t), '#707070', w + 18));
  strokes(x, RIVERS, '#9C9C9C', 116);
  strokes(x, RIVERS, '#2C2C2C', 34);
  fills(x, of('park'), '#A6A6A6');
  fills(x, of('grass'), '#101010');
  fills(x, of('wood'), '#FFF');
  fills(x, GROVES.map(line), '#F0F0F0');
  fills(x, of('plaza', 'pitch', 'play', 'water'), '#000');
  fills(x, of('lot'), '#1C1C1C');
  x.fillStyle = '#000';
  x.beginPath(); x.ellipse(0, 0, 150, 163, 0, 0, 7); x.fill();
  x.beginPath(); x.moveTo(62, -232); x.arc(62, -232, 44, -0.6, 0.85); x.fill();
  fills(x, [line('-44,140 48,140 48,320 -44,320'), ...RIVERS], '#000');
  strokes(x, RIVERS, '#000', 12);
  x.beginPath(); x.arc(134, 159, 14, 0, 7); x.fill();
  for (const [w, , , t] of ROADS) strokes(x, lines(t), '#000', w + 5);
  strokes(x, PATHS.flatMap(([, t]) => lines(t)), '#000', 5);
  strokes(x, STREAMS.flatMap(([, t]) => lines(t)), '#000', 9);
  HOUSES.forEach(([, , t]) => { fills(x, lines(t), '#000'); strokes(x, lines(t).map((p) => [...p, p[0]]), '#000', 7); });
  const data = x.getImageData(0, 0, n, n).data;
  return (px, pz) => data[(Math.floor((pz + WIDE / 2) / 2) * n + Math.floor((px + WIDE / 2) / 2)) * 4] / 255;
}

// Walls and flat roofs of every house in two meshes, coloured one by one.
function town(group) {
  const color = new THREE.Color();
  const wall = { flats: [[], [], []], shops: [[], [], []], plain: [[], [], []] };
  const roof = [[], []];
  const TONES = { a: ['#E9E4DA', '#DDD6C8', '#EFEBE3'], r: ['#B98C73', '#C9BBA6', '#A97B66', '#D3C8B8'], c: ['#B9BEC2', '#CFC9BE', '#9FA8AE'], p: ['#D8D2C6', '#C6BFB2'], t: ['#A59A8A'], m: ['#D9D7D0'] };
  const LIDS = { a: ['#A9A79F', '#B7B2A6'], r: ['#6D9A80', '#7FA58C', '#A8A297', '#98928A'], c: ['#A8A7A1', '#7C9F8B', '#BDB9B0'], p: ['#B4B0A6', '#83A490'], t: ['#8F8577'], m: ['#ECECE8'] };
  let n = 0;
  for (const [kind, h, text] of HOUSES) for (const poly of lines(text)) {
    n += 1;
    const pick = (list) => list[Math.floor(chance(n) * list.length)];
    const [pos, uv, tone] = kind === 'a' ? wall.flats : 'cp'.includes(kind) || kind === 'r' ? wall.shops : wall.plain;
    color.set(pick(TONES[kind]));
    let run = 0;
    poly.forEach(([x, z], i) => {
      const [a, b] = poly[(i + 1) % poly.length];
      const next = run + Math.hypot(a - x, b - z) / 24;
      pos.push(x, 0, z, a, 0, b, a, h, b, x, 0, z, a, h, b, x, h, z);
      uv.push(run, 0, next, 0, next, h / 24, run, 0, next, h / 24, run, h / 24);
      for (let k = 0; k < 6; k++) tone.push(color.r, color.g, color.b);
      run = next;
    });
    color.set(pick(LIDS[kind]));
    const flat = poly.map(([x, z]) => new THREE.Vector2(x, z));
    for (const face of THREE.ShapeUtils.triangulateShape(flat, [])) for (const k of face) { roof[0].push(poly[k][0], h, poly[k][1]); roof[1].push(color.r, color.g, color.b); }
    // A stair house on each block of flats.
    if (kind === 'a' && h > 25) {
      const [cx, cz] = middle(poly);
      for (const [x0, z0, x1, z1] of [[-3, -3, 3, -3], [3, -3, 3, 3], [3, 3, -3, 3], [-3, 3, -3, -3]]) {
        wall.plain[0].push(cx + x0, h, cz + z0, cx + x1, h, cz + z1, cx + x1, h + 4, cz + z1, cx + x0, h, cz + z0, cx + x1, h + 4, cz + z1, cx + x0, h + 4, cz + z0);
        for (let k = 0; k < 6; k++) { wall.plain[1].push(0, 0); wall.plain[2].push(0.8, 0.77, 0.71); }
      }
      for (const [x, z] of [[-3, -3], [3, -3], [3, 3], [-3, -3], [3, 3], [-3, 3]]) { roof[0].push(cx + x, h + 4, cz + z); roof[1].push(color.r, color.g, color.b); }
    }
  }
  const windows = (pane, w, gap) => {
    const map = canvas(256, 256, (c) => {
      c.fillStyle = '#FFFFFF';
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = pane[(i * 5 + j * 3) % pane.length]; c.fillRect(i * 32 + gap, j * 32 + 8, w, 17); }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  };
  const skins = { flats: windows(['#7C8992', '#66747E', '#8E9AA2'], 25, 3), shops: windows(['#55626C', '#66747E', '#7C8992'], 20, 6), plain: null };
  for (const [name, [pos, uv, tone]] of Object.entries(wall)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, lambert('#FFFFFF', { map: skins[name], vertexColors: true, side: both }));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(roof[0], 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(roof[1], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(roof[0].map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const lids = new THREE.Mesh(g, lambert('#FFFFFF', { vertexColors: true, side: both }));
  lids.receiveShadow = true;
  group.add(lids);
}

// Cars in the car parks around the building and on the main roads.
function traffic(group, rough) {
  const cars = [];
  LOTS.forEach(([text, turn], n) => {
    const poly = line(text);
    const [cx, cz] = middle(poly);
    for (let x = -119; x <= 120; x += 17) {
      for (let z = -128.75, k = 0; z < 130; z += 2.5, k++) {
        for (const s of [-1, 1]) {
          if (chance(k + x * 0.31 + s * 0.17 + n * 7) > (rough ? 0.3 : 0.6)) continue;
          const lx = x + s * 2.7;
          const [px, pz] = [cx + lx * Math.cos(turn) - z * Math.sin(turn), cz + lx * Math.sin(turn) + z * Math.cos(turn)];
          if ([[0, 0], [5, 0], [-5, 0], [0, 4], [0, -4]].every(([a, b]) => inside(poly, px + a, pz + b))) cars.push([px, pz, -turn]);
        }
      }
    }
  });
  let n = 0;
  for (const [w, rank, , text] of ROADS) for (const p of rank === 2 && w > 7 ? lines(text) : []) for (let i = 0; i < p.length - 1; i++) {
    const [[a, b], [c, d]] = [p[i], p[i + 1]];
    const long = Math.hypot(c - a, d - b);
    const lanes = Math.floor((w - 1) / 3.4);
    for (let k = 0; k < lanes; k++) for (let at = 5 + chance(n) * 30; at < long; at += 12 + chance(n) * 46) {
      n += 1;
      if (rough && n % 2) continue;
      const by = (k - (lanes - 1) / 2) * 3.4;
      cars.push([a + ((c - a) * at - (d - b) * by) / long, b + ((d - b) * at + (c - a) * by) / long, -Math.atan2(d - b, c - a)]);
    }
  }
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  const bodies = [[4.4, 0.75, 1.8, 0.65], [2.3, 0.6, 1.6, 1.3]].map(([l, h, w, y]) => new THREE.InstancedMesh(new THREE.BoxGeometry(l, h, w).translate(0, y, 0), lambert('#FFFFFF'), cars.length));
  cars.forEach(([x, z, ry], i) => {
    m.makeRotationY(ry).setPosition(x, 0, z);
    bodies.forEach((b) => b.setMatrixAt(i, m));
    bodies[0].setColorAt(i, color.set(['#F2F3F4', '#2A2D31', '#8E959B', '#F2F3F4', '#33485F', '#A33A32', '#C9CDD0'][Math.floor(chance(i) * 7)]));
    bodies[1].setColorAt(i, color.set('#22282E'));
  });
  group.add(...bodies);
}

// A lumpy ball, darker underneath.
function crown(detail) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const shade = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.84 + 0.34 * chance(Math.round(x * 50) + Math.round(y * 50) * 1.7 + Math.round(z * 50) * 2.3);
    p.setXYZ(i, x * k, y * k, z * k);
    const s = 0.62 + 0.24 * (y + 1);
    shade.push(s, s, s);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  g.computeVertexNormals();
  return g;
}

function trees(group, rough) {
  const thick = growth();
  const step = rough ? 10.5 : 7;
  const list = [];
  for (let i = 0, x = -940; x < 940; x += step) for (let z = -940; z < 940; z += step) {
    i += 1;
    const [px, pz] = [x + chance(i) * step * 0.9, z + chance(i + 0.3) * step * 0.9];
    if (chance(i + 0.6) < thick(px, pz) * 0.92) list.push([px, pz, 7 + chance(i + 0.8) * 6]);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  const trunks = [];
  // Rounder crowns near the building, plain ones in the woods.
  const near = ([x, z]) => Math.hypot(x, z) < 330;
  for (const [some, detail] of [[list.filter(near), 1], [list.filter((t) => !near(t)), 0]]) {
    const parts = detail ? 3 : 1;
    const crowns = new THREE.InstancedMesh(crown(detail), lambert('#FFFFFF', { vertexColors: true }), some.length * parts);
    some.forEach(([x, z, h], i) => {
      const y = rise(x, z);
      for (let k = 0; k < parts; k++) {
        const out = k ? h * 0.17 : 0;
        const wide = h * (detail ? 0.27 : 0.42) * (0.85 + chance(i * 3 + k) * 0.35);
        m.compose(new THREE.Vector3(x + Math.sin(i * 3.1 + k * 2.1) * out, y + h * (detail ? 0.55 + k * 0.12 : 0.55), z + Math.cos(i * 3.1 + k * 2.1) * out), q.setFromAxisAngle(up, i * 1.7), new THREE.Vector3(wide, wide * (detail ? 1.05 : 0.95), wide));
        crowns.setMatrixAt(i * parts + k, m);
        crowns.setColorAt(i * parts + k, color.set(['#4B6637', '#587240', '#3E5832', '#6B7F40'][Math.floor(chance(i) * 4)]).multiplyScalar(0.82 + chance(i * 5 + k) * 0.34));
      }
      if (detail) trunks.push([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + h * 0.5, z)]);
    });
    crowns.castShadow = Boolean(detail);
    crowns.receiveShadow = true;
    group.add(crowns);
  }
  group.add(tubes(trunks, 0.2, lambert('#5B4636')));
}

export function buildTown(rough) {
  const group = new THREE.Group();
  // One grid that climbs the hills; its middle has the sharper picture.
  const count = WIDE / CELL;
  const heights = new Map();
  const high = (i, j) => { const key = i * 1000 + j; if (!heights.has(key)) heights.set(key, rise(i * CELL - WIDE / 2, j * CELL - WIDE / 2)); return heights.get(key); };
  for (const [size, pixels, own] of [[NEAR, rough ? 2048 : 4096, (r) => r < NEAR / 2], [WIDE, rough ? 2048 : 4096, (r) => r > NEAR / 2]]) {
    const [pos, uv] = [[], []];
    for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) {
      const [x, z] = [(i + 0.5) * CELL - WIDE / 2, (j + 0.5) * CELL - WIDE / 2];
      if (!own(Math.max(Math.abs(x), Math.abs(z))) || Math.hypot(x / 122, z / 135) < 1) continue;
      for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
        const [px, pz] = [(i + a) * CELL - WIDE / 2, (j + b) * CELL - WIDE / 2];
        pos.push(px, high(i + a, j + b), pz);
        uv.push(px / size + 0.5, 0.5 - pz / size);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const floor = new THREE.Mesh(g, lambert('#FFFFFF', { map: picture(size, pixels) }));
    floor.receiveShadow = true;
    group.add(floor);
  }
  const far = new THREE.Mesh(new THREE.RingGeometry(900, 2400, 64).rotateX(-Math.PI / 2), lambert('#8F9280'));
  far.position.y = -0.7;
  // The Han river beyond the park.
  const han = new THREE.Mesh(new THREE.PlaneGeometry(3600, 700).rotateX(-Math.PI / 2), lambert('#7E97A3'));
  han.position.set(-200, -0.4, 1660);
  group.add(far, han);
  town(group);
  traffic(group, rough);
  trees(group, rough);

  // The city goes on past the edge of the map.
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  const homes = [];
  for (let i = 0; i < 420; i++) {
    const a = -2.7 + chance(i) * 3.9;
    const r = 1000 + chance(i + 0.4) * 620;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (Math.max(Math.abs(x), Math.abs(z)) > WIDE / 2 + 20 && z < 1280) homes.push([x, z, 14 + ((i * 7) % 22), 11 + ((i * 5) % 9), i % 4 === 0 ? 45 : 9 + ((i * 11) % 24), (i * 0.7) % 1.5]);
  }
  const more = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lambert('#FFFFFF'), homes.length);
  homes.forEach(([x, z, w, d, h, turn], i) => {
    more.setMatrixAt(i, m.compose(new THREE.Vector3(x, -0.7, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(w, h, d)));
    more.setColorAt(i, color.set(['#C9C4B8', '#B5AFA4', '#D8D4CB', '#A89C90'][i % 4]));
  });
  group.add(more);
  return group;
}
