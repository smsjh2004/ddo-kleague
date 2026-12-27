// The city around 대구iM뱅크PARK: car parks and streets, the old ball park to the west, a small
// football pitch to the north and blocks of flats on all sides. Places come from land.js;
// trees, small houses and what lies beyond the map are filled in by eye.
import * as THREE from '../three.js';
import { canvas, tubes, within } from '../shape.js';
import { buildings, greens, lots, pitches, roads } from './land.js';

const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i, k = 1) => { const n = Math.sin(i * 12.9898 * k + k * 4.1) * 43758.5453; return n - Math.floor(n); };
const [NEAR, WIDE] = [620, 1840];
export const HOLE = [55, 73];
const box = (list) => [0, 1].flatMap((n) => [Math.min(...list.map((p) => p[n])), Math.max(...list.map((p) => p[n]))]);
// What the stadium stands on, a little beyond its roof.
const SITE = [[-70, -62], [-55, -86], [55, -86], [69, -62], [69, 62], [55, 86], [-55, 86], [-70, 62]];
const DIAMOND = pitches.find(([sport]) => sport === 'baseball').slice(1);

function picture(size) {
  const fine = size === NEAR;
  return canvas(2048, 2048, (c) => {
    c.scale(2048 / size, 2048 / size);
    c.translate(size / 2, size / 2);
    c.lineJoin = c.lineCap = 'round';
    const path = (list, close) => { c.beginPath(); list.forEach(([x, z]) => c.lineTo(x, z)); if (close) c.closePath(); };
    const fill = (list, color) => { path(list, true); c.fillStyle = color; c.fill(); };
    c.fillStyle = '#A8A59C';
    c.fillRect(-WIDE / 2, -WIDE / 2, WIDE, WIDE);
    greens.forEach(([kind, ...g]) => fill(g, kind === 'residential' ? '#AFB1A2' : kind === 'garden' ? '#8E9C70' : '#7F9560'));
    // Paving round the stadium, and lawn and paths round the ball park.
    fill([[-232, -100], [114, -114], [116, 130], [-232, 134]], '#B9B4AA');
    fill([[-228, -36], [-100, -36], [-78, 60], [-84, 112], [-228, 112]], '#8A9A68');
    fill([[-70, -90], [72, -90], [72, 90], [-70, 90]], '#A9A69F');
    lots.forEach((lot) => {
      fill(lot, '#77797B');
      if (!fine) return;
      const [x0, x1, z0, z1] = box(lot);
      c.save();
      path(lot, true);
      c.clip();
      // Every other row of bays is green.
      for (let x = x0 + 8, r = 0; x < x1; x += 16, r++) {
        c.fillStyle = r % 2 ? '#8D9A66' : '#808284';
        c.fillRect(x - 5.2, z0, 10.4, z1 - z0);
        c.strokeStyle = 'rgba(255,255,255,.7)';
        c.lineWidth = 0.2;
        for (let z = z0; z < z1; z += 2.5) { c.beginPath(); c.moveTo(x - 5, z); c.lineTo(x + 5, z); c.stroke(); }
      }
      c.restore();
    });
    const sorted = [...roads].sort((a, b) => a[0] - b[0]);
    for (const [w, ...line] of sorted) if (w > 0) { path(line); c.strokeStyle = '#C3BFB4'; c.lineWidth = w + (w >= 10 ? 7 : 2.5); c.stroke(); }
    for (const [w, ...line] of sorted) if (w > 0) { path(line); c.strokeStyle = w >= 10 ? '#5B5E62' : '#7A7C7E'; c.lineWidth = w; c.stroke(); }
    for (const [w, ...line] of sorted) if (w >= 10) { path(line); c.strokeStyle = '#DDB44A'; c.lineWidth = 0.45; c.stroke(); }
    for (const [w, ...line] of sorted) if (w < 0) { path(line); c.strokeStyle = '#8B8276'; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = '#565351'; c.lineWidth = 0.5; c.stroke(); }
    // The ball park: grass, the earth of the infield and a warning track.
    fill(DIAMOND, '#B77B4C');
    c.save();
    path(DIAMOND, true);
    c.clip();
    c.translate(-160, 38);
    c.scale(0.93, 0.93);
    c.translate(160, -38);
    fill(DIAMOND, '#5E8F45');
    c.restore();
    const home = [-117, 80];
    c.save();
    path(DIAMOND, true);
    c.clip();
    c.fillStyle = '#B77B4C';
    c.beginPath(); c.moveTo(...home); c.arc(...home, 47, Math.PI * 0.97, Math.PI * 1.55); c.fill();
    c.fillStyle = '#5E8F45';
    c.save(); c.translate(...home); c.rotate(-2.33 - Math.PI / 4); c.fillRect(4, 4, 24, 24); c.restore();
    c.restore();
    for (const [sport, ...line] of pitches) {
      if (sport !== 'soccer' || within(line, 0, 0)) continue;
      fill(line, '#4F8F4A');
      const [x0, x1, z0, z1] = box(line);
      c.strokeStyle = 'rgba(255,255,255,.85)';
      c.lineWidth = 0.35;
      c.strokeRect(x0 + 4, z0 + 4, x1 - x0 - 8, z1 - z0 - 8);
      c.beginPath(); c.moveTo((x0 + x1) / 2, z0 + 4); c.lineTo((x0 + x1) / 2, z1 - 4); c.stroke();
      c.beginPath(); c.arc((x0 + x1) / 2, (z0 + z1) / 2, 8, 0, 7); c.stroke();
    }
  });
}

export function buildTown(group, { rough }) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const square = (size, [a, b], y) => {
    const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new THREE.Vector2((x * size) / 2, (z * size) / 2)));
    s.holes.push(new THREE.Path([[-a, -b], [-a, b], [a, b], [a, -b]].map(([x, z]) => new THREE.Vector2(x, z))));
    const g = new THREE.ShapeGeometry(s);
    const { position, uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / size + 0.5, position.getY(i) / size + 0.5);
    const mesh = new THREE.Mesh(g.rotateX(-Math.PI / 2), lambert('#FFFFFF', { map: picture(size) }));
    mesh.position.y = y;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  square(NEAR, HOLE, 0);
  square(WIDE, [NEAR / 2 - 2, NEAR / 2 - 2], -0.4);
  const far = new THREE.Mesh(new THREE.RingGeometry(900, 1700, 64).rotateX(-Math.PI / 2), lambert('#A09E95'));
  far.position.y = -1.5;
  group.add(far);

  // Every building of the map in one mesh.
  const [walls, tile, tint, roofs, cover] = [[], [], [], [], []];
  buildings.forEach(([h, ...line], n) => {
    const tall = h > 24;
    color.set((tall ? ['#ECEAE4', '#E2E3E4', '#EDE5D8', '#DDDCD8'] : ['#C9BFB0', '#D8D3C8', '#B98F78', '#C4C6C6', '#D9CDB8'])[(n * 7) % (tall ? 4 : 5)]);
    let run = 0;
    line.forEach(([x, z], i) => {
      const [a, b] = line[(i + 1) % line.length];
      const next = run + Math.hypot(a - x, b - z);
      walls.push(x, -1, z, a, -1, b, a, h, b, x, -1, z, a, h, b, x, h, z);
      for (const [s, t] of [[run, 0], [next, 0], [next, h], [run, 0], [next, h], [run, h]]) { tile.push(s / 12, t / 12); tint.push(color.r, color.g, color.b); }
      run = next;
    });
    color.set(tall ? '#B9BCBC' : ['#8FA09A', '#8D9290', '#A9ABA6', '#6F9A86', '#A08A7A'][(n * 3) % 5]);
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

  // Trees along the wide streets, in the parks and between the flats.
  const spots = [];
  const busy = new Map();
  const cell = (x, z) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;
  for (const [w, ...line] of roads) for (let i = 1; i < line.length; i++) {
    const [[a, b], [x, z]] = [line[i - 1], line[i]];
    const n = Math.ceil(Math.hypot(x - a, z - b) / 4);
    for (let k = 0; k <= n; k++) { const p = [a + ((x - a) * k) / n, b + ((z - b) * k) / n, Math.abs(w) / 2 + 2.6]; const at = cell(...p); if (!busy.has(at)) busy.set(at, []); busy.get(at).push(p); }
  }
  const clear = (x, z) => {
    for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) if (busy.get(cell(x + i * 16, z + k * 16))?.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) return false;
    return Math.hypot(x + 92, z - 96) > 27 && !lots.some((l) => within(l, x, z)) && !pitches.some(([, ...l]) => within(l, x, z)) && !within(SITE, x, z) && !buildings.some(([, ...l]) => within(l, x, z));
  };
  // The street in the east is lined with tall trees, and the car parks with red ones.
  const red = new Set();
  for (let z = -110; z < 130; z += 6.5) for (const x of [118, 125]) spots.push([x + chance(z, 2), z, 9 + chance(z) * 3]);
  for (let z = -84; z < 62; z += 7) { if (Math.abs(z + 6) < 7) continue; red.add(spots.length); spots.push([97, z, 5 + chance(z)]); }
  for (let x = -30; x < 50; x += 7) { red.add(spots.length); spots.push([x, 106, 5 + chance(x)]); }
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
  const share = rough ? 0.4 : 1;
  const scatter = (area, n, tall) => {
    const [x0, x1, z0, z1] = box(area);
    for (let i = 0; i < n; i++) {
      const [x, z] = [x0 + ((i * 0.7548777) % 1) * (x1 - x0), z0 + ((i * 0.5698403) % 1) * (z1 - z0)];
      if (within(area, x, z) && Math.max(Math.abs(x), Math.abs(z)) < 900 && clear(x, z)) spots.push([x, z, tall + chance(i, 2) * 4]);
    }
  };
  greens.forEach(([kind, ...g]) => { const [x0, x1, z0, z1] = box(g); scatter(g, Math.min(90, ((x1 - x0) * (z1 - z0)) / (kind === 'residential' ? 320 : 160)) * share, 6); });
  scatter([[-232, -100], [-72, -104], [-72, 134], [-232, 134]], 260 * share, 6);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, rough ? 0 : 1), lambert('#FFFFFF'), spots.length * 3);
  spots.forEach(([x, z, h], i) => {
    for (let k = 0; k < 3; k++) {
      const out = k ? h * 0.15 : 0;
      const r = h * 0.27 * (0.85 + chance(i * 3 + k) * 0.3);
      crowns.setMatrixAt(i * 3 + k, m.compose(v(x + Math.sin(i * 3.1 + k * 2.6) * out, h * (0.52 + k * 0.13), z + Math.cos(i * 3.1 + k * 2.6) * out), q, v(r, r * 1.1, r)));
      crowns.setColorAt(i * 3 + k, color.set(red.has(i) ? '#A8503A' : ['#4F7341', '#5D8249', '#446638'][i % 3]).multiplyScalar(0.86 + chance(i + k, 4) * 0.3));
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
      if (chance(k * 3 + r * 101 + s) < 0.6 || !within(lot, x + s * 5, z) || spots.some(([a, b]) => Math.abs(a - x - s * 2.7) < 3.4 && Math.abs(b - z) < 1.8)) continue;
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

  // The ball park has light masts, a low stand behind home plate and a dark board.
  const [boxes, flats, masts] = [[], [], []];
  for (const [x, z] of [[-86, 20], [-104, -34], [-196, -32], [-228, 40], [-196, 104], [-92, 104]]) { masts.push([v(x, 0, z), v(x, 30, z)]); boxes.push([x, 28, z, 5, 5, 0.8, Math.atan2(160 + x, 38 - z) + Math.PI, '#C9CDD0']); }
  boxes.push([-186, 5, -34, 20, 11, 1.4, 0.35, '#23282C'], [-92, 0, 96, 40, 6, 12, 0.76, '#C9C3B6'], [-92, 6, 96, 44, 0.5, 14, 0.76, '#D9D7D0']);
  group.add(tubes(masts, 0.45, lambert('#B9BDC0')));

  // Between and beyond the map: small houses, flats in groups, and hills on the horizon.
  for (let i = 0; i < (rough ? 700 : 1900); i++) {
    const [x, z] = [-890 + ((i * 0.7548777) % 1) * 1780, -890 + ((i * 0.5698403) % 1) * 1780];
    if (x > -240 && x < 126 && Math.abs(z) < 200) continue;
    if (clear(x, z) && clear(x + 7, z + 6) && clear(x - 7, z - 6) && !greens.some(([, ...g]) => within(g, x, z))) boxes.push([x, 0, z, 9 + chance(i, 6) * 7, 4 + chance(i, 4) * 7, 8 + chance(i, 5) * 4, chance(i, 3) > 0.5 ? 0 : Math.PI / 2, ['#8FA09A', '#9AA19D', '#D6D2C8', '#A9765C', '#C2BDB2', '#6F9A86'][i % 6]]);
  }
  for (let i = 0; i < (rough ? 420 : 900); i++) {
    const a = chance(i) * 2 * Math.PI;
    const r = 905 + chance(i, 2) * 380;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const tall = chance(Math.floor(a * 6) + 40, 3) > 0.45 && i % 2;
    if (tall) flats.push([x, -1, z, 30, 50 + chance(i, 5) * 46, 14, Math.floor(a * 6) * 0.7, ['#E9E6DE', '#DFE1E2', '#E8DECF'][i % 3]]);
    else boxes.push([x, -1, z, 14 + chance(i, 6) * 16, 5 + chance(i, 4) * 10, 12, a, ['#8FA09A', '#9AA19D', '#B3AFA5', '#A9765C', '#C2BDB2'][i % 5]]);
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
  // Daegu lies in a bowl of hills, higher in the north and the south.
  const hills = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 9, 0, 2 * Math.PI, 0, 1.75), lambert('#7B8F8C'), 44);
  q.identity();
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * 2 * Math.PI;
    const s = 130 + chance(i) * 90;
    hills.setMatrixAt(i, m.compose(v(Math.cos(a) * 1480, -4, Math.sin(a) * 1480), q, v(s * 2.2, s * (0.25 + 0.35 * Math.sin(a) ** 2), s * 2.2)));
  }
  hills.frustumCulled = false;
  group.add(hills);
  return [facade, homes];
}
