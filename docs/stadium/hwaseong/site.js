// 화성종합경기타운: everything the shared page has to know about this stadium.
import * as THREE from '../three.js';
import { open } from '../main.js';
import { buildStadium, POOL, priceOf, TINT, ZONES } from './model.js';

// The colour of the home shirt; the banners have it too.
const KIT = '#F26522';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Seats with a flag, evenly over both ends: [row, x] behind the goal, [upper part, row, x] at the away end.
function bearers(seats) {
  const terrace = seats.filter((s) => s.zone === 'R');
  const visitors = seats.filter((s) => s.away);
  const pick = (list, x) => list.reduce((a, b) => (Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b));
  return [
    ...[[1, -17], [1, -6], [1, 7], [1, 18], [3, -12], [3, 1.5], [3, 13], [5, -18], [5, -5], [5, 7.5], [7, -11], [7, 2], [7, 16]].map(([line, x]) => pick(terrace.filter((s) => s.line === line), x)),
    ...[[0, 1, -20], [0, 1, -7], [0, 1, 8], [0, 1, 21], [0, 4, -14], [0, 4, 1], [0, 4, 15], [0, 7, -22], [0, 7, -6], [0, 7, 9], [0, 7, 24], [1, 3, -12], [1, 3, 11], [1, 6, 1]].map(([back, line, x]) => pick(visitors.filter((s) => s.back === Boolean(back) && s.line === line), x)),
  ];
}

open({
  name: '화성종합경기타운',
  team: '화성 FC',
  kits: [KIT, '#6BABDF'],
  // Paid home attendance of Hwaseong FC in K League 2, 2026: 56,587 over 16 matches (kleague.com).
  average: 3537,
  // The pitch runs due north-south (OpenStreetMap), so x is east.
  place: { lat: 37.137, lon: 126.924 },
  build: (small) => buildStadium({ people: small ? 6000 : 13000, rough: small, kit: KIT }),
  pool: POOL,
  zones: ZONES,
  tint: TINT,
  glow: { W: '#FF5414', E: '#1DF07A', R: '#FFCB00', S: '#1FA8FF' },
  ends: ['R', 'S'],
  bearers,
  priceOf,
  about: (s) => (s.open ? `${ZONES[s.zone]} 성인 ${priceOf(s).toLocaleString()}원` : '열지 않는 구역이에요.'),
  // The front row sits behind the rail; no list exists, this is what a regular says of it.
  veiled: (s) => s.line === 1 && !s.level && !s.back,
  nameOf: (s) => (s.level ? '4층' : '북쪽 관중석'),
  // Floodlights hang along both main roofs and shine across the pitch.
  floods: [[-60, -45], [-60, 45], [60, -45], [60, 45]].map(([x, z]) => [x, 62, z]),
  shadow: { target: [-45, 0, -10], box: { left: -215, right: 215, top: 190, bottom: -190, near: 20, far: 700 } },
  // Each stand is seen best from the opposite side, some metres from its seats. The stands
  // lie 61 m from the middle of the pitch, the south one 97 m.
  face: { W: Math.PI / 2, E: -Math.PI / 2, R: 0, S: Math.PI },
  dist: { R: 36, W: 54, E: 54, S: 54 },
  reach: { side: 61, north: 61, south: 97 },
  far: { target: v3(-50, 0, -14), yaw: -0.5, pitch: 0.5, dist: 530 },
  home: { target: v3(0, 4, -8), pitch: 0.5, dist: 122 },
  haze: 1,
  sky: 2500,
  // The arrival: down through the open south end, low over the pitch, and back up.
  via: [v3(-40, 88, 200), v3(18, 48, 118), v3(5, 13, 42), v3(0, 9, 12), v3(-4, 22, 48)],
  aims: [v3(0, 4, 0), v3(0, 4, 0), v3(-12, 6, -30), v3(-14, 7, -60), v3(0, 5, -40)],
  // From behind, the scoreboard would hide the pitch; from the side, the near half of the
  // roof, which is cut away so that the lamps across the pitch still show.
  boardShows: (eye) => eye.z < 105,
  roofShows: (eye) => Math.cos(Math.atan2(eye.x, eye.z)) > 0.72,
});
