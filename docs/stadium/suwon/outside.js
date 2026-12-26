// The outside of the stands and what lies around them. The ground is as high as the walkway
// inside, so the lower stands lie below it. Roads, buildings, woods and car parks come from
// OpenStreetMap; columns, stair towers and pavilions are read off aerial photos, and what
// stands under the long sides of the roof is a guess.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { buildings, lots, pitches, roads, water, woods } from './land.js';
import { avenue, buildTown, paintTown, RIDGE } from './town.js';

export const GROUND = 8.1;
const G = 900;

const within = (line, x, z) => {
  let inside = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [[ax, az], [bx, bz]] = [line[i], line[j]];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
};
const box = (list) => [0, 1].flatMap((n) => [Math.min(...list.map((p) => p[n])), Math.max(...list.map((p) => p[n]))]);

export function buildOutside(shell, { rough, at, facing, sweep, back, under }) {
  const both = { side: THREE.DoubleSide };
  const add = (g, material, cast = true) => { const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; shell.add(m); return m; };
  const concrete = new THREE.MeshLambertMaterial({ color: '#B7B8B5', ...both });
  // Glass halls behind the long sides, open columns and round stair towers behind the ends.
  const panes = canvas(1024, 256, (c) => {
    c.fillStyle = '#C9CED1';
    c.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 32; i++) for (let k = 0; k < 5; k++) { c.fillStyle = ['#5C7F93', '#7197A9', '#48697C', '#86AAB8'][(i * 5 + k * 3) % 4]; c.fillRect(i * 32 + 2, k * 51 + 3, 28, 46); }
  });
  panes.wrapS = THREE.RepeatWrapping;
  panes.repeat.set(5, 1);
  const glass = new THREE.MeshLambertMaterial({ map: panes, ...both, emissive: '#FFE9BF', emissiveMap: panes, emissiveIntensity: 0 });
  const quarter = Math.PI / 2;
  for (const mid of [0, 2 * quarter]) {
    const [t0, t1] = [mid - 0.82 * 0.85, mid + 0.82 * 0.85];
    add(sweep(() => [[back + 3, GROUND], [back + 3, GROUND + 12.5]], t0, t1, 60), glass);
    add(sweep(() => [[back - 2, GROUND + 12.5], [back + 4.2, GROUND + 12.5], [back + 4.2, GROUND + 13.6], [back - 2, GROUND + 13.6]], t0, t1, 60), concrete);
  }
  const columns = [];
  for (const mid of [quarter, 3 * quarter]) {
    for (let i = -5; i <= 5; i++) {
      const t = mid + i * 0.122;
      columns.push([at(t, back - 1, GROUND), at(t, back - 1, under(back - 1))], [at(t, 30, GROUND), at(t, 30, under(30))]);
      if (i === 5) continue;
      const p = at(t + 0.061, back - 3.6, 0);
      const high = under(back - 7) - GROUND;
      const tower = add(new THREE.CylinderGeometry(3.1, 3.1, high, 24, 1, true), concrete);
      tower.position.set(p.x, GROUND + high / 2, p.z);
    }
  }
  shell.add(tubes(columns, 0.55, concrete));
  // Entrance pavilions stand between the ends and the ring road.
  const lot = (w, h, d, color, p, ry) => { const m = add(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color })); m.position.set(p.x, GROUND + h / 2, p.z); m.rotation.y = ry; };
  for (const [mid, list] of [[quarter, [-0.24, 0.24]], [3 * quarter, [-0.24, 0.24]], [0, [-0.3, 0.3]], [2 * quarter, [-0.72, 0.72]]]) {
    for (const d of list) {
      const t = mid + d;
      const off = mid % Math.PI ? 57 : 66;
      for (const s of [-1, 1]) lot(3.4, 4.2, 3.4, '#DADCDB', at(t + s * 0.045, off), facing(t));
      const lid = at(t, off).setY(0);
      const m = add(new THREE.BoxGeometry(15, 0.5, 4.4), concrete);
      m.position.set(lid.x, GROUND + 4.3, lid.z);
      m.rotation.y = facing(t);
    }
  }
  const { group, flags, lit } = grounds(rough, at);
  return { group, flags, lit: [glass, ...lit] };
}

function groundPicture(rough, at) {
  const S = (rough ? 2048 : 4096) / G;
  return canvas(G * S, G * S, (c) => {
    c.scale(S, S);
    c.translate(G / 2, G / 2);
    c.fillStyle = '#A5A498';
    c.fillRect(-G / 2, -G / 2, G, G);
    const path = (list, close) => { c.beginPath(); list.forEach(([x, z]) => c.lineTo(x, z)); if (close) c.closePath(); };
    const fill = (list, color) => { path(list, true); c.fillStyle = color; c.fill(); };
    // Lawns of the park between the stadium and the roads round it.
    c.fillStyle = '#7C9554';
    c.beginPath(); c.ellipse(-10, 0, 235, 265, 0, 0, 7); c.fill();
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${Math.random() > 0.5 ? '150,160,90' : '60,85,40'},.09)`; c.beginPath(); c.arc((Math.random() - 0.5) * 480, (Math.random() - 0.5) * 540, 1 + Math.random() * 4, 0, 7); c.fill(); }
    woods.forEach((w) => fill(w, '#5C7A41'));
    water.forEach((w) => fill(w, '#4B7484'));
    // The round plaza of rings and spokes north-west of the stadium.
    c.save();
    c.translate(-150, -150);
    for (const [r, color] of [[58, '#B9AE9C'], [46, '#A08C78'], [32, '#C4BCAC'], [17, '#97826E']]) { c.fillStyle = color; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
    c.strokeStyle = '#DAD5CA';
    c.lineWidth = 1.2;
    for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo(Math.cos(i * 0.2618) * 17, Math.sin(i * 0.2618) * 17); c.lineTo(Math.cos(i * 0.2618) * 58, Math.sin(i * 0.2618) * 58); c.stroke(); }
    c.restore();
    // Around the stands: brick, then the grey ring road with its yellow lines.
    const round = (off) => Array.from({ length: 121 }, (_, i) => { const p = at((i / 120) * 2 * Math.PI, off); return [p.x, p.z]; });
    fill(round(80), '#C4BEB1');
    fill(round(73), '#875F56');
    fill(round(60), '#CFCAC0');
    // Pale paving with squares of brick, and brick all over under the tips of the roof.
    for (let i = 0; i < 96; i++) {
      const [a, b] = [(i / 96) * 2 * Math.PI, ((i + 0.62) / 96) * 2 * Math.PI];
      const tip = Math.abs(Math.sin(a)) > 0.6 && Math.abs(Math.cos(a)) > 0.45;
      for (const [o0, o1] of tip ? [[44, 59.5]] : [[45.5, 50], [52.5, 57]]) {
        if (!tip && i % 2) continue;
        const list = [at(a, o0), at(tip ? a + 0.066 : b, o0), at(tip ? a + 0.066 : b, o1), at(a, o1)].map((p) => [p.x, p.z]);
        fill(list, tip ? '#96584B' : '#B08D7B');
      }
    }
    for (const off of [61.2, 66.5, 71.8]) { path(round(off), true); c.strokeStyle = '#D9A640'; c.lineWidth = 0.35; c.stroke(); }
    lots.forEach((lot) => {
      fill(lot, '#6A6D6F');
      const [x0, x1, z0, z1] = box(lot);
      c.save();
      path(lot, true);
      c.clip();
      c.strokeStyle = 'rgba(255,255,255,.75)';
      c.lineWidth = 0.2;
      for (let x = x0 + 8; x < x1; x += 16) for (let z = z0; z < z1; z += 2.5) { c.beginPath(); c.moveTo(x - 5, z); c.lineTo(x + 5, z); c.stroke(); }
      c.restore();
    });
    c.lineJoin = c.lineCap = 'round';
    const sorted = [...roads].sort((a, b) => a[0] - b[0]);
    for (const [w, ...line] of sorted) { path(line); c.strokeStyle = w > 3 ? '#C2BFB6' : '#CFC9B8'; c.lineWidth = w > 3 ? w + 4 : w; c.stroke(); }
    for (const [w, ...line] of sorted) if (w > 3) { path(line); c.strokeStyle = '#565A5E'; c.lineWidth = w; c.stroke(); }
    for (const [w, ...line] of sorted) if (w > 10) { path(line); c.strokeStyle = '#DDB44A'; c.lineWidth = 0.4; c.stroke(); }
    paintTown(c, fill);
    for (const [sport, ...line] of pitches.slice(1)) {
      fill(line, sport === 'soccer' ? '#4E8C3C' : sport === 'tennis' ? '#2F8B62' : '#5E9450');
      path(line, true);
      c.strokeStyle = 'rgba(255,255,255,.85)';
      c.lineWidth = 0.4;
      c.stroke();
    }
  });
}

function grounds(rough, at) {
  const group = new THREE.Group();
  const flags = [];
  const picture = groundPicture(rough, at);
  const square = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2((x * G) / 2, (y * G) / 2)));
  // It ends under the upper stands, where the walkway takes over.
  square.holes.push(new THREE.Path(Array.from({ length: 121 }, (_, i) => { const p = at((i / 120) * 2 * Math.PI, 43); return new THREE.Vector2(p.x, -p.z); })));
  const flat = new THREE.ShapeGeometry(square);
  const { position: spot, uv } = flat.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, spot.getX(i) / G + 0.5, spot.getY(i) / G + 0.5);
  const floor = new THREE.Mesh(flat.rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: picture }));
  floor.position.y = GROUND - 0.02;
  floor.receiveShadow = true;
  const far = new THREE.Mesh(new THREE.RingGeometry(430, 1400, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#A5A498' }));
  far.position.y = GROUND - 0.7;
  group.add(floor, far);

  // Every building of the map in one mesh: windows on the walls, flat roofs.
  const [walls, tile, tint, roofs, cover] = [[], [], [], [], []];
  const color = new THREE.Color();
  buildings.forEach(([h, ...line], n) => {
    const tall = h > 24;
    color.set((tall ? ['#E8E4DA', '#DCDDDD', '#E6DCCB'] : ['#C9BFB0', '#D8D3C8', '#B98F78', '#C4C6C6', '#D9CDB8'])[(n * 7) % (tall ? 3 : 5)]);
    let run = 0;
    line.forEach(([x, z], i) => {
      const [a, b] = line[(i + 1) % line.length];
      const next = run + Math.hypot(a - x, b - z);
      const [y0, y1] = [GROUND - 0.7, GROUND + h];
      walls.push(x, y0, z, a, y0, b, a, y1, b, x, y0, z, a, y1, b, x, y1, z);
      for (const [u, v] of [[run, 0], [next, 0], [next, h], [run, 0], [next, h], [run, h]]) { tile.push(u / 12, v / 12); tint.push(color.r, color.g, color.b); }
      run = next;
    });
    color.set(tall ? '#B9BCBC' : ['#5F9A7E', '#8D9290', '#A9ABA6', '#6E9F8A', '#A3694F'][(n * 3) % 5]);
    const lid = new THREE.ShapeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, z))));
    lid.index.array.forEach((i) => { roofs.push(lid.attributes.position.getX(i), GROUND + h, lid.attributes.position.getY(i)); cover.push(color.r, color.g, color.b); });
  });
  const windows = canvas(256, 256, (c) => {
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { c.fillStyle = (i * 3 + k * 5) % 4 ? '#6B7C8A' : '#7E909C'; c.fillRect(i * 64 + 12, k * 64 + 16, 40, 28); }
  });
  windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
  const night = canvas(256, 256, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if ((i * 7 + k * 5) % 3 === 0) { c.fillStyle = '#E8C98A'; c.fillRect(i * 64 + 12, k * 64 + 16, 40, 28); }
  });
  night.wrapS = night.wrapT = THREE.RepeatWrapping;
  const facade = new THREE.MeshLambertMaterial({ map: windows, vertexColors: true, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: night, emissiveIntensity: 0 });
  const solid = (p, c, material, u) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.castShadow = true;
    group.add(m);
    return m;
  };
  solid(walls, tint, facade, tile);
  const lids = solid(roofs, cover, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const up = lids.geometry.attributes.normal;
  for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0);

  // Trees fill the woods, and stand round the ring road and between the parked cars.
  const spots = [];
  const room = rough ? 420 : 900;
  woods.forEach((wood) => {
    const [x0, x1, z0, z1] = box(wood);
    const n = Math.min(160, ((x1 - x0) * (z1 - z0)) / 60);
    for (let i = 0; i < n && spots.length < room; i++) {
      const [x, z] = [x0 + ((i * 0.7548777) % 1) * (x1 - x0), z0 + ((i * 0.5698403) % 1) * (z1 - z0)];
      if (within(wood, x, z)) spots.push([x, z, 7 + ((i * 0.37) % 1) * 5]);
    }
  });
  const clear = (x, z) => !lots.some((l) => within(l, x, z)) && !buildings.some(([, ...l]) => within(l, x, z))
    && !roads.some(([w, ...l]) => l.some(([a, b], i) => {
      if (!i) return false;
      const [p, q] = l[i - 1];
      const [dx, dz] = [a - p, b - q];
      const k = Math.max(0, Math.min(1, ((x - p) * dx + (z - q) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - p - k * dx, z - q - k * dz) < w / 2 + 3;
    }));
  for (let i = 0; i < 260; i++) {
    const p = at((i / 260) * 2 * Math.PI, 80 + (i % 3) * 9);
    if (Math.hypot(p.x + 150, p.z + 150) > 60 && clear(p.x, p.z)) spots.push([p.x, p.z, 6 + (i % 4)]);
  }
  if (!rough) spots.push(...avenue(clear));
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, rough ? 0 : 1), new THREE.MeshLambertMaterial(), spots.length * 4);
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const trunks = [];
  spots.forEach(([x, z, h], i) => {
    for (let k = 0; k < 4; k++) {
      const out = k ? h * 0.17 : 0;
      const r = h * 0.24 * (0.85 + ((i * 0.37 + k * 0.29) % 1) * 0.3);
      crowns.setMatrixAt(i * 4 + k, m.compose(new THREE.Vector3(x + Math.sin(i * 3.1 + k * 2.1) * out, GROUND + h * (0.56 + (k % 3) * 0.13), z + Math.cos(i * 3.1 + k * 2.1) * out), q, new THREE.Vector3(r, r * 1.05, r)));
      crowns.setColorAt(i * 4 + k, color.set(['#4F7341', '#5D8249', '#446638'][i % 3]).multiplyScalar(0.86 + ((i * 0.61 + k * 0.3) % 1) * 0.3));
    }
    trunks.push([new THREE.Vector3(x, GROUND, z), new THREE.Vector3(x, GROUND + h * 0.5, z)]);
  });
  crowns.castShadow = true;
  group.add(crowns, tubes(trunks, 0.2, new THREE.MeshLambertMaterial({ color: '#5B4636' })));

  const cars = [];
  lots.forEach((lot) => {
    const [x0, x1, z0, z1] = box(lot);
    for (let x = x0 + 8, r = 0; x < x1; x += 16, r++) for (let z = z0 + 1.2, k = 0; z < z1; z += 2.5, k++) for (const s of [-1, 1]) {
      if ((k * 7 + r * 13 + s * 3) % 10 < 4 || !within(lot, x + s * 5, z)) continue;
      cars.push([x + s * 2.7, z]);
    }
  });
  const bodies = [[4.4, 0.75, 1.8, 0.65], [2.3, 0.6, 1.6, 1.3]].map(([l, h, w, y]) => new THREE.InstancedMesh(new THREE.BoxGeometry(l, h, w).translate(0, y, 0), new THREE.MeshLambertMaterial(), cars.length));
  cars.forEach(([x, z], i) => {
    bodies.forEach((b) => b.setMatrixAt(i, m.makeTranslation(x, GROUND, z)));
    bodies[0].setColorAt(i, color.set(['#F2F3F4', '#2A2D31', '#8E959B', '#F2F3F4', '#33485F', '#A33A32', '#C9CDD0'][(i * 5) % 7]));
    bodies[1].setColorAt(i, color.set('#22282E'));
  });
  bodies.forEach((b) => { b.castShadow = true; });
  group.add(...bodies);

  // Street lamps on the ring road, flags before the west side, hills on the horizon.
  const posts = Array.from({ length: 36 }, (_, i) => at((i / 36) * 2 * Math.PI, 73, GROUND));
  group.add(tubes(posts.map((p) => [p, p.clone().setY(GROUND + 8)]), 0.1, new THREE.MeshLambertMaterial({ color: '#6B7178' })));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: '#FFF1D2', toneMapped: false }), posts.length);
  posts.forEach((p, i) => bulbs.setMatrixAt(i, m.makeTranslation(p.x, GROUND + 8, p.z)));
  group.add(bulbs);
  const poles = Array.from({ length: 9 }, (_, i) => at(Math.PI + (i - 4) * 0.07, 77, GROUND));
  group.add(tubes(poles.map((p) => [p, p.clone().setY(GROUND + 11)]), 0.08, new THREE.MeshLambertMaterial({ color: '#D5D8DA' })));
  poles.forEach((p, i) => {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5, 6, 1).translate(1.2, 0, 0), new THREE.MeshLambertMaterial({ color: ['#FFFFFF', '#1D4FA8', '#CB4A2C'][i % 3], side: THREE.DoubleSide }));
    flag.position.copy(p).setY(GROUND + 10);
    group.add(flag);
    flags.push(flag);
  });
  const hills = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshLambertMaterial({ color: '#6B8560' }), RIDGE.length);
  RIDGE.forEach(([x, z, r, h], i) => hills.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(r, h, r))));
  group.add(hills);
  const homes = buildTown(group, { ground: GROUND, rough });
  return { group, flags, lit: [facade, ...homes] };
}
