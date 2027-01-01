// 문수축구경기장: everything the shared page has to know about this stadium.
import * as THREE from '../three.js';
import { open } from '../main.js';
import { buildStadium, POOL } from './model.js';
import { KINDS, nameOf, TINT, ZONES } from './seats.js';

// The colour of the home shirt; the banners have it too.
const KIT = '#1B4FB8';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Seats with a flag, spread over both ends: [row, metres from the middle].
function bearers(seats) {
  const pick = (list, x) => list.reduce((a, b) => (Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b));
  const [home, away] = ['home', 'away'].map((key) => seats.filter((s) => s[key]));
  return [
    ...[[2, -22], [2, -8], [2, 7], [2, 21], [6, -27], [6, -14], [6, 2], [6, 15], [6, 29], [11, -21], [11, -6], [11, 9], [11, 24], [16, -28], [16, -13], [16, 4], [16, 18], [20, -8], [20, 11]].map(([line, x]) => pick(home.filter((s) => s.line === line), x)),
    ...[[2, -8], [2, -19], [2, -30], [6, -4], [6, -14], [6, -26], [11, -8], [11, -20], [11, -32], [16, -14], [16, -27], [20, -21]].map(([line, x]) => pick(away.filter((s) => s.line === line), x)),
  ];
}

open({
  name: '문수축구경기장',
  team: '울산 HD FC',
  kits: [KIT, '#E9ECF0'],
  average: 11675,
  // The pitch lies due north (OpenStreetMap).
  place: { lat: 35.5352, lon: 129.2595, turn: 0 },
  build: (small) => buildStadium({ people: small ? 20000 : 34000, rough: small, kit: KIT }),
  pool: POOL,
  zones: ZONES,
  tint: TINT,
  glow: { W: '#FFC21A', E: '#2FA8FF', N: '#22E6A0', S: '#FF4A55' },
  ends: ['S', 'N'],
  bearers,
  // The club's page with its prices is closed for now, so none are shown.
  priceOf: () => null,
  about: (s) => KINDS[s.kind],
  // The first rows upstairs look through the rail before them, some at the back see a screen.
  veiled: (s) => s.hid || (s.level > 0 && s.line < 3),
  sectionName: nameOf,
  floods: [[-48, -40], [-48, 40], [48, -40], [48, 40]].map(([x, z]) => [x, 35, z]),
  shadow: { target: [0, 0, 0], box: { left: -190, right: 190, top: 190, bottom: -190, near: 20, far: 700 } },
  face: { W: Math.PI / 2, E: -Math.PI / 2, N: 0, S: Math.PI },
  dist: { N: 82, W: 84, E: 84, S: 82 },
  reach: { side: 72, north: 92, south: 92, up: 14 },
  haze: 1,
  sky: 1750,
  far: { target: v3(0, 14, 0), yaw: -2.6, pitch: 0.42, dist: 440 },
  home: { target: v3(0, 6, -4), pitch: 0.56, dist: 142 },
  upright: 1.1,
  // Upstairs the camera stays under the roof.
  tilt: (s) => [0.55, 0.3, 0.14][s.level],
  ceiling: 30,
  // The arrival: round the ground, nearer all the time, until the roof opens.
  circle: 2.5,
  top: 320,
  boardShows: (eye, group) => {
    group.children[0].visible = eye.z < 92;
    group.children[1].visible = eye.z > -92;
    return true;
  },
  roofShows: () => false,
});
