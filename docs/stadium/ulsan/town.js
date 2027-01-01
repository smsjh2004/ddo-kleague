// What lies around 문수축구경기장: the park with its pond in the east, the running track in the
// south, woods, and flats in the north. Places come from land.js; the squares, trees, a car park
// and what lies beyond the map are filled in by eye. The square is level with the walkway.
import * as THREE from '../three.js';
import { canvas, tubes, within } from '../shape.js';
import { buildings, greens, lots as mapped, pitches, roads, waters } from './land.js';

const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i, k = 1) => { const n = Math.sin(i * 12.9898 * k + k * 4.1) * 43758.5453; return n - Math.floor(n); };
const [NEAR, WIDE] = [620, 1840];
// The wide car park beyond the road in the south is not on the map.
const lots = [...mapped, [[18, 186], [126, 186], [126, 262], [18, 262]]];
const HOLE = [69, 88];
const box = (list) => [0, 1].flatMap((n) => [Math.min(...list.map((p) => p[n])), Math.max(...list.map((p) => p[n]))]);
// What the stadium stands on, a little beyond its roof.
const SITE = Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * 2 * Math.PI; return [Math.cos(a) * 122, Math.sin(a) * 140]; });

function picture(size) {
  const fine = size === NEAR;
  return canvas(2048, 2048, (c) => {
    c.scale(2048 / size, 2048 / size);
    c.translate(size / 2, size / 2);
    c.lineJoin = c.lineCap = 'round';
    const path = (list, close) => { c.beginPath(); list.forEach(([x, z]) => c.lineTo(x, z)); if (close) c.closePath(); };
    const fill = (list, color) => { path(list, true); c.fillStyle = color; c.fill(); };
    c.fillStyle = '#8F9A78';
    c.fillRect(-WIDE / 2, -WIDE / 2, WIDE, WIDE);
    greens.forEach(([kind, ...g]) => fill(g, kind === 'residential' ? '#AFB1A2' : kind === 'wood' ? '#55703F' : '#7E9659'));
    waters.forEach((w) => { path(w, true); c.fillStyle = '#4E7480'; c.fill(); c.strokeStyle = '#A9A58F'; c.lineWidth = 2; c.stroke(); });
    // Paving round the stadium, blue close to the gates.
    fill(SITE, '#ADA79D');
    c.strokeStyle = '#6FA3C4';
    c.lineWidth = 9;
    c.beginPath(); c.roundRect(-97, -116, 194, 232, 64); c.stroke();
    if (fine) { c.save(); path(SITE, true); c.clip(); c.strokeStyle = 'rgba(70,62,54,.16)'; c.lineWidth = 0.25; for (let i = -140; i < 141; i += 3) { c.beginPath(); c.moveTo(-122, i); c.lineTo(122, i); c.stroke(); } c.restore(); }
    // The running track round the second pitch.
    for (const [w, tone] of [[30, '#4FA79A'], [20, '#B5604C']]) { c.beginPath(); c.roundRect(-97 - 34 - w * 0.72, 232 - 52 - w * 0.95, 68 + w * 1.44, 104 + w * 1.9, 52); c.fillStyle = tone; c.fill(); }
    lots.forEach((lot) => {
      fill(lot, '#77797B');
      if (!fine) return;
      const [x0, x1, z0, z1] = box(lot);
      c.save();
      path(lot, true);
      c.clip();
      for (let x = x0 + 8, r = 0; x < x1; x += 16, r++) {
        c.fillStyle = '#808284';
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
    for (const [sport, ...line] of pitches) {
      if (sport !== 'soccer') continue;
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
  // The square again from close by: paving stones, and the blue way with sharp edges.
  const round = (x, z, r) => { const s = new THREE.Path(); s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.absarc(x - r, -z + r, r, -Math.PI / 2, 0); s.lineTo(x, z - r); s.absarc(x - r, z - r, r, 0, Math.PI / 2); s.lineTo(-x + r, z); s.absarc(-x + r, z - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -z + r); s.absarc(-x + r, -z + r, r, Math.PI, Math.PI * 1.5); return s.getPoints(10); };
  const stones = (base, tones) => {
    const map = canvas(512, 512, (c) => {
      c.fillStyle = base;
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 16; i++) for (let k = 0; k < 8; k++) { c.fillStyle = tones[Math.floor(chance(i * 8 + k) * tones.length)]; c.fillRect(k * 64 + (i % 2) * 32 + 1.5, i * 32 + 1.5, 61, 29); if (i % 2 && k === 7) c.fillRect(-32 + 1.5, i * 32 + 1.5, 61, 29); }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    map.repeat.set(1 / 4, 1 / 4);
    return map;
  };
  const lay = (outline, hole, y, map) => {
    const s = new THREE.Shape(outline);
    s.holes.push(new THREE.Path(hole));
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), lambert('#FFFFFF', { map, polygonOffset: true, polygonOffsetFactor: -y * 100, polygonOffsetUnits: -y * 100 }));
    mesh.position.y = y;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  lay(SITE.map(([x, z]) => new THREE.Vector2(x, z)), [[-HOLE[0], -HOLE[1]], [-HOLE[0], HOLE[1]], [HOLE[0], HOLE[1]], [HOLE[0], -HOLE[1]]].map(([x, z]) => new THREE.Vector2(x, z)), 0.01, stones('#857D72', ['#A39B90', '#ABA398', '#9C948A', '#A79E91']));
  lay(round(101.5, 120.5, 68.5), round(92.5, 111.5, 59.5), 0.02, stones('#5F93B5', ['#6FA3C4', '#73A7C8', '#6B9FC0']));
  const far = new THREE.Mesh(new THREE.RingGeometry(900, 1700, 64).rotateX(-Math.PI / 2), lambert('#A09E95'));
  far.position.y = -1.5;
  group.add(far);

  const shapes = (those) => {
    const [walls, tile, tint, roofs, cover] = [[], [], [], [], []];
    those.forEach(([h, ...line], n) => {
      const tall = h > 24;
      color.set((tall ? ['#E6E4DF', '#DADCDE', '#E4DDD2', '#D3D3D0'] : ['#C9BFB0', '#D8D3C8', '#B59C8B', '#C4C6C6', '#D9CDB8'])[(n * 7) % (tall ? 4 : 5)]);
      let run = 0;
      line.forEach(([x, z], i) => {
        const [a, b] = line[(i + 1) % line.length];
        const next = run + Math.hypot(a - x, b - z);
        walls.push(x, -1, z, a, -1, b, a, h, b, x, -1, z, a, h, b, x, h, z);
        for (const [s, t] of [[run, 0], [next, 0], [next, h], [run, 0], [next, h], [run, h]]) { tile.push(s / 12, t / 12); tint.push(color.r, color.g, color.b); }
        run = next;
      });
      color.set(tall ? '#B9BCBC' : ['#8FA09A', '#8D9290', '#A9ABA6', '#7F978C', '#A08F84'][(n * 3) % 5]);
      const lid = new THREE.ShapeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, z))));
      lid.index.array.forEach((i) => { roofs.push(lid.attributes.position.getX(i), h, lid.attributes.position.getY(i)); cover.push(color.r, color.g, color.b); });
    });
    return { walls, tile, tint, roofs, cover };
  };
  const panes = (night) => {
    const map = canvas(256, 256, (c) => {
      c.fillStyle = night ? '#000000' : '#FFFFFF';
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
        if (night && (i * 7 + k * 5) % 3) continue;
        c.fillStyle = night ? '#FFDCA0' : (i * 3 + k * 5) % 4 ? '#6B7C8A' : '#7E909C';
        c.fillRect(i * 64 + 12, k * 64 + 16, 40, 28);
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  };
  const facade = lambert('#FFFFFF', { map: panes(false), vertexColors: true, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: panes(true), emissiveIntensity: 0 });
  const solid = (into, p, c, material, u) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.computeVertexNormals();
    into.add(new THREE.Mesh(g, material));
    return g;
  };
  const top = lambert('#FFFFFF', { vertexColors: true, side: THREE.DoubleSide });
  const raise = (into, those) => {
    const { walls, tile, tint, roofs, cover } = shapes(those);
    solid(into, walls, tint, facade, tile);
    const lids = solid(into, roofs, cover, top).attributes.normal;
    for (let i = 0; i < lids.count; i++) lids.setXYZ(i, 0, 1, 0);
  };
  raise(group, buildings);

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
    return !waters.some((l) => within(l, x, z)) && !(Math.abs(x + 97) < 62 && Math.abs(z - 232) < 84) && !lots.some((l) => within(l, x, z)) && !pitches.some(([, ...l]) => within(l, x, z)) && !within(SITE, x, z) && !buildings.some(([, ...l]) => within(l, x, z));
  };
  // Trees stand in rows round the squares.
  for (let a = 0; a < 90; a++) { const t = (a / 90) * 2 * Math.PI; const [x, z] = [Math.cos(t) * 130, Math.sin(t) * 148]; if (a % 9 && clear(x, z)) spots.push([x, z, 6 + chance(a) * 3]); }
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
  // The park all round is full of trees, in loose groups.
  for (let i = 0; i < 1500 * share; i++) {
    const [t, r] = [i * 2.39996, 138 + 290 * Math.sqrt(((i * 0.7548777) % 1))];
    const [x, z] = [Math.cos(t) * r, Math.sin(t) * r * 1.06];
    if (Math.sin(x / 31 + 1) + Math.cos(z / 27) + Math.sin((x + z) / 19) > -0.3 && !greens.some(([kind, ...g]) => kind === 'wood' && within(g, x, z)) && clear(x, z)) spots.push([x, z, 6 + chance(i, 2) * 4]);
  }
  const scatter = (area, n, tall) => {
    const [x0, x1, z0, z1] = box(area);
    for (let i = 0; i < n; i++) {
      const [x, z] = [x0 + ((i * 0.7548777) % 1) * (x1 - x0), z0 + ((i * 0.5698403) % 1) * (z1 - z0)];
      if (within(area, x, z) && Math.max(Math.abs(x), Math.abs(z)) < 900 && clear(x, z)) spots.push([x, z, tall + chance(i, 2) * 4]);
    }
  };
  greens.forEach(([kind, ...g]) => { const [x0, x1, z0, z1] = box(g); scatter(g, Math.min(kind === 'wood' ? 620 : 150, ((x1 - x0) * (z1 - z0)) / (kind === 'residential' ? 320 : kind === 'wood' ? 75 : 150)) * share, kind === 'wood' ? 8 : 6); });
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, rough ? 0 : 1), lambert('#FFFFFF'), spots.length * 3);
  spots.forEach(([x, z, h], i) => {
    for (let k = 0; k < 3; k++) {
      const out = k ? h * 0.15 : 0;
      const r = h * 0.27 * (0.85 + chance(i * 3 + k) * 0.3);
      crowns.setMatrixAt(i * 3 + k, m.compose(v(x + Math.sin(i * 3.1 + k * 2.6) * out, h * (0.52 + k * 0.13), z + Math.cos(i * 3.1 + k * 2.6) * out), q, v(r, r * 1.1, r)));
      crowns.setColorAt(i * 3 + k, color.set(['#4F7341', '#5D8249', '#446638', '#54783F'][i % 4]).multiplyScalar(0.86 + chance(i + k, 4) * 0.3));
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

  const [boxes, flats] = [[], []];
  // Beyond the map: small houses, flats in groups, and hills on the horizon.
  for (let i = 0; i < (rough ? 420 : 900); i++) {
    const a = chance(i) * 2 * Math.PI;
    const r = 905 + chance(i, 2) * 170;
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
  // Hills all round; the highest, 문수산, in the west.
  const hills = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 9, 0, 2 * Math.PI, 0, 1.75), lambert('#6C8575'), 44);
  q.identity();
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * 2 * Math.PI;
    const s = 130 + chance(i) * 90;
    hills.setMatrixAt(i, m.compose(v(Math.cos(a) * 1560, -4, Math.sin(a) * 1560), q, v(s * 2, s * (0.34 + 0.62 * Math.max(0, Math.cos(a - Math.PI)) ** 3), s * 2.2)));
  }
  hills.frustumCulled = false;
  group.add(hills);
  return { lit: [facade, homes] };
}
