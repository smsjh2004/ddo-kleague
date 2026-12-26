// The country around 화성종합경기타운: paddies to the north, the streams, and the flats, shops and
// schools of 향남 to the south. land.js has the street map; the paddies, the knolls between them,
// farmhouses, trees and cars fill what it leaves blank and are a guess.
import * as THREE from '../three.js';
import { canvas, topOnly, within } from '../shape.js';
import { flats, halls, homes, houses, lots, parks, pitches, roads, streams, water, woods, yards } from './land.js';

const { clamp, lerp } = THREE.MathUtils;
const WIDE = 3200;
const line = (text) => text.split(' ').map((p) => p.split(',').map(Number));
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
const middle = (p) => p.reduce(([a, b], [x, z]) => [a + x / p.length, b + z / p.length], [0, 0]);
const gap = ([a, b], [c, d], x, z) => {
  const long = (c - a) ** 2 + (d - b) ** 2;
  const k = long ? clamp(((x - a) * (c - a) + (z - b) * (d - b)) / long, 0, 1) : 0;
  return Math.sqrt((x - a - k * (c - a)) ** 2 + (z - b - k * (d - b)) ** 2);
};
// Whether a spot lies less than r from a stretch; most are told by the box around it.
const beside = (p, q, x, z, r) => x > Math.min(p[0], q[0]) - r && x < Math.max(p[0], q[0]) + r && z > Math.min(p[1], q[1]) - r && z < Math.max(p[1], q[1]) + r && gap(p, q, x, z) < r;

// The way in across the west plaza is paving there, not a road.
const ROADS = roads.map(([w, text]) => [w, line(text)]).filter(([w, p]) => w > 6.6 || !p.some(([x, z]) => x > -262 && x < -100 && z > -60 && z < 120)).sort((a, b) => a[0] - b[0]);
const [WOODS, PARKS, HOMES, YARDS, WATER, LOTS, STREAMS] = [woods, parks, homes, yards, water, lots, streams].map((list) => list.map(line));
// 향남, built up on both sides of its main street.
const CITY = line('-560,275 500,275 525,740 470,1250 440,1480 150,1530 -330,1500 -640,1250 -650,440');
// The grounds of the sports complex, painted by outside.js.
export const CAMPUS = line('-282,-70 -205,-215 -75,-262 -12,-258 60,-255 130,-310 200,-345 231,-345 231,20 246,118 249,204 -276,206');

// Knolls stand in the widest gaps between the roads of the open country: x, z, radius, height.
const KNOLLS = (() => {
  const found = [];
  for (let i = 0; i < 900; i++) {
    const [x, z] = [(chance(i) - 0.5) * 3000, (chance(i + 0.5) - 0.62) * 2500];
    if (Math.hypot(x, z) < 480 || within(CITY, x, z)) continue;
    let near = 230;
    for (const [w, p] of ROADS) for (let k = 1; k < p.length && near > 60; k++) if (beside(p[k - 1], p[k], x, z, near + w)) near = gap(p[k - 1], p[k], x, z) - w;
    for (const p of [...STREAMS, ...WATER, CAMPUS, CITY]) for (let k = 1; k < p.length && near > 60; k++) if (beside(p[k - 1], p[k], x, z, near + 14)) near = gap(p[k - 1], p[k], x, z) - 14;
    if (near > 60) found.push([x, z, near]);
  }
  const kept = [];
  for (const [x, z, r] of found.sort((a, b) => b[2] - a[2])) if (kept.length < 26 && kept.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + r)) kept.push([x, z, r, r * lerp(0.2, 0.3, chance(x))]);
  return kept;
})();
// Their outline bulges, so none is a plain circle.
const bulge = (x, r, a) => r * (0.82 + 0.1 * Math.sin(2 * a + x) + 0.08 * Math.sin(3 * a + 2 * x));
const outline = ([x, z, r]) => Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * 2 * Math.PI; const k = bulge(x, r, a) * 0.95; return [x + Math.cos(a) * k, z + Math.sin(a) * k]; });
// The large woods of the map are hills too; how high is ours.
const HILLS = WOODS.filter((p) => { const xs = p.map(([x]) => x); return Math.max(...xs) - Math.min(...xs) > 250; });
function rise(x, z) {
  let y = 0;
  for (const [a, b, r, h] of KNOLLS) { const d = Math.hypot(x - a, z - b) / bulge(a, r, Math.atan2(z - b, x - a)); if (d < 1) y = Math.max(y, h * (1 - d * d) ** 1.4); }
  for (const p of HILLS) {
    if (!within(p, x, z)) continue;
    let near = Infinity;
    for (let i = 0; i < p.length; i++) near = Math.min(near, gap(p[i], p[(i + 1) % p.length], x, z));
    y = Math.max(y, 75 * (1 - Math.exp(-near / 110)));
  }
  return y;
}

const trace = (c, points, close) => { c.beginPath(); points.forEach(([x, z]) => c.lineTo(x, z)); if (close) c.closePath(); };
const fills = (c, polys, color) => { c.fillStyle = color; polys.forEach((p) => { trace(c, p, true); c.fill(); }); };
const strokes = (c, list, color, width) => { c.strokeStyle = color; c.lineWidth = width; list.forEach((p) => { trace(c, p); c.stroke(); }); };

// Paddies in autumn, green and gold, each quarter of them turned its own way.
export function paintLand(c, half) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#8B9A58';
  c.fillRect(-half, -half, 2 * half, 2 * half);
  const D = 260;
  for (let i = -7; i < 7; i++) for (let k = -7; k < 7; k++) {
    const seed = i * 31 + k * 17;
    const [x, z] = [i * D, k * D];
    if (x > half || z > half || x + D < -half || z + D < -half) continue;
    c.save();
    c.beginPath();
    c.rect(x, z, D, D);
    c.clip();
    c.translate(x + D / 2, z + D / 2);
    c.rotate((chance(seed) - 0.5) * 1.1);
    const [w, h] = [lerp(46, 84, chance(seed + 0.3)), lerp(20, 32, chance(seed + 0.6))];
    for (let a = -5; a < 5; a++) for (let b = -11; b < 11; b++) {
      const n = seed * 5 + a * 13 + b;
      c.fillStyle = ['#A9A85C', '#97A355', '#B7AC63', '#87994F', '#A2A45C', '#7E9150', '#B3A46A'][Math.floor(chance(n) * 7)];
      c.fillRect(a * w, b * h, w - 1.6, h - 1.2);
    }
    c.restore();
  }
  fills(c, [CITY], '#B4AFA3');
  fills(c, HOMES, '#A6A595');
  fills(c, YARDS, '#CDB78F');
  fills(c, PARKS, '#7C9854');
  fills(c, WOODS, '#587640');
  fills(c, KNOLLS.map(outline), '#587640');
  strokes(c, STREAMS, '#73893F', 26);
  strokes(c, STREAMS, '#5F7F86', 7);
  fills(c, WATER, '#55777D');
  fills(c, LOTS, '#7B7D7E');
  for (const [sport, text] of pitches) {
    const p = line(text);
    fills(c, [p], { soccer: '#4C8A3B', tennis: '#2F7F68', basketball: '#A9604A', badminton: '#2F7F68' }[sport] ?? '#9C9F98');
    strokes(c, [p], 'rgba(255,255,255,.85)', 0.6);
  }
  // The running track beside the park, round the pitch that the map shows.
  c.save();
  c.translate(441, 434);
  c.rotate(0.03);
  for (const [grow, color] of [[14, '#3F7F70'], [11, '#B0544A'], [0, '#4C8A3B']]) { c.fillStyle = color; c.beginPath(); c.roundRect(-37 - grow, -74 - grow, 74 + 2 * grow, 148 + 2 * grow, 37 + grow); c.fill(); }
  c.strokeStyle = 'rgba(255,255,255,.7)';
  c.lineWidth = 0.4;
  for (let g = 2; g < 11; g += 2) { c.beginPath(); c.roundRect(-37 - g, -74 - g, 74 + 2 * g, 148 + 2 * g, 37 + g); c.stroke(); }
  c.strokeRect(-33, -51, 66, 102);
  c.beginPath(); c.moveTo(-33, 0); c.lineTo(33, 0); c.stroke();
  c.beginPath(); c.arc(0, 0, 9, 0, 7); c.stroke();
  c.restore();
  c.restore();
}
export function paintRoads(c) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  const wide = (w) => w > 6.6;
  for (const big of [false, true]) {
    const some = ROADS.filter(([w]) => wide(w) === big);
    some.forEach(([w, p]) => strokes(c, [p], big ? '#C3BFB4' : '#A7A397', w + (big ? 5 : 1.2)));
    some.forEach(([w, p]) => strokes(c, [p], big ? '#595C5F' : w > 4 ? '#7A7C7C' : '#BDB39A', w));
  }
  for (const [w, p] of ROADS) if (w >= 11) {
    strokes(c, [p], '#D9B54A', 0.4);
    c.setLineDash([4, 5]);
    for (const s of [-1, 1]) strokes(c, [p.map(([x, z], i) => { const [a, b] = [p[Math.max(0, i - 1)], p[Math.min(p.length - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (s * w * (b[1] - a[1])) / l / 4, z + (s * w * (b[0] - a[0])) / l / 4]; })], 'rgba(255,255,255,.75)', 0.3);
    c.setLineDash([]);
  }
  c.restore();
}

// How thick the trees stand, 0 to 1, four metres to a dot; none on roads, roofs or water.
function growth() {
  const n = WIDE / 4;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.scale(0.25, 0.25);
  x.translate(WIDE / 2, WIDE / 2);
  x.lineJoin = x.lineCap = 'round';
  x.fillStyle = '#000';
  x.fillRect(-WIDE / 2, -WIDE / 2, WIDE, WIDE);
  strokes(x, STREAMS, '#383838', 34);
  // Rows of trees along the streets of the town and the road past the stadium.
  strokes(x, ROADS.filter(([w, p]) => w >= 11 && p.some(([a, b]) => within(CITY, a, b) || Math.hypot(a, b) < 420)).map(([, p]) => p), '#A0A0A0', 27);
  fills(x, HOMES, '#6C6C6C');
  fills(x, YARDS, '#181818');
  fills(x, PARKS, '#A8A8A8');
  fills(x, WOODS, '#FFF');
  fills(x, KNOLLS.map(outline), '#FFF');
  fills(x, [CAMPUS, ...WATER, ...LOTS, ...pitches.map(([, t]) => line(t)), line('388,340 494,340 494,528 388,528')], '#000');
  strokes(x, STREAMS, '#000', 12);
  ROADS.forEach(([w, p]) => strokes(x, [p], '#000', w + 5));
  [...flats, ...houses, ...halls].forEach(([, t]) => { const p = line(t); fills(x, [p], '#000'); strokes(x, [[...p, p[0]]], '#000', 7); });
  const data = x.getImageData(0, 0, n, n).data;
  return (a, b) => data[(Math.floor((b + WIDE / 2) / 4) * n + Math.floor((a + WIDE / 2) / 4)) * 4] / 255;
}

// Farmhouses and workshops strung along the small roads of the open country.
function farms() {
  const list = [];
  for (const [w, p] of ROADS) {
    if (w > 6.6 || w < 4) continue;
    for (let i = 1; i < p.length; i++) {
      const [[a, b], [c, d]] = [p[i - 1], p[i]];
      const long = Math.hypot(c - a, d - b);
      if (long < 24) continue;
      for (let at = 14; at < long - 10; at += 27) {
        const n = a * 0.37 + b * 0.71 + at;
        if (chance(n) > 0.24) continue;
        const [ux, uz] = [(c - a) / long, (d - b) / long];
        const side = chance(n + 1) > 0.5 ? 1 : -1;
        const shed = chance(n + 2) > 0.62;
        const [l, s, h] = shed ? [22 + chance(n + 3) * 16, 13 + chance(n + 4) * 6, 7] : [11 + chance(n + 3) * 4, 8, 4 + chance(n + 4) * 3];
        const [x, z] = [a + ux * at - uz * side * (s / 2 + 8), b + uz * at + ux * side * (s / 2 + 8)];
        if (Math.max(Math.abs(x), Math.abs(z)) > 1500 || Math.hypot(x, z) < 480 || within(CITY, x, z) || rise(x, z) > 0) continue;
        if (STREAMS.some((q) => q.some((e, k) => k && beside(q[k - 1], e, x, z, 30)))) continue;
        const clear = ([[-1, -1], [1, -1], [1, 1], [-1, 1]]).map(([e, f]) => [x + ux * e * l / 2 - uz * f * s / 2, z + uz * e * l / 2 + ux * f * s / 2]);
        if (list.some(([, , q]) => Math.hypot(q[0][0] - clear[0][0], q[0][1] - clear[0][1]) < 34)) continue;
        if (ROADS.some(([v, r]) => r.some((q, k) => k && clear.some(([e, f]) => beside(r[k - 1], q, e, f, v / 2 + 2))))) continue;
        list.push([h, shed, clear]);
      }
    }
  }
  return list;
}

// Walls and roofs of every house, coloured one by one. Low houses have pitched roofs.
function buildings(group) {
  const color = new THREE.Color();
  const wall = { flats: [[], [], []], shops: [[], [], []] };
  const roof = [[], [], []];
  const tri = (points, tint) => {
    color.set(tint);
    const [u, v] = [1, 2].map((k) => points[k].map((x, i) => x - points[0][i]));
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const s = (normal[1] < 0 ? -1 : 1) / (Math.hypot(...normal) || 1);
    for (const p of points) { roof[0].push(...p); roof[1].push(color.r, color.g, color.b); roof[2].push(...normal.map((x) => x * s)); }
  };
  let n = 0;
  const raise = (h, poly, kind, tones, lids, pitched) => {
    n += 1;
    const pick = (list) => list[Math.floor(chance(n) * list.length)];
    const [pos, uv, tone] = wall[kind];
    color.set(pick(tones));
    let run = 0;
    poly.forEach(([x, z], i) => {
      const [a, b] = poly[(i + 1) % poly.length];
      const next = run + Math.hypot(a - x, b - z) / 24;
      pos.push(x, -0.5, z, a, -0.5, b, a, h, b, x, -0.5, z, a, h, b, x, h, z);
      uv.push(run, 0, next, 0, next, h / 24, run, 0, next, h / 24, run, h / 24);
      for (let k = 0; k < 6; k++) tone.push(color.r, color.g, color.b);
      run = next;
    });
    const lid = pick(lids);
    if (pitched && poly.length === 4) {
      const long = (i) => Math.hypot(poly[(i + 1) % 4][0] - poly[i][0], poly[(i + 1) % 4][1] - poly[i][1]);
      const [a, b, c, d] = long(0) >= long(1) ? poly : [poly[1], poly[2], poly[3], poly[0]];
      const top = h + Math.min(long(0), long(1)) * 0.28;
      const p = ([x, z], y = h) => [x, y, z];
      const [e, f] = [p([(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], top), p([(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], top)];
      tri([p(a), p(b), f], lid); tri([p(a), f, e], lid); tri([p(d), p(c), f], lid); tri([p(d), f, e], lid);
      tri([p(a), e, p(d)], '#D8D0C0'); tri([p(b), f, p(c)], '#D8D0C0');
    } else {
      const flat = poly.map(([x, z]) => new THREE.Vector2(x, z));
      for (const face of THREE.ShapeUtils.triangulateShape(flat, [])) tri(face.map((k) => [poly[k][0], h, poly[k][1]]), lid);
    }
    // Stair houses on the flats.
    if (kind === 'flats' && h > 25) {
      const [cx, cz] = middle(poly);
      const [q, y] = [[[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([x, z]) => [cx + x, cz + z]), h + 4.5];
      q.forEach(([x, z], i) => { const [a, b] = q[(i + 1) % 4]; pos.push(x, h, z, a, h, b, a, y, b, x, h, z, a, y, b, x, y, z); for (let k = 0; k < 6; k++) { uv.push(0, 0); tone.push(0.8, 0.77, 0.71); } });
      tri([0, 1, 2].map((k) => [q[k][0], y, q[k][1]]), lid);
      tri([0, 2, 3].map((k) => [q[k][0], y, q[k][1]]), lid);
    }
  };
  flats.forEach(([h, t]) => raise(h, line(t), 'flats', ['#E9E4DA', '#DDD6C8', '#EFEBE3', '#D9DCDD'], ['#A9A79F', '#B7B2A6', '#8D7566']));
  houses.forEach(([h, t]) => raise(h, line(t), 'shops', ['#D9CBB4', '#C39F86', '#E4DDCF', '#B9BEC2', '#CDB9A0'], ['#8A4F3E', '#5B6168', '#A4654A', '#6D7F78', '#7A5A4C'], true));
  halls.forEach(([h, t]) => raise(h, line(t), 'shops', ['#D3CCBF', '#B9BEC2', '#C9A78E', '#E0DCD3'], ['#A8A7A1', '#7C9F8B', '#BDB9B0', '#94A29A']));
  farms().forEach(([h, shed, p]) => raise(h, p, 'shops', shed ? ['#C9CFD2', '#B7C4CC', '#D8D6CE'] : ['#DDD3C0', '#C9B79E'], shed ? ['#4F7FA6', '#7F9BA8', '#5E8F78', '#B8BDBF'] : ['#A4553D', '#4F6F8E', '#5E6469'], true));

  const windows = (back, panes, w, off, some = 1) => {
    const map = canvas(256, 256, (c) => {
      c.fillStyle = back;
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (chance(i * 9 + j) < some) { c.fillStyle = panes[(i * 5 + j * 3) % panes.length]; c.fillRect(i * 32 + off, j * 32 + 8, w, 17); }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  };
  const shape = (pos, tone) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
    return g;
  };
  const lit = [];
  for (const [name, [pos, uv, tone]] of Object.entries(wall)) {
    const g = shape(pos, tone);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const [w, off] = name === 'flats' ? [25, 3] : [20, 6];
    const skin = lambert('#FFFFFF', { map: windows('#FFFFFF', ['#7C8992', '#66747E', '#8E9AA2'], w, off), vertexColors: true, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: windows('#000', ['#E8C98A', '#8F7750', '#C9A66A'], w, off, 0.22), emissiveIntensity: 0 });
    lit.push(skin);
    group.add(new THREE.Mesh(g, skin));
  }
  const g = shape(roof[0], roof[1]);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(roof[2], 3));
  group.add(new THREE.Mesh(g, lambert('#FFFFFF', { vertexColors: true, side: THREE.DoubleSide })));
  return lit;
}

function trees(group, rough) {
  const thick = growth();
  const list = [];
  const step = rough ? 15 : 10;
  for (let i = 0, x = -1580; x < 1580; x += step) for (let z = -1580; z < 1580; z += step) {
    i += 1;
    const [px, pz] = [x + chance(i) * step * 0.9, z + chance(i + 0.3) * step * 0.9];
    const k = thick(px, pz);
    if (!k) continue;
    const deep = k > 0.9;
    // In the woods fewer, larger crowns stand for many.
    if (chance(i + 0.6) > (deep ? 0.36 : k * 0.62)) continue;
    list.push([px, rise(px, pz), pz, (deep ? 7.5 : 2.6) + chance(i + 0.8) * (deep ? 4.5 : 1.7), deep]);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  for (const [some, detail] of [[list.filter(([x, , z]) => Math.hypot(x, z) < 800), 1], [list.filter(([x, , z]) => Math.hypot(x, z) >= 800), 0]]) {
    const crowns = new THREE.InstancedMesh(topOnly(new THREE.IcosahedronGeometry(1, detail)), lambert('#FFFFFF'), some.length);
    some.forEach(([x, y, z, r, deep], i) => {
      crowns.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + r * (deep ? 0.5 : 1.15), z), q.setFromAxisAngle(up, i), new THREE.Vector3(r, r * (deep ? 0.9 : 1.15), r)));
      crowns.setColorAt(i, color.set(['#4F7341', '#5D8249', '#446638', '#6A8A4A', '#7D8A45'][Math.floor(chance(i) * 5)]).multiplyScalar(0.85 + chance(i + 0.4) * 0.3));
    });
    crowns.frustumCulled = false;
    group.add(crowns);
  }
}

// Earth under the trees of the hills.
function hills(group) {
  const earth = lambert('#54713C');
  const mound = (x, z, w, d, step) => {
    const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / step), Math.ceil(d / step)).rotateX(-Math.PI / 2).translate(x, 0, z);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = rise(p.getX(i), p.getZ(i)); p.setY(i, y > 0.3 ? y : -3); }
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, earth));
  };
  KNOLLS.forEach(([x, z, r]) => mound(x, z, 2 * r, 2 * r, r / 7));
  HILLS.forEach((poly) => {
    const box = [0, 1].map((n) => [Math.max(-1600, Math.min(...poly.map((p) => p[n]))), Math.min(1600, Math.max(...poly.map((p) => p[n])))]);
    const [w, d] = box.map(([a, b]) => b - a);
    if (w > 0 && d > 0) mound((box[0][0] + box[0][1]) / 2, (box[1][0] + box[1][1]) / 2, w, d, 28);
  });
}

function traffic(group, rough) {
  const cars = [];
  for (const [w, p] of ROADS) for (let i = 1; i < (w >= 11 ? p.length : 0); i++) {
    const [[a, b], [c, d]] = [p[i - 1], p[i]];
    const long = Math.hypot(c - a, d - b);
    for (let at = 4; at < long; at += 15) {
      const n = a + b * 0.3 + at;
      if (chance(n) < (rough ? 0.8 : 0.55)) continue;
      const by = (chance(n + 1) > 0.5 ? 1 : -1) * (w / 4 + (chance(n + 2) - 0.5) * 2.4);
      const [x, z] = [a + ((c - a) * at - (d - b) * by) / long, b + ((d - b) * at + (c - a) * by) / long];
      if (Math.max(Math.abs(x), Math.abs(z)) < 1200) cars.push([x, z, -Math.atan2(d - b, c - a)]);
    }
  }
  for (const lot of LOTS) {
    const [xs, zs] = [0, 1].map((k) => lot.map((p) => p[k]));
    for (let x = Math.min(...xs) + 4; x < Math.max(...xs); x += 8) for (let z = Math.min(...zs) + 2; z < Math.max(...zs); z += 2.7) if (chance(x * 3 + z) < 0.6 && within(lot, x - 3, z) && within(lot, x + 3, z)) cars.push([x, z, 0]);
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
  bodies.forEach((b) => { b.frustumCulled = false; });
  group.add(...bodies);
}

// `hole` is half the side of the sharper ground that outside.js lays in the middle.
export function buildTown(group, { rough, hole }) {
  const size = 2048;
  const map = canvas(size, size, (c) => {
    c.scale(size / WIDE, size / WIDE);
    c.translate(WIDE / 2, WIDE / 2);
    paintLand(c, WIDE / 2);
    paintRoads(c);
  });
  map.anisotropy = 8;
  const square = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => new THREE.Vector2(x, y));
  const sheet = new THREE.Shape(square(WIDE / 2));
  sheet.holes.push(new THREE.Path(square(hole)));
  const g = new THREE.ShapeGeometry(sheet);
  const { position, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / WIDE + 0.5, position.getY(i) / WIDE + 0.5);
  const floor = new THREE.Mesh(g.rotateX(-Math.PI / 2), lambert('#FFFFFF', { map }));
  floor.position.y = -0.04;
  floor.receiveShadow = true;
  group.add(floor);
  const rim = new THREE.Mesh(new THREE.RingGeometry(1500, 2500, 64).rotateX(-Math.PI / 2), lambert('#8B9A58'));
  rim.position.y = -2;
  group.add(rim);
  hills(group);
  const lit = buildings(group);
  trees(group, rough);
  traffic(group, rough);
  return lit;
}
