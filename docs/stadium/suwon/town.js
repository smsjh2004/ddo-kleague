// Past the car parks of 수원월드컵경기장: the driving range behind its nets, the training ground
// with its red track, the wooded hill to the north-east and the city around. Places come from
// the street map; heights, nets and the far city are read off aerial photos by eye.
import * as THREE from '../three.js';
import { canvas, topOnly, tubes } from '../shape.js';
import { roads, water } from './land.js';

const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const RANGE = [[-60, -375], [18, -216], [-22, -192], [-120, -347]];
const TRACK = { x: 158, z: -208, turn: Math.atan2(-120, 75), long: 132, wide: 88 };
const chance = (i, k = 1) => { const n = Math.sin(i * 12.9898 * k + k * 4.1) * 43758.5453; return n - Math.floor(n); };

// How high the wooded hill stands over the plain, low round the temple in its valley.
export function hillAt(x, z) {
  const d = Math.hypot((x - 255) / 390, (z + 640) / 290);
  if (d >= 1) return 0;
  const valley = 1 - Math.exp(-(((x - 165) / 85) ** 2 + ((z + 450) / 100) ** 2));
  return 70 * (1 - d * d) ** 1.5 * valley * (0.85 + 0.15 * Math.sin(x * 0.021) * Math.cos(z * 0.027));
}

// The hills on the horizon, higher to the north: x, z, radius and height.
export const RIDGE = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * 2 * Math.PI;
  const s = 150 + ((i * 53) % 90);
  return [Math.cos(a) * 1080, Math.sin(a) * 1080, s * 1.6, s * (Math.sin(a) < 0 ? 0.55 : 0.28)];
});

// Painted on the ground: the lawn of the range, and the track with its lanes.
export function paintTown(c, fill) {
  fill(RANGE, '#5C9A4C');
  c.save();
  c.translate(TRACK.x, TRACK.z);
  c.rotate(TRACK.turn);
  const oval = (long, wide) => { c.beginPath(); c.roundRect(-long / 2, -wide / 2, long, wide, wide / 2); };
  const { long, wide } = TRACK;
  oval(long + 4, wide + 4); c.fillStyle = '#C9C3B4'; c.fill();
  oval(long, wide); c.fillStyle = '#A34A38'; c.fill();
  c.strokeStyle = 'rgba(255,255,255,.7)';
  c.lineWidth = 0.25;
  for (let i = 1; i < 7; i++) { oval(long - i * 2.5, wide - i * 2.5); c.stroke(); }
  oval(long - 17, wide - 17); c.fillStyle = '#5E9A45'; c.fill();
  for (let i = 0; i < 9; i += 2) { c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(-45 + i * 10, -29, 10, 58); }
  c.strokeStyle = 'rgba(255,255,255,.9)';
  c.lineWidth = 0.35;
  c.strokeRect(-45, -29, 90, 58);
  c.beginPath(); c.moveTo(0, -29); c.lineTo(0, 29); c.stroke();
  c.beginPath(); c.arc(0, 0, 8, 0, 7); c.stroke();
  for (const s of [-1, 1]) c.strokeRect(s > 0 ? 31 : -45, -17, 14, 34);
  c.restore();
}

// Where trees stand along the wide roads.
export function avenue(clear) {
  const spots = [];
  for (const [w, ...line] of roads) {
    if (w < 13) continue;
    for (let i = 1; i < line.length; i++) {
      const [[a, b], [x, z]] = [line[i - 1], line[i]];
      const long = Math.hypot(x - a, z - b);
      const [dx, dz] = [(x - a) / long, (z - b) / long];
      for (let d = 6; d < long; d += 12) for (const s of [-1, 1]) {
        const p = [a + dx * d - dz * s * (w / 2 + 3.4), b + dz * d + dx * s * (w / 2 + 3.4)];
        if (Math.max(...p.map(Math.abs)) < 440 && clear(...p)) spots.push([...p, 6 + chance(spots.length) * 3]);
      }
    }
  }
  return spots;
}

export function buildTown(group, { ground, rough }) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const boxes = (list, material, lift = 0) => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), material, list.length);
    list.forEach(([x, y, z, w, h, d, turn, color], i) => {
      mesh.setMatrixAt(i, m.compose(v(x, y + lift, z), q.setFromAxisAngle(up, turn), v(w, h, d)));
      mesh.setColorAt(i, tint.set(color));
    });
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };

  // The range: masts, and nets between them up to 32 metres.
  const HIGH = 32;
  const net = canvas(128, 128, (c) => {
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = 'rgba(58,150,96,.4)';
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(38,110,70,.9)';
    c.lineWidth = 5;
    c.strokeRect(0, 0, 128, 128);
  });
  net.wrapS = net.wrapT = THREE.RepeatWrapping;
  const cloth = lambert('#FFFFFF', { map: net, side: THREE.DoubleSide, depthWrite: false });
  cloth.userData.clear = 0.8;
  const masts = [];
  RANGE.forEach(([x, z], i) => {
    const [a, b] = RANGE[(i + 1) % RANGE.length];
    const long = Math.hypot(a - x, b - z);
    const n = Math.round(long / 13);
    // The short side by the stadium is the building people play from.
    const open = i === 1;
    if (!open) {
      const g = new THREE.PlaneGeometry(long, HIGH);
      const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * long) / 6.5, (uv.getY(k) * HIGH) / 6.5);
      const side = new THREE.Mesh(g, cloth);
      side.position.set((x + a) / 2, ground + HIGH / 2, (z + b) / 2);
      side.rotation.y = Math.atan2(-(b - z), a - x);
      group.add(side);
    }
    for (let k = 0; k < n; k++) { const [px, pz] = [x + ((a - x) * k) / n, z + ((b - z) * k) / n]; if (!open || !k) masts.push([v(px, ground, pz), v(px, ground + HIGH, pz)]); }
  });
  const [[x1, z1], [x2, z2]] = [RANGE[1], RANGE[2]];
  const turn = Math.atan2(-(z2 - z1), x2 - x1);
  const wide = Math.hypot(x2 - x1, z2 - z1);
  const [hx, hz] = [(x1 + x2) / 2, (z1 + z2) / 2];
  const floors = [];
  for (let i = 0; i < 4; i++) floors.push([hx, ground + i * 3.6, hz, wide, 0.5, 12, turn, '#E9ECEA']);
  floors.push([hx, ground, hz, wide - 1, 10.8, 5, turn, '#5E7F74'], [hx, ground + 11.3, hz, wide * 0.4, 3, 8, turn, '#F0F2F0']);
  boxes(floors, lambert('#FFFFFF')).castShadow = true;
  group.add(tubes(masts, 0.28, lambert('#3F7F5B')));

  // The training ground has a small stand on its far side, and lamps at the corners.
  const place = (along, across) => { const [c, s] = [Math.cos(TRACK.turn), Math.sin(TRACK.turn)]; return [TRACK.x + along * c - across * s, TRACK.z + along * s + across * c]; };
  const stand = Array.from({ length: 6 }, (_, i) => { const [x, z] = place(0, 47 + i * 0.9); return [x, ground, z, 62, 0.6 + i * 0.5, 0.9, -TRACK.turn, i % 2 ? '#4C82BF' : '#D9DCDD']; });
  const [rx, rz] = place(0, 51);
  stand.push([rx, ground + 7, rz, 64, 0.35, 7, -TRACK.turn, '#F1F2F2']);
  boxes(stand, lambert('#FFFFFF')).castShadow = true;
  const poles = [[-56, -47], [56, -47], [-56, 47], [56, 47]].map(([a, b]) => { const [x, z] = place(a, b); return [v(x, ground, z), v(x, ground + 20, z)]; });
  group.add(tubes(poles, 0.22, lambert('#C9CDD0')));

  // The hill, under a close cover of trees.
  const [W, D, NX, NZ] = [800, 600, 80, 60];
  const land = new THREE.PlaneGeometry(W, D, NX, NZ).rotateX(-Math.PI / 2).translate(255, 0, -640);
  const p = land.attributes.position;
  for (let i = 0; i < p.count; i++) { const h = hillAt(p.getX(i), p.getZ(i)); p.setY(i, ground + (h > 0.4 ? h : -3)); }
  land.computeVertexNormals();
  group.add(new THREE.Mesh(land, lambert('#4E6E3A')));
  const trees = [];
  const want = rough ? 900 : 2400;
  for (let i = 0; trees.length < want && i < want * 4; i++) {
    const [x, z] = [255 + (((i * 0.7548777) % 1) - 0.5) * W, -640 + (((i * 0.5698403) % 1) - 0.5) * D];
    const h = hillAt(x, z);
    if (h > 1.5) trees.push([x, ground + h, z, 5.5 + chance(i) * 4.5]);
  }
  const crowns = new THREE.InstancedMesh(topOnly(new THREE.IcosahedronGeometry(1, 1)), lambert('#FFFFFF'), trees.length);
  trees.forEach(([x, y, z, r], i) => {
    crowns.setMatrixAt(i, m.compose(v(x, y + r * 0.45, z), q.setFromAxisAngle(up, i), v(r, r * 0.85, r)));
    crowns.setColorAt(i, tint.set(['#47683A', '#547842', '#3D5C34', '#5F8147'][i % 4]).multiplyScalar(0.85 + chance(i, 2) * 0.3));
  });
  crowns.frustumCulled = false;
  group.add(crowns);

  // The city beyond the map: low houses in rows, flats in groups, more flats to the north.
  const houses = [];
  const flats = [];
  const step = rough ? 34 : 23;
  for (let x = -1010, n = 0; x <= 1010; x += step) for (let z = -1010; z <= 1010; z += step, n++) {
    const r = Math.hypot(x, z);
    if (r > 1010 || Math.max(Math.abs(x), Math.abs(z)) < 462 || hillAt(x, z) > 0) continue;
    if (RIDGE.some(([a, b, far]) => Math.hypot(x - a, z - b) < far + 12)) continue;
    // Streets every few houses, parks here and there.
    if (Math.round(x / step) % 6 === 0 || Math.round(z / step) % 7 === 0) continue;
    const quarter = chance(Math.floor(x / 190) * 7 + Math.floor(z / 190) * 13 + 400, 3);
    if (quarter > 0.9) continue;
    const tall = quarter < (z < -200 ? 0.42 : 0.16);
    if (tall) {
      if (Math.round(x / step) % 3 || Math.round(z / step) % 2) continue;
      flats.push([x, ground - 1, z, 46, 34 + chance(n) * 26, 12, 0.35 * Math.round(quarter * 10), ['#E9E6DE', '#DFE1E2', '#E8DECF'][n % 3]]);
    } else {
      const s = step * (0.55 + chance(n) * 0.25);
      houses.push([x + chance(n, 2) * 3, ground - 1, z + chance(n, 5) * 3, s, 6 + chance(n, 4) * 9, s * 0.85, 0.05, ['#6E9A86', '#9AA19D', '#B3AFA5', '#A9765C', '#86A89B', '#C2BDB2', '#7D8C93'][Math.floor(chance(n, 6) * 7)]]);
    }
  }
  const wall = canvas(64, 128, (c) => {
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, 64, 128);
    c.fillStyle = '#8496A3';
    for (let i = 0; i < 4; i++) for (let k = 0; k < 14; k++) c.fillRect(i * 16 + 3, k * 9 + 3, 10, 4);
  });
  boxes(houses, lambert('#FFFFFF'));
  const night = canvas(64, 128, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 64, 128);
    c.fillStyle = '#E8C98A';
    for (let i = 0; i < 4; i++) for (let k = 0; k < 13; k++) if ((i * 7 + k * 5) % 3 === 0) c.fillRect(i * 16 + 3, k * 9 + 3, 10, 4);
  });
  const homes = lambert('#FFFFFF', { map: wall, emissive: '#FFFFFF', emissiveMap: night, emissiveIntensity: 0 });
  boxes(flats, homes);

  // Traffic on the wide roads.
  const cars = [];
  for (const [w, ...line] of roads) {
    if (w < 13) continue;
    for (let i = 1; i < line.length; i++) {
      const [[a, b], [x, z]] = [line[i - 1], line[i]];
      const long = Math.hypot(x - a, z - b);
      for (let d = 4; d < long; d += 17) {
        const n = cars.length + i * 31 + Math.round(d);
        const lane = (chance(n) > 0.5 ? 1 : -1) * (w / 2 - (chance(n, 2) > 0.5 ? 2 : 5));
        const [px, pz] = [a + ((x - a) * d - (z - b) * lane) / long, b + ((z - b) * d + (x - a) * lane) / long];
        if (chance(n, 3) < 0.55 || Math.max(Math.abs(px), Math.abs(pz)) > 440) continue;
        const bus = chance(n, 7) > 0.92;
        cars.push([px, ground + 0.25, pz, bus ? 11 : 4.4, bus ? 3 : 1.4, bus ? 2.5 : 1.8, Math.atan2(-(z - b), x - a), bus ? '#3E7F52' : ['#F2F3F4', '#2A2D31', '#8E959B', '#33485F', '#C9CDD0'][n % 5]]);
      }
    }
  }
  boxes(cars, lambert('#FFFFFF'));
  // Light glints on the reservoir.
  water.forEach((line) => {
    const pond = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4E7F93', roughness: 0.25, metalness: 0.2 }));
    pond.position.y = ground + 0.04;
    group.add(pond);
  });
  return [homes];
}
