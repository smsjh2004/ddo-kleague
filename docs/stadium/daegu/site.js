// 대구iM뱅크PARK: everything the shared page has to know about this stadium.
import * as THREE from '../three.js';
import { open } from '../main.js';
import { buildStadium, POOL } from './model.js';
import { aboutOf, nameOf, priceOf, rowNameOf, TINT, ZONES } from './seats.js';

// The colour of the home shirt; the banners have it too.
const KIT = '#4AA5DC';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Seats with a flag, spread over both ends: [row, metres from the middle].
function bearers(seats) {
  const pick = (list, x) => list.reduce((a, b) => (Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b));
  const [home, away] = [seats.filter((s) => s.home), seats.filter((s) => s.away)];
  const row = (list, line, level) => list.filter((s) => s.line === line && s.level === level);
  return [
    ...[[1, 0, -20], [1, 0, -6], [1, 0, 6], [1, 0, 20], [4, 0, -26], [4, 0, -13], [4, 0, -3], [4, 0, 4], [4, 0, 14], [4, 0, 28], [8, 0, -18], [8, 0, -7], [8, 0, 1], [8, 0, 8], [8, 0, 21], [5, 1, -5], [5, 1, 5], [11, 1, -16], [11, 1, 0], [11, 1, 16]].map(([line, level, x]) => pick(row(home, line, level), x)),
    ...[[1, 0, -26], [1, 0, -33], [5, 0, -29], [5, 0, -35], [9, 0, -26], [9, 0, -32], [4, 1, -28], [4, 1, -34], [10, 1, -26], [10, 1, -31]].map(([line, level, x]) => pick(row(away, line, level), x)),
  ];
}

open({
  name: '대구iM뱅크PARK',
  team: '대구 FC',
  kits: [KIT, '#E9ECF0'],
  average: 9834,
  // The pitch is turned 14.39° to the east of north (OpenStreetMap).
  place: { lat: 35.8813, lon: 128.588, turn: -14.39 },
  build: (small) => buildStadium({ people: 12200, rough: small, kit: KIT }),
  // The players come out in the dark, under moving lights.
  show: true,
  pool: POOL,
  zones: ZONES,
  tint: TINT,
  glow: { W: '#A47BFF', E: '#25C8FF', S: '#FFC400', N: '#FF5C93' },
  ends: ['S', 'N'],
  bearers,
  priceOf,
  about: aboutOf,
  // Rows behind a rail, as https://myseatcheck.com lists them; the standing area is not one.
  veiled: (s) => s.line === 1 && !s.bare && (!s.level || s.zone === 'E'),
  rowName: rowNameOf,
  sectionName: nameOf,
  floods: [[-42, -34], [-42, 34], [42, -34], [42, 34]].map(([x, z]) => [x, 34, z]),
  shadow: { target: [0, 0, 0], box: { left: -130, right: 130, top: 130, bottom: -130, near: 60, far: 620 } },
  face: { W: Math.PI / 2, E: -Math.PI / 2, N: 0, S: Math.PI },
  dist: { N: 56, W: 58, E: 58, S: 56 },
  reach: { side: 50, north: 70, south: 70, up: 8 },
  haze: 1,
  sky: 1750,
  far: { target: v3(0, 9, 0), yaw: 0.86, pitch: 0.42, dist: 390 },
  home: { target: v3(0, 4, -4), pitch: 0.56, dist: 104 },
  upright: 0.78,
  tilt: (s) => (s.level ? 0.2 : 0.5),
  ceiling: 19,
  // SHOPS: the ground floor, seen from the car park in the east; the walk goes along z.
  // street: { pos: v3(81.5, 2.6, -9), yaw: -Math.PI / 2, pitch: 0.15, walk: [-50, 60], via: [v3(120, 62, 62), v3(112, 20, 14)], name: '1층 상가', about: 'MD샵 · 식당 · 카페' },
  // The arrival: over the roof, low over the pitch, and back up.
  via: [v3(96, 80, 104), v3(38, 44, 52), v3(8, 13, 30), v3(0, 8, 8), v3(-3, 26, 34)],
  aims: [v3(0, 8, 0), v3(0, 5, 0), v3(-14, 7, -16), v3(-5, 8, -50), v3(0, 4, -30)],
  boardShows: (eye, group) => {
    group.children[0].visible = eye.x + eye.z < 70;
    group.children[1].visible = eye.x + eye.z > -70;
    return true;
  },
  roofShows: () => false,
});
