// The outside of 인천축구전용경기장: walls and glass under the edge of the roof, and the city. The
// lower wall is a guess, as hardly any photo shows it.
import * as THREE from '../three.js';
import { print } from '../parts.js';
import { sheets } from './ring.js';
import { COUNT, skirt, underRoof } from './roof.js';
import { DECK } from './seats.js';
import { buildTown } from './town.js';

const chance = (i) => { const n = Math.sin(i * 12.9898) * 43758.5453; return n - Math.floor(n); };

export function buildOutside(group, { rough }) {
  // A curtain wall: panes of two metres between pale mullions, above a stone base.
  const front = (night) => {
    const map = print(512, 512, (c) => {
      c.fillStyle = night ? '#000000' : '#C9CFD2';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
        const [x, y] = [i * 128 + 5, k * 170.7 + 5];
        const g = c.createLinearGradient(x, y, x, y + 160);
        const lit = chance(i * 5 + k * 3 + 1) > 0.7;
        g.addColorStop(0, night ? (lit ? '#B8945C' : '#04060A') : ['#7D98A6', '#6F8B9A'][(i + k) % 2]);
        g.addColorStop(1, night ? (lit ? '#5E4828' : '#04060A') : ['#3E5563', '#465E6C'][(i + k) % 2]);
        c.fillStyle = g;
        c.fillRect(x, y, 118, 160);
        if (!night) { c.fillStyle = 'rgba(225,238,245,.16)'; c.beginPath(); c.moveTo(x + 40, y); c.lineTo(x + 86, y); c.lineTo(x + 30, y + 160); c.lineTo(x, y + 160); c.lineTo(x, y + 112); c.fill(); }
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  };
  const wall = new THREE.MeshLambertMaterial({ color: '#FFFFFF', side: THREE.DoubleSide, map: front(false), emissive: '#FFFFFF', emissiveMap: front(true), emissiveIntensity: 0 });
  // It follows the edge of the roof behind the long stands and closes the glass houses in the
  // north. Behind the corners of the south and the south itself the ground is open under the roof.
  const [glass, base] = [[], []];
  for (const side of [0, 1]) {
    const line = Array.from({ length: 33 }, (_, i) => skirt(side ? COUNT - 1 - i : 1 + i));
    const end = line.at(-1);
    const inward = end.clone().multiplyScalar(1 - 13 / Math.hypot(end.x, end.z));
    line.unshift(new THREE.Vector3(side ? -40.2 : 40.2, line[0].y, -93.5));
    line.push(inward.setY(Math.min(underRoof(inward.x, inward.z), 14)));
    let run = 0;
    line.slice(1).forEach((q, i) => {
      const p = line[i];
      const next = run + Math.hypot(q.x - p.x, q.z - p.z) / 8;
      glass.push([p, q, run, next]);
      base.push([p.clone().setY(DECK - 0.4), q.clone().setY(DECK - 0.4), q.clone().setY(DECK + 0.7), p.clone().setY(DECK + 0.7)]);
      run = next;
    });
  }
  const g = sheets(glass.map(([p, q]) => [p.clone().setY(DECK), q.clone().setY(DECK), q, p]));
  glass.forEach(([p, q, a, b], n) => [[a, 0], [b, 0], [b, (q.y - DECK) / 8], [a, (p.y - DECK) / 8]].forEach(([u, v], k) => g.attributes.uv.setXY(n * 4 + k, u, v)));
  const mesh = new THREE.Mesh(g, wall);
  mesh.receiveShadow = true;
  const walls = [mesh, new THREE.Mesh(sheets(base), new THREE.MeshLambertMaterial({ color: '#8E9092', side: THREE.DoubleSide }))];
  // The streets lie a kerb lower than the square round the stands, so the two never share a plane.
  const town = new THREE.Group();
  town.position.y = DECK - 0.3;
  group.add(town);
  const { lit, towers } = buildTown(town, { rough });
  // A tower that stands between the camera and the ground fades as it comes into the way.
  const clear = (eye) => {
    const far = Math.hypot(eye.x, eye.z);
    // From the seats and low over the pitch all of them are there.
    const out = Math.min(1, Math.max(0, (Math.max(far - 70, eye.y - 32)) / 25));
    towers.forEach(({ mesh, materials, x, z, r, h }) => {
      // How far out it stands on the line to the camera, and how far beside that line.
      const along = (eye.x * x + eye.z * z) / (far || 1);
      const beside = Math.abs(eye.x * z - eye.z * x) / (far || 1);
      const gap = beside - r - 100 * Math.min(1, Math.max(0.12, (far - along) / (far || 1)));
      // The line of sight to the near edge of the ground passes over what is low enough.
      const over = 6 + (eye.y - 6) * Math.max(0, (along - r - 95) / Math.max(1, far - 95)) - h;
      const near = Math.hypot(eye.x - x, eye.z - z) - r - 40;
      const behind = along - r - far;
      const free = Math.min(1, Math.max(0, Math.max(Math.min(Math.max(gap / 38, over / 20), near / 30), behind / 10, along < 0 ? 1 : 0)));
      const shown = 1 - out * (1 - free);
      mesh.visible = shown > 0.02;
      materials.forEach((m) => { m.userData.clear = shown; m.opacity = shown * (m.userData.shown ?? 1); m.transparent = m.opacity < 1; });
    });
  };
  return { group, walls, clear, lit: [wall, ...lit] };
}
