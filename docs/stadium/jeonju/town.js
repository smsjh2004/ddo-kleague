// The country around 전주월드컵경기장: car parks, the park to the east with its rows of trees, the
// golf course, a ball park being built, fields, and blocks of flats to the north-east. Places
// come from land.js; heights, trees and what lies beyond the map are read off aerial photos.
import * as THREE from '../three.js';
import { canvas, tubes, within } from '../shape.js';
import { half, spot } from './ring.js';
import { buildings, golf, greens, lots, pitches, roads, water, woods } from './land.js';

const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i, k = 1) => { const n = Math.sin(i * 12.9898 * k + k * 4.1) * 43758.5453; return n - Math.floor(n); };
const [NEAR, WIDE] = [780, 1840];
// The site south of the stadium where a ball park is being built, and the avenue in the park.
const SITE = [[-196, 236], [34, 232], [30, 440], [-200, 446]];
const PARK = [[250, -58], [600, -58], [600, 62], [250, 62]];
const box = (list) => [0, 1].flatMap((n) => [Math.min(...list.map((p) => p[n])), Math.max(...list.map((p) => p[n]))]);

// The ground from above, `size` metres across.
function picture(size) {
  const S = 2048 / size;
  const fine = size === NEAR;
  return canvas(2048, 2048, (c) => {
    c.scale(S, S);
    c.translate(size / 2, size / 2);
    c.lineJoin = c.lineCap = 'round';
    const path = (list, close) => { c.beginPath(); list.forEach(([x, z]) => c.lineTo(x, z)); if (close) c.closePath(); };
    const fill = (list, color) => { path(list, true); c.fillStyle = color; c.fill(); };
    c.fillStyle = '#8C9268';
    c.fillRect(-WIDE / 2, -WIDE / 2, WIDE, WIDE);
    // Fields and market gardens in strips, denser away from the stadium.
    const strip = 74;
    for (let i = 0, x = -WIDE / 2; x < WIDE / 2; x += strip) for (let z = -WIDE / 2; z < WIDE / 2; z += strip, i++) {
      c.fillStyle = ['#8F9A63', '#A39A6C', '#7C8B55', '#A89F7C', '#87935F', '#9AA06C'][Math.floor(chance(i) * 6)];
      c.fillRect(x + 2, z + 2, strip - 4, strip - 4);
      if (chance(i, 3) > 0.72) { c.fillStyle = 'rgba(226,230,228,.75)'; for (let k = 6; k < strip - 8; k += 8) c.fillRect(x + 6, z + k, strip - 12, 5); } else { c.fillStyle = 'rgba(60,70,35,.13)'; for (let k = 4; k < strip; k += 6) c.fillRect(x + 2, z + k, strip - 4, 2); }
    }
    // Built-up land lies under the houses.
    fill([[270, -900], [920, -900], [920, 900], [560, 900], [470, 200], [440, -250], [300, -330]], '#A7A396');
    greens.forEach(([kind, ...g]) => fill(g, kind === 'park' ? '#7B9150' : kind === 'farmland' ? '#959C66' : '#839757'));
    fill([[-206, -200], [214, -204], [228, 216], [-206, 218]], '#7F8E55');
    woods.forEach((w) => fill(w, '#4F6B3B'));
    golf.forEach(([, ...g]) => {
      fill(g, '#6E8B48');
      c.save();
      path(g, true);
      c.clip();
      for (let i = 0; i < 26; i++) {
        const [x, z, turn, long] = [-190 + chance(i) * 540, 240 + chance(i, 2) * 420, chance(i, 5) * 3, 40 + chance(i, 3) * 60];
        c.save();
        c.translate(x, z);
        c.rotate(turn);
        c.fillStyle = i % 5 ? '#87AA55' : '#D9CCA0';
        c.beginPath(); c.ellipse(0, 0, i % 5 ? long : 9, i % 5 ? 13 : 5, 0, 0, 7); c.fill();
        c.restore();
      }
      c.restore();
    });
    fill(SITE, '#B08E68');
    for (let i = 0; i < 160; i++) { c.fillStyle = i % 2 ? 'rgba(90,60,35,.12)' : 'rgba(235,215,180,.14)'; c.beginPath(); c.arc(-190 + chance(i) * 214, 240 + chance(i, 2) * 196, 2 + chance(i, 3) * 9, 0, 7); c.fill(); }
    // The avenue of the park: paving, a round fountain and lawns beside it.
    fill(PARK, '#74904B');
    c.fillStyle = '#B9A898'; c.fillRect(250, -24, 330, 48);
    c.fillStyle = '#C9BCAE'; c.fillRect(250, -7, 330, 14);
    c.fillStyle = '#7F9A54';
    for (let x = 262; x < 560; x += 40) for (const z of [-20, 11]) c.fillRect(x, z, 30, 9);
    c.fillStyle = '#C9BCAE'; c.beginPath(); c.arc(522, 8, 22, 0, 7); c.fill();
    water.forEach((w) => fill(w, '#4B7484'));
    lots.forEach((lot) => {
      fill(lot, '#707376');
      if (!fine) return;
      const [x0, x1, z0, z1] = box(lot);
      c.save();
      path(lot, true);
      c.clip();
      c.strokeStyle = 'rgba(255,255,255,.7)';
      c.lineWidth = 0.22;
      for (let x = x0 + 8; x < x1; x += 16) for (let z = z0; z < z1; z += 2.5) { c.beginPath(); c.moveTo(x - 5, z); c.lineTo(x + 5, z); c.stroke(); }
      c.restore();
    });
    const sorted = [...roads].sort((a, b) => a[0] - b[0]);
    for (const [w, ...line] of sorted) { path(line); c.strokeStyle = w > 3 ? '#B9B6A8' : '#CBC3AE'; c.lineWidth = w > 3 ? w + 3 : w; c.stroke(); }
    for (const [w, ...line] of sorted) if (w > 3) { path(line); c.strokeStyle = w > 8 ? '#5A5D60' : '#74777A'; c.lineWidth = w; c.stroke(); }
    for (const [w, ...line] of sorted) if (w >= 10) { path(line); c.strokeStyle = '#DDB44A'; c.lineWidth = 0.45; c.stroke(); }
    for (const [sport, ...line] of pitches) {
      if (sport === 'soccer') continue;
      fill(line, sport === 'x' ? '#6F9350' : '#3F8E62');
      path(line, true);
      c.strokeStyle = 'rgba(255,255,255,.8)';
      c.lineWidth = 0.4;
      c.stroke();
    }
  });
}

export function buildTown(group, { rough, edge }) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const square = (size, hole, y) => {
    const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector2((a * size) / 2, (b * size) / 2)));
    s.holes.push(new THREE.Path(hole));
    const g = new THREE.ShapeGeometry(s);
    const { position, uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / size + 0.5, position.getY(i) / size + 0.5);
    const mesh = new THREE.Mesh(g.rotateX(-Math.PI / 2), lambert('#FFFFFF', { map: picture(size) }));
    mesh.position.y = y;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const H = NEAR / 2 - 2;
  square(NEAR, Array.from({ length: 8 }, (_, i) => { const p = spot(i, half(i, 24), 24); return new THREE.Vector2(p.x, -p.z); }), 0);
  square(WIDE, [[-H, -H], [-H, H], [H, H], [H, -H]].map(([x, y]) => new THREE.Vector2(x, y)), -0.4);
  const far = new THREE.Mesh(new THREE.RingGeometry(900, 1700, 64).rotateX(-Math.PI / 2), lambert('#949A74'));
  far.position.y = -1.5;
  group.add(far);

  // Every building of the map in one mesh. Long narrow blocks in the north-east are flats.
  const [walls, tile, tint, roofs, cover] = [[], [], [], [], []];
  buildings.forEach(([given, ...line], n) => {
    let [long, wide] = [0, Infinity];
    line.forEach(([x, z], i) => { const [a, b] = line[(i + 1) % line.length]; const d = Math.hypot(a - x, b - z); long = Math.max(long, d); if (d > 4) wide = Math.min(wide, d); });
    const cz = line.reduce((sum, [, z]) => sum + z / line.length, 0);
    const h = given <= 9 && cz < -200 && long > 38 && long / wide > 2.2 ? 42 + chance(n) * 20 : given;
    const tall = h > 24;
    color.set((tall ? ['#E8E4DA', '#DCDDDD', '#E6DCCB'] : ['#C9BFB0', '#D8D3C8', '#B98F78', '#C4C6C6', '#D9CDB8'])[(n * 7) % (tall ? 3 : 5)]);
    let run = 0;
    line.forEach(([x, z], i) => {
      const [a, b] = line[(i + 1) % line.length];
      const next = run + Math.hypot(a - x, b - z);
      walls.push(x, -1, z, a, -1, b, a, h, b, x, -1, z, a, h, b, x, h, z);
      for (const [s, t] of [[run, 0], [next, 0], [next, h], [run, 0], [next, h], [run, h]]) { tile.push(s / 12, t / 12); tint.push(color.r, color.g, color.b); }
      run = next;
    });
    color.set(tall ? '#B9BCBC' : ['#4E86A8', '#8D9290', '#A9ABA6', '#5F9A7E', '#A3694F'][(n * 3) % 5]);
    const lid = new THREE.ShapeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, z))));
    lid.index.array.forEach((i) => { roofs.push(lid.attributes.position.getX(i), h, lid.attributes.position.getY(i)); cover.push(color.r, color.g, color.b); });
  });
  const panes = (night) => {
    const map = canvas(256, 256, (c) => {
      c.fillStyle = night ? '#000000' : '#FFFFFF';
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
        if (night && (i * 7 + k * 5) % 3) continue;
        c.fillStyle = night ? '#E8C98A' : (i * 3 + k * 5) % 4 ? '#6B7C8A' : '#7E909C';
        c.fillRect(i * 64 + 12, k * 64 + 16, 40, 28);
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  };
  const facade = lambert('#FFFFFF', { map: panes(false), vertexColors: true, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: panes(true), emissiveIntensity: 0 });
  const solid = (p, c, material, u) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, material));
    return g;
  };
  solid(walls, tint, facade, tile);
  const lids = solid(roofs, cover, lambert('#FFFFFF', { vertexColors: true, side: THREE.DoubleSide })).attributes.normal;
  for (let i = 0; i < lids.count; i++) lids.setXYZ(i, 0, 1, 0);

  // Trees: rows in the park, along the wide roads, in the woods, on the golf course and round
  // the car parks.
  const spots = [];
  const busy = new Map();
  const cell = (x, z) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;
  for (const [w, ...line] of roads) for (let i = 1; i < line.length; i++) {
    const [[a, b], [x, z]] = [line[i - 1], line[i]];
    const n = Math.ceil(Math.hypot(x - a, z - b) / 4);
    for (let k = 0; k <= n; k++) { const p = [a + ((x - a) * k) / n, b + ((z - b) * k) / n, w / 2 + 2.6]; const at = cell(...p); if (!busy.has(at)) busy.set(at, []); busy.get(at).push(p); }
  }
  const clear = (x, z) => {
    for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) if (busy.get(cell(x + i * 16, z + k * 16))?.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) return false;
    return !lots.some((l) => within(l, x, z)) && !within(edge, x * 0.88, z * 0.88) && !buildings.some(([, ...l]) => within(l, x, z)) && !within(SITE, x, z);
  };
  for (let x = 256; x < 575; x += 9) for (const z of [-52, -44, -36, -28, 28, 36, 44, 52]) if (clear(x, z)) spots.push([x, z, 7 + chance(spots.length) * 4]);
  for (const [w, ...line] of roads) {
    if (w < 10) continue;
    for (let i = 1; i < line.length; i++) {
      const [[a, b], [x, z]] = [line[i - 1], line[i]];
      const long = Math.hypot(x - a, z - b);
      for (let d = 6; d < long; d += rough ? 26 : 14) for (const s of [-1, 1]) {
        const p = [a + ((x - a) * d - (z - b) * s * (w / 2 + 4)) / long, b + ((z - b) * d + (x - a) * s * (w / 2 + 4)) / long];
        if (Math.max(...p.map(Math.abs)) < 700 && clear(...p)) spots.push([...p, 6 + chance(spots.length) * 3]);
      }
    }
  }
  const scatter = (area, n, tall) => {
    const [x0, x1, z0, z1] = box(area);
    for (let i = 0; i < n; i++) {
      const [x, z] = [x0 + ((i * 0.7548777) % 1) * (x1 - x0), z0 + ((i * 0.5698403) % 1) * (z1 - z0)];
      if (within(area, x, z) && Math.max(Math.abs(x), Math.abs(z)) < 900 && clear(x, z)) spots.push([x, z, tall + chance(i, 2) * 5]);
    }
  };
  const share = rough ? 0.4 : 1;
  golf.forEach(([, ...g]) => scatter(g, 300 * share, 7));
  woods.forEach((w) => scatter(w, Math.min(320, w.length * 26) * share, 8));
  greens.forEach(([kind, ...g]) => { if (kind === 'park') scatter(g, 46 * share, 6); });
  scatter([[-206, -200], [214, -204], [228, 216], [-206, 218]], 520 * share, 6);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, rough ? 0 : 1), lambert('#FFFFFF'), spots.length * 3);
  spots.forEach(([x, z, h], i) => {
    for (let k = 0; k < 3; k++) {
      const out = k ? h * 0.15 : 0;
      const r = h * 0.27 * (0.85 + chance(i * 3 + k) * 0.3);
      crowns.setMatrixAt(i * 3 + k, m.compose(v(x + Math.sin(i * 3.1 + k * 2.6) * out, h * (0.52 + k * 0.13), z + Math.cos(i * 3.1 + k * 2.6) * out), q, v(r, r * 1.1, r)));
      crowns.setColorAt(i * 3 + k, color.set(['#4F7341', '#5D8249', '#446638'][i % 3]).multiplyScalar(0.86 + chance(i + k, 4) * 0.3));
    }
  });
  crowns.castShadow = true;
  crowns.frustumCulled = false;
  group.add(crowns, tubes(spots.map(([x, z, h]) => [v(x, 0, z), v(x, h * 0.5, z)]), 0.2, lambert('#5B4636')));

  // Parked cars, and some on the wide roads.
  const cars = [];
  lots.forEach((lot) => {
    const [x0, x1, z0, z1] = box(lot);
    for (let x = x0 + 8, r = 0; x < x1; x += 16, r++) for (let z = z0 + 1.2, k = 0; z < z1; z += 2.5, k++) for (const s of [-1, 1]) {
      if (chance(k * 3 + r * 101 + s) < 0.62 || !within(lot, x + s * 5, z) || within(edge, x * 0.86, z * 0.86)) continue;
      cars.push([x + s * 2.7, z, 0]);
    }
  });
  for (const [w, ...line] of roads) for (let i = 1; w >= 10 && i < line.length; i++) {
    const [[a, b], [x, z]] = [line[i - 1], line[i]];
    const long = Math.hypot(x - a, z - b);
    for (let d = 5; d < long; d += 24) { const n = cars.length + i * 31; if (chance(n, 3) > 0.5) { const s = (chance(n) > 0.5 ? 1 : -1) * (w / 2 - 2.4); cars.push([a + ((x - a) * d - (z - b) * s) / long, b + ((z - b) * d + (x - a) * s) / long, Math.atan2(-(z - b), x - a)]); } }
  }
  const bodies = [[4.4, 0.75, 1.8, 0.65], [2.3, 0.6, 1.6, 1.3]].map(([l, h, w, y]) => new THREE.InstancedMesh(new THREE.BoxGeometry(l, h, w).translate(0, y, 0), lambert('#FFFFFF'), cars.length));
  cars.forEach(([x, z, turn], i) => {
    bodies.forEach((b) => b.setMatrixAt(i, m.makeRotationY(turn).setPosition(x, 0, z)));
    bodies[0].setColorAt(i, color.set(['#F2F3F4', '#2A2D31', '#8E959B', '#F2F3F4', '#33485F', '#A33A32', '#C9CDD0'][(i * 5) % 7]));
    bodies[1].setColorAt(i, color.multiplyScalar(0.62));
  });
  bodies[0].castShadow = true;
  bodies.forEach((b) => { b.frustumCulled = false; });
  group.add(...bodies);

  // The ball park: a ring of bare concrete frames and three cranes.
  const boxes = [];
  const jibs = [];
  for (let i = 0; i < 15; i++) {
    const a = 0.3 + i * 0.2;
    const [x, z] = [-84 + Math.cos(a) * 66, 324 + Math.sin(a) * 66];
    boxes.push([x, 0, z, 11, 7 + (i % 4) * 2.5, 13, -a, '#B9B5AB']);
  }
  for (const [x, z, h] of [[-150, 300, 42], [-20, 300, 46], [-84, 408, 40]]) jibs.push([v(x, 0, z), v(x, h, z)], [v(x - 12, h - 2, z + 5), v(x + 38, h - 2, z - 16)], [v(x, h + 5, z), v(x + 38, h - 2, z - 16)], [v(x, h, z), v(x, h + 5, z)]);
  group.add(tubes(jibs, 0.5, lambert('#E0B02C')));

  // Beyond the map: low houses to the east, flats in groups, and hills on the horizon.
  const flats = [];
  const built = [[280, -880], [890, -880], [890, 880], [580, 880], [480, 190], [450, -250], [310, -320]];
  for (let i = 0; i < (rough ? 420 : 1100); i++) {
    const [x, z] = [280 + ((i * 0.7548777) % 1) * 610, -880 + ((i * 0.5698403) % 1) * 1760];
    if (within(built, x, z) && !within(PARK, x, z) && clear(x, z) && clear(x + 7, z + 6) && clear(x - 7, z - 6) && !greens.some(([, ...g]) => within(g, x, z))) boxes.push([x, 0, z, 9 + chance(i, 6) * 7, 4 + chance(i, 4) * 5, 8 + chance(i, 5) * 4, chance(i, 3) > 0.5 ? 0.12 : 0.12 + Math.PI / 2, ['#4E86A8', '#9AA19D', '#D6D2C8', '#A9765C', '#C2BDB2', '#5F9A7E'][i % 6]]);
  }
  for (let i = 0; i < (rough ? 220 : 520); i++) {
    const a = -1.25 + chance(i) * 2.6;
    const r = 905 + chance(i, 2) * 330;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const tall = chance(Math.floor(a * 6) + 40, 3) > 0.5 && i % 2;
    if (tall) flats.push([x, -1, z, 44, 40 + chance(i, 5) * 26, 13, Math.floor(a * 6) * 0.7, ['#E9E6DE', '#DFE1E2', '#E8DECF'][i % 3]]);
    else boxes.push([x, -1, z, 14 + chance(i, 6) * 16, 5 + chance(i, 4) * 8, 12, a, ['#4E86A8', '#9AA19D', '#B3AFA5', '#A9765C', '#C2BDB2'][i % 5]]);
  }
  const blocks = (list, material) => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), material, list.length);
    list.forEach(([x, y, z, w, h, d, turn, paint], i) => { mesh.setMatrixAt(i, m.compose(v(x, y, z), q.setFromAxisAngle(up, turn), v(w, h, d))); mesh.setColorAt(i, color.set(paint)); });
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  const face = (night) => canvas(64, 128, (c) => {
    c.fillStyle = night ? '#000000' : '#FFFFFF';
    c.fillRect(0, 0, 64, 128);
    c.fillStyle = night ? '#E8C98A' : '#8496A3';
    for (let i = 0; i < 4; i++) for (let k = 0; k < 14; k++) if (!night || (i * 7 + k * 5) % 3 === 0) c.fillRect(i * 16 + 3, k * 9 + 3, 10, 4);
  });
  const homes = lambert('#FFFFFF', { map: face(false), emissive: '#FFFFFF', emissiveMap: face(true), emissiveIntensity: 0 });
  blocks(boxes, lambert('#FFFFFF'));
  blocks(flats, homes);
  const ridge = Array.from({ length: 44 }, (_, i) => {
    const a = (i / 44) * 2 * Math.PI;
    // Flat country to the north-west, mountains to the south and east.
    const s = (Math.cos(a - 0.7) > -0.3 ? 170 : 90) + chance(i) * 90;
    return [Math.cos(a) * 1480, Math.sin(a) * 1480, s * 2.2, s * (Math.cos(a - 0.7) > -0.3 ? 0.4 : 0.14)];
  });
  const hills = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 9, 0, 2 * Math.PI, 0, 1.75), lambert('#7B9290'), ridge.length);
  q.identity();
  ridge.forEach(([x, z, r, h], i) => hills.setMatrixAt(i, m.compose(v(x, -4, z), q, v(r, h, r))));
  hills.frustumCulled = false;
  group.add(hills);
  return [facade, homes];
}
