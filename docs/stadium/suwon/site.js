// 수원월드컵경기장: everything the shared page has to know about this stadium.
import * as THREE from '../three.js';
import { open } from '../main.js';
import { NAMES, buildStadium, POOL, priceOf, tableOf, TINT, ZONES } from './model.js';

// The colour of the home shirt; the banners have it too.
const KIT = '#1D55C4';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Seats with a flag: [row, x] in the lower stand of each end.
function bearers(seats) {
  const spots = [[1, -24], [1, -9], [1, 6], [1, 21], [4, -16], [4, 0], [4, 15], [4, 29], [8, -26], [8, -8], [8, 9], [8, 23], [12, -14], [12, 3], [12, 18]];
  return ['home', 'away'].flatMap((side) => spots.slice(0, side === 'home' ? 15 : 11).map(([line, x]) => seats
    .filter((s) => s[side] && s.line === line).reduce((a, b) => (Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b))));
}

open({
  name: '수원월드컵경기장',
  team: '수원삼성블루윙즈',
  kits: [KIT, '#E9ECF0'],
  // Home attendance of 수원 삼성 in K League 2, 2026: 267,492 over 16 matches, from the news.
  average: 16718,
  // The pitch is turned 6.67° to the west of north (OpenStreetMap).
  place: { lat: 37.2865, lon: 127.0369, turn: 6.67 },
  build: (small) => buildStadium({ people: 18000, rough: small, kit: KIT }),
  pool: POOL,
  zones: ZONES,
  tint: TINT,
  glow: { W: '#FF5414', E: '#1DF07A', N: '#2F7DFF', S: '#FFCB00' },
  ends: ['N', 'S'],
  bearers,
  priceOf,
  about: (s) => {
    if (s.sky) return '구매 문의 031-247-2002';
    if (s.party) return s.open ? tableOf(s) : '판매하지 않는 구역이에요.';
    const price = priceOf(s);
    return price ? `${ZONES[s.zone]} 성인 ${price.toLocaleString()}원` : ZONES[s.zone];
  },
  veiled: (s) => s.veiled,
  sectionName: (s) => (s.sky ? '스카이박스' : NAMES[s.zone + s.section] ?? `${s.zone}${s.section} 구역`),
  nameOf: () => '',
  floods: [[-52, -40], [-52, 40], [52, -40], [52, 40]].map(([x, z]) => [x, 58, z]),
  shadow: { target: [0, 0, 0], box: { left: -215, right: 215, top: 190, bottom: -190, near: 20, far: 700 } },
  face: { W: Math.PI / 2, E: -Math.PI / 2, N: 0, S: Math.PI },
  dist: { N: 74, W: 78, E: 78, S: 74 },
  reach: { side: 62, north: 84, south: 84 },
  far: { target: v3(-8, 8, 0), yaw: -0.5, pitch: 0.5, dist: 560 },
  home: { target: v3(0, 4, -4), pitch: 0.5, dist: 122 },
  // The arrival: over the south stand between the wings, low over the pitch, and back up.
  via: [v3(-34, 100, 210), v3(14, 60, 122), v3(5, 16, 44), v3(0, 9, 12), v3(-4, 22, 48)],
  aims: [v3(0, 4, 0), v3(0, 4, 0), v3(-10, 6, -30), v3(-12, 9, -60), v3(0, 5, -40)],
  // Low before the skyboxes, to look into them.
  tilt: (s) => (s.sky ? 0.16 : 0.62),
  boardShows: () => true,
  // From the side, the near wing is cut away so that the lamps across the pitch still show.
  roofShows: (eye) => Math.abs(Math.cos(Math.atan2(eye.x, eye.z))) > 0.8,
});
