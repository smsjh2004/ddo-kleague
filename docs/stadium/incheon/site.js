// 인천축구전용경기장: everything the shared page has to know about this stadium.
import * as THREE from '../three.js';
import { open } from '../main.js';
import { buildStadium, POOL } from './model.js';
import { aboutOf, nameOf, priceOf, rowNameOf, TINT, ZONES } from './seats.js';

// The blue of the home shirt; the banners have it too, striped with black.
const KIT = '#0F5FC4';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Seats with a flag, spread over both ends: [row, metres from the middle].
function bearers(seats) {
  const pick = (list, x) => list.reduce((a, b) => (Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b));
  const [home, away] = [seats.filter((s) => s.home), seats.filter((s) => s.away && s.open)];
  const row = (list, line, level) => list.filter((s) => s.line === line && s.level === level);
  return [
    ...[[2, 0, -17], [2, 0, -5], [2, 0, 5], [2, 0, 17], [5, 0, -25], [5, 0, -11], [5, 0, 0], [5, 0, 11], [5, 0, 25], [9, 0, -16], [9, 0, -4], [9, 0, 4], [9, 0, 16], [14, 0, -10], [14, 0, 10], [10, 1, -13], [10, 1, 0], [10, 1, 13]].map(([line, level, x]) => pick(row(home, line, level), x)),
    ...[[2, -5], [2, -18], [6, -9], [6, 5], [6, -22], [11, -3], [11, -15]].map(([line, x]) => pick(row(away, line, 0), x)),
  ];
}

open({
  name: '인천축구전용경기장',
  team: '인천 유나이티드 FC',
  kits: [KIT, '#E9ECF0'],
  average: 10048,
  // The pitch is turned 13.1° to the west of north (OpenStreetMap).
  place: { lat: 37.466, lon: 126.643, turn: 13.1 },
  build: (small) => buildStadium({ people: 18500, rough: small, kit: KIT }),
  // The sun goes down over the harbour behind the main stand, and the page opens at that hour.
  dusk: true,
  pool: POOL,
  zones: ZONES,
  tint: TINT,
  glow: { W: '#FF7A5C', E: '#25C8FF', S: '#FFC400', N: '#FF5C93' },
  ends: ['S', 'N'],
  bearers,
  priceOf,
  about: aboutOf,
  // The club itself sells the last rows under the rooms in the west as seats with a poor view.
  veiled: (s) => s.kind === 'HALF',
  rowName: rowNameOf,
  sectionName: nameOf,
  floods: [[-46, -30], [-46, 40], [46, -30], [46, 40]].map(([x, z]) => [x, 34, z]),
  shadow: { target: [0, 0, 0], box: { left: -140, right: 140, top: 140, bottom: -140, near: 40, far: 640 } },
  face: { W: Math.PI / 2, E: -Math.PI / 2, N: 0, S: Math.PI },
  dist: { N: 58, W: 60, E: 60, S: 60 },
  reach: { side: 50, north: 70, south: 74, up: 8 },
  haze: 1,
  sky: 1750,
  far: { target: v3(0, 14, 0), yaw: -1.5, pitch: 0.4, dist: 350 },
  home: { target: v3(0, 5, -4), pitch: 0.17, dist: 112, yaw: 1.12 },
  upright: 0.27,
  tilt: (s) => (s.level ? 0.22 : 0.5),
  ceiling: 22,
  // The arrival: round the ground from the west past the open north or south, and in from the east.
  circle: 2.6,
  top: 300,
  boardShows: (eye, group) => {
    group.children[0].visible = eye.x - eye.z > -70;
    group.children[1].visible = eye.x - eye.z < 70;
    return true;
  },
  roofShows: () => false,
});
