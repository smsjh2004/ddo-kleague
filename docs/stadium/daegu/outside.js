// The outside of 대구iM뱅크PARK after photos of 2026: white bands behind silver boards that cross
// on their way up to the roof, with banners between the poles in the east. The back of the west
// is a guess. The shops on the ground floor (shops.js) are switched off for now. To bring them
// back, take the comment marks off the lines marked SHOPS here, in site.js and in index.html.
import * as THREE from '../three.js';
import { tubes } from '../shape.js';
import { ticket } from '../field.js';
import { print } from '../parts.js';
import { loop, sheets, STEPS } from './ring.js';
import { boards, rimY } from './roof.js';
// SHOPS import { buildShops } from './shops.js';
import { buildTown } from './town.js';

const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i, k = 1) => { const n = Math.sin(i * 12.9898 * k + k * 4.1) * 43758.5453; return n - Math.floor(n); };
// From the end of the north stand round the east to the end of the south stand.
export const [FROM, TO] = [53, STEPS + 25];
const OUT = 25.4;
// Metres along the outer wall, clockwise from the middle of the east.
const run = [0];
for (let i = 1; i <= STEPS * 4; i++) run.push(run[i - 1] + loop(i / 4, 26).distanceTo(loop((i - 1) / 4, 26)));
const ROUND = run.at(-1);
const at = (d) => { const w = ((d % ROUND) + ROUND) % ROUND; let i = 1; while (run[i] < w) i += 1; return (i - 1 + (w - run[i - 1]) / (run[i] - run[i - 1])) / 4; };
const BAYS = Math.round(ROUND / 8.83);
const BAY = ROUND / BAYS;
const there = (d, off, y = 0) => loop(at(d), off, y);

export function buildOutside(group, { rough, kit }) {
  const add = (list, material, cast = true) => { const mesh = new THREE.Mesh(sheets(list), material); mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  const pale = lambert('#EFEFEB', { ...both, emissive: '#3A3A38' });
  const grey = lambert('#7D8286', both);
  const [edges, floors, inner] = [[], [], []];
  for (let u = FROM; u < TO; u++) {
    const strip = (list, [o0, y0], [o1, y1]) => list.push([loop(u, o0, y0), loop(u + 1, o0, y0), loop(u + 1, o1, y1), loop(u, o1, y1)]);
    for (const [y0, y1] of [[4.2, 6.3], [12.5, 14.5]]) { strip(edges, [OUT, y0], [OUT, y1]); strip(edges, [OUT, y1], [OUT - 0.25, y1]); strip(floors, [OUT, y0], [y0 > 12 ? 22 : 15.5, y0]); strip(floors, [OUT - 0.25, y1 - 1.1], [OUT - 0.25, y1]); }
    strip(floors, [OUT - 0.3, 5.2], [15.5, 5.2]);
    strip(inner, [15.5, 0], [15.5, 8.5]);
  }
  add(edges, pale);
  // The rooms under the stands are lit in the evening.
  const lit = lambert('#A6A9AA', { ...both, emissive: '#FFE9CC', emissiveIntensity: 0 });
  add(floors, lit, false);
  add(inner, grey, false);

  // Two boards cross in every bay, now and then with a third beside them.
  const [list, poles] = [[], []];
  for (let i = 0; i < BAYS; i++) {
    const foot = 0;
    // SHOPS const foot = at((i + 0.5) * BAY) > TO - STEPS && at((i + 0.5) * BAY) < FROM ? 0 : 4.3;
    const board = (from, to, off) => {
      const [d, e] = [(i + from) * BAY, (i + to) * BAY];
      const [u, w] = [at(d), at(e)];
      list.push([loop(u, off, foot), loop(w, off, rimY(w) - 2.9), loop(u, 28).sub(loop(u, 24))]);
    };
    const j = (k) => (chance(i, k) - 0.5) * 0.14;
    board(0.22 + j(2), 0.9 + j(3), 25.8);
    board(0.78 + j(4), 0.1 + j(5), 26.25);
    if (chance(i, 6) > 0.62) board(0.52 + j(7), 0.08 + j(8) - 0.03, 25.8);
    else if (chance(i, 6) < 0.25) board(0.0 + j(7), 0.74 + j(8), 25.8);
    poles.push([there(i * BAY, 26.75, foot), there(i * BAY, 26.75, rimY(at(i * BAY)) - 3)]);
  }
  const silver = lambert('#D6D5D1', { emissive: '#34342F' });
  const steel = lambert('#A9B0B8');
  group.add(boards(list, 1.05, 0.5, silver), tubes(poles, 0.2, steel));

  // Banners between the poles of the east side.
  const cloths = [['또직관', 'DAEGU'], ['DAEGU', '대팍'], ['대팍', '또직관']].map(([a, b], n) => new THREE.MeshLambertMaterial({ ...both, map: print(1024, 420, (c) => {
    c.save();
    c.fillStyle = kit;
    c.fillRect(0, 0, 1024, 420);
    c.fillStyle = 'rgba(255,255,255,.16)';
    c.beginPath(); c.moveTo(0, 420); c.lineTo(300 + n * 90, 0); c.lineTo(620 + n * 90, 0); c.lineTo(320, 420); c.fill();
    // Two shirts drawn with a pen, and no one in them.
    for (const [x, no] of [[372, 12 + n * 7], [652, 7 + n * 4]]) {
      c.save();
      c.translate(x, 236);
      c.beginPath();
      [[-44, -120], [-112, -88], [-138, 10], [-92, 26], [-78, -22], [-82, 190], [82, 190], [78, -22], [92, 26], [138, 10], [112, -88], [44, -120]].forEach(([p, q]) => c.lineTo(p, q));
      c.quadraticCurveTo(0, -84, -44, -120);
      c.closePath();
      c.fillStyle = '#7CC6EA';
      c.fill();
      c.strokeStyle = '#17324F';
      c.lineWidth = 5;
      c.lineJoin = 'round';
      c.stroke();
      c.fillStyle = '#17324F';
      c.font = '700 104px "IBM Plex Sans KR", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(no, 0, 52);
      c.restore();
    }
    c.fillStyle = '#17324F';
    c.font = 'italic 700 64px "IBM Plex Sans KR", sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillText(a, 26, 74, 220);
    c.textAlign = 'right';
    c.fillText(b, 1000, 74, 220);
    ticket(c, 940, 350, 54, '#FFFFFF', kit);
    c.restore();
  }) }));
  cloths.forEach((material, n) => {
    Object.assign(material, { emissive: new THREE.Color('#5A5A5A'), emissiveMap: material.map });
    const hung = [];
    for (let i = -6; i < 6; i++) if ((i + 12) % 3 === n) hung.push([there((i + 0.97) * BAY, 26.95, 8.5), there((i + 0.03) * BAY, 26.95, 8.5), there((i + 0.03) * BAY, 26.95, 12.1), there((i + 0.97) * BAY, 26.95, 12.1)]);
    const mesh = add(hung, material);
    hung.forEach((_, i) => [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], k) => mesh.geometry.attributes.uv.setXY(i * 4 + k, u, v)));
  });

  const shops = { own: [], night() {} };
  // SHOPS const shops = buildShops(group, { there, bay: BAY, bays: BAYS, open: (d) => at(d) < TO - STEPS || at(d) > FROM, kit });

  // The name on the band of the roof, at the corner toward the city.
  const [WIDE, TALL] = [15, 1.5];
  const board = new THREE.MeshBasicMaterial({ transparent: true, map: print(1500, 150, (c) => {
    c.clearRect(0, 0, 1500, 150);
    c.fillStyle = '#0F4DA6';
    c.font = '700 136px "IBM Plex Sans KR", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('대구iM뱅크 PARK', 750, 82, 1460);
  }), ...both });
  const face = [];
  const [N, MID] = [12, run[43]];
  for (let i = 0; i < N; i++) {
    const [a, b] = [i, i + 1].map((k) => at(MID + (k / N - 0.5) * WIDE));
    const y = rimY(10.72) - 0.75;
    face.push([loop(b, 27.1, y - TALL), loop(a, 27.1, y - TALL), loop(a, 27.25, y), loop(b, 27.25, y)]);
  }
  const g = sheets(face);
  for (let i = 0; i < N; i++) [[i + 1, 0], [i, 0], [i, 1], [i + 1, 1]].forEach(([u, v], k) => g.attributes.uv.setXY(i * 4 + k, 1 - u / N, v));
  group.add(new THREE.Mesh(g, board));

  // The city fades in and out by itself; what stands at the ground stays.
  const city = new THREE.Group();
  group.add(city);
  const town = buildTown(city, { rough });
  return { group: city, lit: town, night: (dark) => { lit.emissiveIntensity = 0.42 * dark; pale.emissiveIntensity = silver.emissiveIntensity = 1 - 0.55 * dark; shops.night(dark); }, own: [lit, pale, silver, ...cloths, ...shops.own] };
}
