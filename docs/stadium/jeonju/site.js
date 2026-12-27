// 전주월드컵경기장: everything the shared page has to know about this stadium.
import * as THREE from '../three.js';
import { open } from '../main.js';
import { buildStadium, POOL } from './model.js';
import { kindOf, nameOf, priceOf, rowNameOf, TINT, ZONES } from './seats.js';

// The colour of the home shirt; the banners have it too.
const KIT = '#00704A';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Seats with a flag, spread over both ends: [row, metres from the middle].
function bearers(seats) {
  const pick = (list, x) => list.reduce((a, b) => (Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b));
  const lower = (key) => seats.filter((s) => s[key] && s.section[0] === '1');
  const [home, away] = [lower('home'), lower('away')];
  return [
    ...[[1, -24], [1, -9], [1, 6], [1, 21], [5, -28], [5, -13], [5, 2], [5, 16], [5, 30], [10, -22], [10, -5], [10, 11], [10, 27], [15, -30], [15, -14], [15, 5], [15, 20], [20, -8], [20, 12]].map(([line, x]) => pick(home.filter((s) => s.line === line), x)),
    ...[[1, -8], [1, -19], [1, -30], [5, -13], [5, -26], [10, -8], [10, -20], [10, -33], [15, -14], [15, -28], [20, -21]].map(([line, x]) => pick(away.filter((s) => s.line === line), x)),
  ];
}

open({
  name: '전주월드컵경기장',
  team: '전북 현대 모터스',
  kits: [KIT, '#E9ECF0'],
  average: 14608,
  // The pitch is turned 3.89° to the west of north (OpenStreetMap).
  place: { lat: 35.8681, lon: 127.0645, turn: 3.89 },
  build: (small) => buildStadium({ people: small ? 20000 : 34000, rough: small, kit: KIT }),
  pool: POOL,
  zones: ZONES,
  tint: TINT,
  glow: { W: '#B07CFF', E: '#1DF07A', N: '#22E6A0', S: '#FFC400' },
  ends: ['N', 'S'],
  bearers,
  priceOf,
  about: (s) => (s.kind === 'BOX' ? '방 하나를 통째로 빌리는 자리예요.' : s.open ? `${kindOf(s)} 성인 ${priceOf(s).toLocaleString()}원` : s.kind === 'NONE' ? '좌석도에서 판매하지 않는 자리예요.' : '홈 팬과 원정 팬 사이에 비워 두는 구역이에요.'),
  // Rows behind a rail, as https://myseatcheck.com lists them: the front sections upstairs.
  veiled: (s) => /^2[BDFHKMPR]$/.test(s.section) && s.line < 3,
  rowName: rowNameOf,
  sectionName: nameOf,
  floods: [[-50, -40], [-50, 40], [50, -40], [50, 40]].map(([x, z]) => [x, 44, z]),
  shadow: { target: [0, 0, 0], box: { left: -190, right: 190, top: 190, bottom: -190, near: 20, far: 700 } },
  face: { W: Math.PI / 2, E: -Math.PI / 2, N: 0, S: Math.PI },
  dist: { N: 76, W: 78, E: 78, S: 76 },
  reach: { side: 70, north: 90, south: 90, up: 14 },
  // The town stays in sight through the open corners.
  haze: 1,
  sky: 1750,
  far: { target: v3(0, 10, 0), yaw: -2.2, pitch: 0.42, dist: 520 },
  home: { target: v3(0, 6, -6), pitch: 0.5, dist: 136 },
  upright: 1.1,
  // Upstairs the camera stays under the roof.
  tilt: (s) => (!s.level ? 0.55 : 0.16),
  ceiling: 30,
  // The arrival: over the open corner, low over the pitch, and back up.
  via: [v3(-130, 110, 170), v3(-60, 58, 82), v3(-12, 14, 40), v3(0, 9, 10), v3(-4, 34, 44)],
  aims: [v3(0, 10, 0), v3(0, 6, 0), v3(18, 8, -20), v3(6, 10, -70), v3(0, 5, -40)],
  boardShows: (eye, group) => {
    group.children[0].visible = eye.z < 88;
    group.children[1].visible = eye.z > -88;
    return true;
  },
  roofShows: () => false,
});
