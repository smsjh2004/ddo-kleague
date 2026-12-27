// The outside of 대구iM뱅크PARK: white floors behind leaning wooden boards, open at the bottom,
// and the back of the main building in the west. Read off an aerial photo by eye; the back of
// the building is a guess.
import * as THREE from '../three.js';
import { print } from '../parts.js';
import { loop, sheets, STEPS } from './ring.js';
import { boards, rimY } from './roof.js';
import { buildTown } from './town.js';

const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i, k = 1) => { const n = Math.sin(i * 12.9898 * k + k * 4.1) * 43758.5453; return n - Math.floor(n); };
// From the end of the north stand round the east to the end of the south stand.
export const [FROM, TO] = [53, STEPS + 25];
const OUT = 25.4;

export function buildOutside(group, { rough }) {
  const add = (list, material, cast = true) => { const mesh = new THREE.Mesh(sheets(list), material); mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  const pale = lambert('#E2E3E1', both);
  const grey = lambert('#8E9397', both);
  const [edges, floors, inner] = [[], [], []];
  for (let u = FROM; u < TO; u++) {
    const q = (off, y) => [loop(u, off, y), loop(u + 1, off, y)];
    const strip = (list, [o0, y0], [o1, y1]) => { const [a, b] = q(o0, y0); const [d, c] = q(o1, y1); list.push([a, b, c, d]); };
    for (const [y0, y1] of [[3.9, 5.5], [8.5, 10.1], [12.9, 14.5]]) { strip(edges, [OUT, y0], [OUT, y1]); strip(edges, [OUT, y1], [OUT - 0.25, y1]); strip(floors, [OUT, y0], [y0 > 12 ? 22 : 15.5, y0]); strip(floors, [OUT - 0.25, y1 - 1.1], [OUT - 0.25, y1]); }
    strip(inner, [15.5, 0], [15.5, 8.5]);
  }
  add(edges, pale);
  // The rooms under the stands are lit in the evening.
  const lit = lambert('#A6A9AA', { ...both, emissive: '#FFE9CC', emissiveIntensity: 0 });
  add(floors, lit, false);
  add(inner, grey, false);

  // Boards lean this way and that, two and two, from the ground up to the roof. They stand
  // evenly along the ring, so their places are found by its length.
  const run = [0];
  for (let i = 1; i <= STEPS * 4; i++) run.push(run[i - 1] + loop(i / 4, 26).distanceTo(loop((i - 1) / 4, 26)));
  const at = (d) => { const w = ((d % run.at(-1)) + run.at(-1)) % run.at(-1); let i = 1; while (run[i] < w) i += 1; return (i - 1 + (w - run[i - 1]) / (run[i] - run[i - 1])) / 4; };
  const list = [];
  const n = Math.round(run.at(-1) / 3.5);
  for (let i = 0; i < n; i++) {
    const foot = (i * run.at(-1)) / n;
    const lean = (i % 2 ? -1 : 1) * (2.4 + chance(i) * 3) * (chance(i, 3) > 0.88 ? -1 : 1);
    const [u, w] = [at(foot), at(foot + lean)];
    const [a, b] = [loop(u, 26.35 + (i % 2) * 0.35, 0), loop(w, 26.35 + (i % 2) * 0.35, rimY(w) - 2.4)];
    list.push([a, b, loop(u, 28).sub(loop(u, 26))]);
  }
  const wood = lambert('#A8927A');
  group.add(boards(list, 1.1, 0.4, wood));

  // The name on the band of the roof, at the corner toward the city.
  const board = lambert('#FFFFFF', { map: print(2048, 160, (c) => {
    c.fillStyle = '#949BA5';
    c.fillRect(0, 0, 2048, 160);
    c.fillStyle = '#173A7A';
    c.font = '700 132px "IBM Plex Sans KR", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('대구iM뱅크PARK', 1024, 88);
  }), ...both });
  const face = [];
  const N = 12;
  for (let i = 0; i < N; i++) { const [a, b] = [8.6 + (i / N) * 4.8, 8.6 + ((i + 1) / N) * 4.8]; const h = rimY(11) - 0.1; const q = (u, y, off) => loop(u, off, y); face.push([q(b, h - 2.1, 26.75), q(a, h - 2.1, 26.75), q(a, h, 27.35), q(b, h, 27.35)]); }
  const g = sheets(face);
  for (let i = 0; i < N; i++) [[i + 1, 0], [i, 0], [i, 1], [i + 1, 1]].forEach(([u, v], k) => g.attributes.uv.setXY(i * 4 + k, 1 - u / N, v));
  group.add(new THREE.Mesh(g, board));

  const town = buildTown(group, { rough });
  return { group, lit: town, night: (dark) => { lit.emissiveIntensity = 0.42 * dark; }, own: lit };
}
