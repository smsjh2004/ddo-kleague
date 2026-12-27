// 서울월드컵경기장: everything the shared page has to know about this stadium.
import * as THREE from '../three.js';
import { open } from '../main.js';
import { buildStadium, POOL } from './model.js';
import { kindOf, priceOf, TINT, ZONES } from './seats.js';

// The colour of the home shirt; the banners have it too.
const KIT = '#C8102E';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Seats with a flag, spread over both ends: [row, metres from the middle].
function bearers(seats) {
  const pick = (list, x) => list.reduce((a, b) => (Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b));
  const [home, away] = [seats.filter((s) => s.home), seats.filter((s) => s.away)];
  return [
    ...[[9, -30], [9, -12], [9, 6], [9, 25], [12, -38], [12, -20], [12, -3], [12, 15], [12, 34], [18, -28], [18, -9], [18, 10], [18, 28], [25, -34], [25, -16], [25, 3], [25, 21], [31, -8], [31, 12]].map(([line, x]) => pick(home.filter((s) => s.line === line), x)),
    ...[[9, -8], [9, -22], [9, -36], [12, -14], [12, -29], [18, -8], [18, -22], [18, -37], [25, -14], [25, -30], [31, -22]].map(([line, x]) => pick(away.filter((s) => s.line === line), x)),
  ];
}

open({
  name: '서울월드컵경기장',
  team: 'FC 서울',
  kits: [KIT, '#3E7FD6'],
  // Paid home attendance of FC Seoul in 2026: 405,680 over 19 matches (kleague.com).
  average: 21352,
  // The north end of the pitch points 14.85° east of north (OpenStreetMap).
  place: { lat: 37.568, lon: 126.897, turn: -14.85 },
  build: (small) => buildStadium({ people: small ? 24000 : 40000, rough: small, kit: KIT }),
  pool: POOL,
  zones: ZONES,
  tint: TINT,
  glow: { W: '#FF5414', E: '#1DF07A', N: '#FF2A45', S: '#1FA8FF' },
  ends: ['N', 'S'],
  bearers,
  priceOf,
  about: (s) => (s.kind === 'BOX' ? '방 하나를 통째로 빌리는 자리예요.' : s.open ? `${kindOf(s)} 성인 ${priceOf(s).toLocaleString()}원` : '평소에는 열지 않는 구역이에요.'),
  // The row behind the dark rail upstairs (https://myseatcheck.com).
  veiled: (s) => s.line === 41,
  // The boxes have a single row.
  rowName: (s) => (s.kind === 'BOX' ? '' : ` ${s.line}열 ${s.no}번`),
  sectionName: (s) => (s.kind === 'BOX' ? `${s.zone}석 스카이박스` : `${s.zone}석 ${{ Y: 'J', Z: 'M' }[s.section] ?? s.section}구역`),
  floods: [[-50, -45], [-50, 45], [50, -45], [50, 45]].map(([x, z]) => [x, 62, z]),
  shadow: { target: [0, 0, 0], box: { left: -190, right: 190, top: 190, bottom: -190, near: 20, far: 700 } },
  face: { W: Math.PI / 2, E: -Math.PI / 2, N: 0, S: Math.PI },
  dist: { N: 78, W: 78, E: 78, S: 78 },
  reach: { side: 74, north: 96, south: 96, up: 17 },
  // The neighbourhood stays in sight around the bowl.
  haze: 1,
  far: { target: v3(0, 14, 0), yaw: -0.62, pitch: 0.42, dist: 560 },
  home: { target: v3(0, 8, -8), pitch: 0.5, dist: 150 },
  upright: 1.12,
  // Upstairs the camera stays under the roof.
  tilt: (s) => (!s.level ? 0.55 : 'NS'.includes(s.zone) && 'NH'.includes(s.section) ? 0.07 : 0.16),
  ceiling: 40,
  // The arrival: in through the opening of the roof, low over the pitch, and back up.
  via: [v3(-60, 150, 150), v3(-6, 78, 52), v3(4, 16, 34), v3(0, 9, 8), v3(-4, 40, 44)],
  aims: [v3(0, 10, 0), v3(0, 4, 0), v3(-12, 8, -40), v3(-14, 9, -80), v3(0, 5, -40)],
  // The board at the near end would hide the pitch.
  boardShows: (eye, group) => {
    group.children[0].visible = eye.z < 95;
    group.children[1].visible = eye.z > -95;
    return true;
  },
  roofShows: () => false,
});
