// 인천축구전용경기장, built from numbers in metres and matched to the club's chart of 2026 and to
// photos. See ../shape.js for the axes, ring.js for the line of the stands and seats.js for
// where every seat lies.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { adverts, buildBoards, buildCorners, buildGoals, markings } from '../field.js';
import { lampHeads, poolOf } from '../lights.js';
import { concreteMap, crowd, dugouts, fineMap, instancedSeats, print, sectionLabels } from '../parts.js';
import { along, band, cuts, MID, reach, sheets, spot, strip, turnOf, X0, Z0 } from './ring.js';
import { billboard, cloth, FACE, fascia, bench, longCloth, nameplate, ribbon, wall, plates, tableCloth, welcome, screens, stripes } from './boards.js';
import { buildOutside } from './outside.js';
import { buildRoof, underRoof } from './roof.js';
import { CORNER, CORNERS, DECK, EAST, EAST_HIGH, floorOf, GATES, HIGH, KOP, LOW, NORTH, OVER, PEN, PORTS, PRESS, seatList, SOFA, SOLO, SOUTH, TABLES, TINT, topEast, topRow, topWest, TUNNEL, WEST, WEST_HIGH } from './seats.js';

export const POOL = poolOf(70, 88);
const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i) => { const n = Math.sin(i * 12.9898) * 43758.5453; return n - Math.floor(n); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const [FW, FH] = [2 * X0 + 8, 2 * Z0 + 8];
function groundTexture() {
  const S = 14;
  return canvas(FW * S, FH * S, (c) => {
    c.scale(S, S);
    c.translate(FW / 2, FH / 2);
    // Brick-red ground around the grass.
    c.fillStyle = '#97705F';
    c.fillRect(-FW / 2, -FH / 2, FW, FH);
    c.fillStyle = '#4A9A45';
    c.fillRect(-37.2, -57, 75, 114);
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? '#3D8733' : '#54A043'; c.fillRect(-37.2, -52.5 + i * 5.25, 75, 5.3); }
    c.fillStyle = 'rgba(20,60,10,.05)';
    for (let i = 0; i < 9000; i++) c.fillRect(Math.random() * 74 - 37, Math.random() * 113 - 57, 0.35, 0.9);
    markings(c);
  });
}

// INCHEON over the upper east stand and UNITED below it, in yellow seats with a black shade,
// one letter to a section. Seen from the west the first letter is in the north.
const GLYPH = {
  I: ['00100', '00100', '00100', '00100', '00100', '00100', '00100'],
  N: ['10001', '11001', '11001', '10101', '10011', '10011', '10001'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
};
const inLetter = (glyph, u, v) => u >= 0 && u < 1 && v >= 0 && v < 1 && GLYPH[glyph][6 - Math.floor(v * 7)][Math.floor(u * 5)] === '1';
const lettering = (s) => {
  if (s.zone !== 'E' || s.table) return 0;
  const high = s.tier === HIGH.E;
  const i = high ? s.section - 12 : s.section - 3;
  const word = high ? 'INCHEON' : 'UNITED';
  if (!word[i]) return 0;
  const [from, to] = high ? [1, 10] : [4, 17];
  const mid = MID.E + (i - (word.length - 1) / 2) * 13.5;
  const [u, v] = [(s.at - mid) / 9.4 + 0.5, (s.row - from) / (to - from)];
  if (inLetter(word[i], u, v)) return 1;
  return inLetter(word[i], u - 0.075, v + 0.09) ? 2 : 0;
};
const [BLUE, SKY, BLACK, YELLOW] = ['#1F6BD0', '#2F82DC', '#20242B', '#F6C83E'];
function seatColor(s, i, color) {
  const r = 0.92 + chance(i) * 0.16;
  const word = lettering(s);
  let tone = SKY;
  if (word) tone = word > 1 ? BLACK : YELLOW;
  else if (s.kind === 'RATTAN') tone = '#33373E';
  else if (s.section === '1T' || s.section === '1P') tone = BLACK;
  else if (s.zone === 'S') tone = [3, 5, 9, 11].includes(s.section) ? BLACK : BLUE;
  else if (s.zone === 'N') {
    // Blue and black meet in the middle of a section, as on the user's photo.
    const [, a, b] = NORTH[s.section - 1];
    const u = (s.at - a) / (b - a);
    tone = [true, false, u < 0.75 - s.row * 0.002, u > 0.51, u < 0.47, u > 0.25, false][s.section - 1] ? SKY : BLACK;
  }
  else if (s.zone === 'W' && (s.kind === 'GOLD' || s.kind === 'CLASSIC')) tone = '#3A424E';
  else if (!s.table && s.no === 1 && s.row % 2) tone = BLACK;
  return color.set(tone).multiplyScalar(r);
}

export function buildStadium({ people, rough, kit }) {
  const root = new THREE.Group();
  const add = (g, material, cast = false) => {
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const treads = lambert('#B7B8B6', { map: concreteMap(), vertexColors: true, ...both });
  const concrete = lambert('#B4B4AF', both);
  const grey = lambert('#A9ADB0', both);
  const shade = lambert('#4F555C', { emissive: '#0D1013', ...both });
  const deep = new THREE.MeshBasicMaterial({ color: '#0E1217', ...both });

  const fine = fineMap();
  const turf = lambert('#FFFFFF', { map: groundTexture() });
  turf.onBeforeCompile = (shader) => {
    shader.uniforms.fine = { value: fine };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D fine;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.55 + 0.9 * texture2D(fine, vMapUv * vec2(37.0, 49.0)).r;');
  };
  add(new THREE.PlaneGeometry(FW, FH).rotateX(-Math.PI / 2), turf).position.y = 0.01;

  const { seats, labels, desks } = seatList();
  const [bars, stout, stairs, slabs, walls, parapets, darks] = [[], [], [], [], [], [], []];
  const rail = (s0, s1, off, y, tall = 1, lines = [0.35, 0.68], list = bars) => {
    const at = cuts(s0, s1);
    at.slice(1).forEach((b, i) => { for (const h of [...lines, tall]) list.push([spot(at[i], off, y + h), spot(b, off, y + h)]); });
    const long = reach(s0, s1, off);
    const n = Math.max(1, Math.round(long / 2));
    for (let i = 0; i <= n; i++) { const s = along(s0, (long * i) / n, off); list.push([spot(s, off, y), spot(s, off, y + tall)]); }
  };
  // The rows of one stand; `gaps` are holes [s0, s1, from row, to row] and `extent` tells how
  // far a row runs where the top of a stand is cut in an arc.
  const rows = (tier, s0, s1, { gaps = [], extent, from = 0 } = {}) => {
    for (let r = from; r < tier.rows; r++) {
      const [off, y] = [tier.off + r * tier.tread, floorOf(tier, r)];
      const profile = [[off, y - tier.rise - (r ? 0 : 0.25)], [off, y, 0.62], [off + tier.tread, y, 0.98]];
      const [a, b] = extent ? extent(r) : [s0, s1];
      const edge = [a, ...gaps.filter(([, , p, q]) => r >= p && r < q).flatMap(([p, q]) => [p, q]), b];
      for (let i = 0; i < edge.length; i += 2) if (edge[i + 1] > edge[i]) slabs.push(...band(profile, edge[i], edge[i + 1]));
    }
  };
  // Steps in an aisle, half as high as a row, with a rail beside them.
  const aisle = (tier, s, from = 0, to = tier.rows, wide = 1.05) => {
    const n = Math.max(2, Math.round(tier.rise / 0.2));
    for (let r = from; r < to; r++) {
      if (r < tier.rows - 1) for (let k = 1; k < n; k++) stairs.push([s, tier.off + (r + 1) * tier.tread - 0.17 - (n - 1 - k) * 0.3, floorOf(tier, r) + (tier.rise * k) / n / 2, (tier.rise * k) / n, wide]);
      if ((r - from) % 4 !== 1 || r + 2 >= to) continue;
      const [p, q] = [r, r + 2].map((k) => spot(s, tier.off + (k + 0.4) * tier.tread, floorOf(tier, k)));
      const [t, u] = [p, q].map((v) => v.clone().setY(v.y + 0.9));
      bars.push([p, t], [t, u], [u, q]);
    }
  };
  // A wall at the end of a stand that climbs with its rows; `by` is its thickness along the line.
  const flank = (s, tier, by, lift, foot = 0, last = tier.rows) => {
    for (let r = 0; r < last; r++) {
      const [o0, o1] = [tier.off + r * tier.tread, tier.off + (r + 1) * tier.tread];
      const [y0, y1] = [floorOf(tier, r) + lift, floorOf(tier, r) + tier.rise + lift];
      const low = foot === null ? [y0 - lift - 1.3, y1 - lift - 1.3] : [foot, foot];
      const q = (o, y, d) => spot(s + d, o, y);
      parapets.push([q(o0, low[0], 0), q(o1, low[1], 0), q(o1, y1, 0), q(o0, y0, 0)], [q(o0, low[0], by), q(o1, low[1], by), q(o1, y1, by), q(o0, y0, by)], [q(o0, y0, 0), q(o1, y1, 0), q(o1, y1, by), q(o0, y0, by)]);
    }
  };
  const joints = (list) => [...new Set(list.flatMap(([, a, b]) => [a, b]))];
  const span = (list) => [Math.min(...list.map((p) => p[1])), Math.max(...list.map((p) => p[2]))];

  // ---- Lower stands. ----
  const [E0, E1] = span(EAST);
  const [S0, S1] = span(SOUTH);
  const [W0, W1] = span(WEST);
  const [N0, N1] = span(NORTH);
  rows(LOW.E, E0, E1);
  joints(EAST).forEach((s) => aisle(LOW.E, s));
  for (const [, a, b] of TABLES) { rows(SOLO, a, b); for (const s of [a, b]) aisle(SOLO, s, 0, SOLO.rows, 0.9); }
  for (const key of ['SE', 'NE']) { const [a, b] = CORNERS[key]; rows(CORNER, a, b); for (const s of [a, (a + b) / 2, b]) aisle(CORNER, s); }
  for (const tier of [PEN, KOP]) { rows(tier, S0, S1); joints(SOUTH).forEach((s) => aisle(tier, s)); }
  // In the middle of the west the team comes out under the seats.
  const DOOR = [MID.W - TUNNEL[0], MID.W + TUNNEL[0]];
  rows(LOW.W, W0, W1, { gaps: [[...DOOR, 0, TUNNEL[1]]] });
  joints(WEST).forEach((s) => aisle(LOW.W, s));
  rows(SOFA, CORNERS.SW[0], PORTS.SW[0]);
  rows(SOFA, PORTS.SW[1], CORNERS.SW[1]);
  for (const s of [CORNERS.SW[0], PORTS.SW[0] - 0.35, PORTS.SW[1] + 0.35, CORNERS.SW[1]]) aisle(SOFA, s, 0, SOFA.rows, 0.8);
  rows(LOW.N, N0, N1, { gaps: [[...PORTS.NW, 0, OVER]] });
  joints(NORTH).forEach((s, i) => aisle(LOW.N, s, i ? 0 : OVER));
  for (const s of joints(NORTH).slice(1)) for (const d of [-0.62, 0.62]) {
    const post = (r, h) => spot(s + d, LOW.N.off + (r + 0.4) * LOW.N.tread, floorOf(LOW.N, r) + h);
    for (const h of [0.5, 0.95]) stout.push([post(0, h), post(6, h)]);
    for (const r of [0, 2, 4, 6]) stout.push([post(r, 0), post(r, 0.95)]);
  }

  // The wall round the pitch, with a white rail on it.
  const RING = [[CORNERS.SW[1], DOOR[0]], [DOOR[1], PORTS.NW[0]], [PORTS.NW[1], CORNERS.NE[1]], [E0 - 5.65, S1], [CORNERS.SW[0], PORTS.SW[0]], [PORTS.SW[1], CORNERS.SW[1]]];
  for (const [a, b] of RING) {
    parapets.push(...band([[-0.05, 0], [-0.05, 1.32], [0.16, 1.32], [0.16, 1]], a, b));
    rail(a, b, 0.05, 1.32, 0.62, [0.3], stout);
  }
  // Ways out in the western corners, and the dark door for the teams.
  // Rows of the visitors run on over the one in the north-west.
  {
    const [a, b] = PORTS.NW;
    const [off, y] = [OVER * LOW.N.tread, floorOf(LOW.N, OVER)];
    for (const s of [a, b]) flank(s, LOW.N, s === a ? -0.12 : 0.12, 0.9, 0, OVER);
    walls.push(...band([[off, 2.5], [off, y + 0.75], [off + 0.14, y + 0.75], [off + 0.14, y]], a, b));
    darks.push(...band([[off + 0.1, 2.5], [off + 5, 2.5], [off + 5, 0]], a, b), ...[a, b].map((s) => [spot(s, off, 0), spot(s, off + 5, 0), spot(s, off + 5, 2.5), spot(s, off, 2.5)]));
    slabs.push(...band([[0, 0.02], [off + 5, 0.02, 0.8]], a, b));
    rail(a, b, off + 0.07, y + 0.75, 0.45, [], stout);
  }
  for (const [[a, b], tier] of [[PORTS.SW, SOFA]]) {
    for (const s of [a, b]) flank(s, tier, s === a ? -0.12 : 0.12, 0.9);
    darks.push(...band([[9.5, 0], [9.5, 3]], a, b));
    walls.push(...band([[9.4, 3], [9.4, floorOf(tier, Math.ceil((9.4 - tier.off) / tier.tread)) + 0.9], [16, DECK]], a, b));
    slabs.push(...band([[0, 0.02], [9.5, 0.02, 0.8]], a, b));
  }
  // The players' way: grey walls that climb with the rows, a white gable in front and a cloth
  // in the colour of the club lying over it.
  const [HEAD, HIP] = [[-0.1, 2.85], [TUNNEL[1] * LOW.W.tread, floorOf(LOW.W, TUNNEL[1]) + 0.55]];
  for (const s of DOOR) {
    const d = s === DOOR[0] ? 0.16 : -0.16;
    const side = (at) => [spot(at, HEAD[0], 0), spot(at, HIP[0], 0), spot(at, HIP[0], HIP[1]), spot(at, ...HEAD)];
    parapets.push(side(s), side(s + d), [spot(s, HEAD[0], 0), spot(s + d, HEAD[0], 0), spot(s + d, ...HEAD), spot(s, ...HEAD)], [spot(s, ...HEAD), spot(s + d, ...HEAD), spot(s + d, ...HIP), spot(s, ...HIP)]);
    darks.push([spot(s + d * 1.1, 0.5, 0), spot(s + d * 1.1, 7, 0), spot(s + d * 1.1, 7, 2.6), spot(s + d * 1.1, 0.5, 2.6)]);
  }
  darks.push(...band([[0.3, 2.74], [HIP[0], 2.74], [7, 2.6], [7, 0]], ...DOOR));
  slabs.push(...band([[-0.1, 0.02], [7, 0.02, 0.6]], ...DOOR));
  parapets.push(...band([[HIP[0], HIP[1] - 0.6], [HIP[0], HIP[1]]], ...DOOR));
  rail(...DOOR, HIP[0] + 0.06, HIP[1] - 0.1, 0.4, [], stout);
  {
    const [half, eave, peak, thick] = [TUNNEL[0] - 0.16, 2.28, 2.72, 0.13];
    const gable = new THREE.Shape([[-half, 0], [-half, eave], [0, peak], [half, eave], [half, 0], [half - thick, 0], [half - thick, eave - 0.09], [0, peak - thick], [thick - half, eave - 0.09], [thick - half, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    const at = spot(MID.W, -0.12);
    const front = add(new THREE.ExtrudeGeometry(gable, { depth: 0.3, bevelEnabled: false }), lambert('#E9ECEE'), true);
    front.position.copy(at);
    front.rotation.y = turnOf(MID.W);
    front.translateZ(-0.3);
    add(strip(DOOR[0] + 0.1, DOOR[1] - 0.1, HEAD[0] - 0.02, HEAD[1] + 0.03, HIP[1] + 0.05, 1, HIP[0] - HEAD[0]), welcome(kit), true);
    add(strip(DOOR[0] + 0.1, DOOR[1] - 0.1, HEAD[0] - 0.02, HEAD[1] - 0.1, HEAD[1] + 0.03), lambert('#C9CED2', both));
    add(strip(MID.W - 0.2, MID.W + 0.2, 0.7, 2.3, 2.5), new THREE.MeshBasicMaterial({ color: '#2FA866', ...both }));
  }

  // The walkway behind the lower stands runs all the way round, level with the square outside.
  const [REAR, FAR] = [{ E: 16, N: 16, W: 13.7, S: 14.4, C: 16 }, 50];
  const square = [];
  const deck = (s0, s1, off) => { slabs.push(...band([[off, DECK - 0.9], [off, DECK, 0.7], [off + 3, DECK, 0.98]], s0, s1)); square.push(...band([[off + 3, DECK], [FAR, DECK]], s0, s1)); };
  deck(E0, E1, REAR.E);
  deck(TABLES[0][1], TABLES[0][2], 15);
  deck(TABLES[1][1], TABLES[1][2], 15);
  deck(...CORNERS.SE, REAR.C);
  deck(S0, S1, REAR.S);
  deck(CORNERS.SW[0], PORTS.SW[0], 14.6);
  deck(PORTS.SW[0], PORTS.SW[1], 16);
  deck(PORTS.SW[1], CORNERS.SW[1], 14.6);
  deck(W0, W1, REAR.W);
  deck(N0, N1, REAR.N);
  deck(...CORNERS.NE, REAR.C);
  add(sheets(square), concrete);
  // Its white rail behind the last row, and what holds the ground outside.
  for (const [a, b, off] of [[E0 + 0.7, E1 - 0.7, 16.2], [...CORNERS.SE, 16.2], [CORNERS.SW[0], CORNERS.SW[1], 16.2], [W0, W1, 13.9], [N0, N1, 16.2], [...CORNERS.NE, 16.2]]) rail(a, b, off, DECK, 1.05, [0.35, 0.7], stout);
  add(sheets(band([[FAR, DECK], [FAR, 0]], 0, MID.S * 4)), lambert('#B4B4AF', { ...both, emissive: '#4A4A48' }));

  // ---- Upper stands. ----
  const doors = GATES.map((g) => ({ ...g, tier: HIGH[g.zone], low: g.zone === 'S' ? DECK - 0.1 : floorOf(HIGH.E, 0) }));
  const gapsOf = (zone) => doors.filter((g) => g.zone === zone).map((g) => [g.at - g.wide / 2, g.at + g.wide / 2, g.from, g.to]);
  const [H0, H1] = span(EAST_HIGH);
  // How far a row runs before the arc cuts it off.
  const until = (top, middle, end) => (r) => { let m = end; while (m > 0 && top(middle + m) <= r) m -= 0.25; return [middle - m, middle + m]; };
  rows(HIGH.E, H0, H1, { gaps: gapsOf('E'), extent: until(topEast, MID.E, H1 - MID.E) });
  rows(HIGH.S, S0, S1, { gaps: gapsOf('S'), extent: until(topRow, MID.S, S1 - MID.S) });
  const [U0, U1] = span(WEST_HIGH);
  rows(HIGH.W, U0, U1, { extent: until(topWest, MID.W, U1 - MID.W) });
  for (const s of joints(WEST_HIGH)) aisle(HIGH.W, s, 0, topWest(s));
  for (const s of [H0 + 0.55, H1 - 0.55]) aisle(HIGH.E, s, 0, topEast(s));
  for (const s of [S0 + 0.55, S1 - 0.55]) aisle(HIGH.S, s, 0, topRow(s));
  for (const g of doors) {
    aisle(g.tier, g.at, g.to, g.zone === 'S' ? topRow(g.at) : topEast(g.at));
    for (const e of [-1, 1]) aisle(g.tier, g.at + e * (g.wide / 2 + 0.42), g.from, g.to, 0.72);
    if (g.from) aisle(g.tier, g.at, 0, g.from);
  }
  // The camera places in the middle of the west: tables behind glass.
  // Backs and ends of the upper stands.
  const back = (tier, s0, s1, rowsAt) => {
    const at = cuts(s0, s1).flatMap((s, i, all) => (i && rowsAt ? Array.from({ length: 24 }, (_, k) => all[i - 1] + ((s - all[i - 1]) * (k + 1)) / 24) : [s]));
    at.slice(1).forEach((b, i) => {
      const a = at[i];
      const n = rowsAt ? Math.min(tier.rows, Math.max(rowsAt(a), rowsAt(b))) : tier.rows;
      const [off, y] = [tier.off + n * tier.tread, floorOf(tier, n - 1)];
      const prior = i && rowsAt ? Math.min(tier.rows, Math.max(rowsAt(at[i - 1]), rowsAt(a))) : n;
      const q = (s, o, h) => spot(s, o, h);
      parapets.push([q(a, off, y - 0.2), q(b, off, y - 0.2), q(b, off, y + 1.25), q(a, off, y + 1.25)], [q(a, off, y + 1.25), q(b, off, y + 1.25), q(b, off + 0.3, y + 1.25), q(a, off + 0.3, y + 1.25)], [q(a, off + 0.3, DECK), q(b, off + 0.3, DECK), q(b, off + 0.3, y + 1.25), q(a, off + 0.3, y + 1.25)]);
      if (prior !== n) { const o = tier.off + prior * tier.tread; const h = Math.max(y, floorOf(tier, prior - 1)) + 1.25; walls.push([q(a, Math.min(o, off), DECK), q(a, Math.max(o, off) + 0.3, DECK), q(a, Math.max(o, off) + 0.3, h), q(a, Math.min(o, off), h - 1.25)]); }
    });
  };
  back(HIGH.E, H0, H1, topEast);
  back(HIGH.S, S0, S1, topRow);
  back(HIGH.W, U0, U1, topWest);
  for (const [s, by] of [[H0, 0.3], [H1, -0.3]]) flank(s, HIGH.E, by, 1, null, topEast(s));
  for (const [s, by] of [[U0, 0.3], [U1, -0.3]]) flank(s, HIGH.W, by, 1, null, topWest(s));
  for (const [s, by] of [[S0, 0.25], [S1, -0.25]]) { flank(s, PEN, by, 0.7); flank(s, KOP, by, 0.7); flank(s, HIGH.S, by, 0.8, DECK, topRow(s)); }
  for (const [s, by] of [[E0 - 5.65, 0.2], [TABLES[1][2], -0.2]]) flank(s, SOLO, by, 0.4);
  for (const [s, by] of [[W0, 0.2], [W1, -0.2]]) flank(s, LOW.W, by, 0.6);
  for (const [s, by] of [[CORNERS.NE[1], -0.2]]) flank(s, CORNER, by, 0.4);

  // Fronts of the upper stands: a wall with a white rail. Behind the goal the first row stands
  // over the walkway.
  parapets.push(...band([[17.75, 10.2], [17.75, 11.35], [18, 11.35], [18, 10.6]], H0, H1));
  rail(H0, H1, 17.85, 11.35, 0.65, [0.32], stout);
  parapets.push(...band([[17.6, 14.4], [17.6, 15.55], [18, 15.55], [18, 14.8]], U0, U1));
  rail(U0, U1, 17.8, 15.55, 0.6, [0.3], stout);
  const sill = [S0, ...gapsOf('S').flat().filter((_, i) => i % 4 < 2), S1];
  for (let i = 0; i < sill.length; i += 2) { parapets.push(...band([[15.1, DECK - 0.2], [15.1, 9.05], [15.25, 9.05], [15.25, 8.5]], sill[i], sill[i + 1])); rail(sill[i], sill[i + 1], 15.17, 9.05, 0.5, [], stout); }
  // Undersides, and the dark rooms behind the walkway.
  const under = cuts(H0, H1).flatMap((b, i, all) => {
    if (!i) return [];
    const rear = (s) => { const n = topEast(s); return [HIGH.E.off + n * HIGH.E.tread, floorOf(HIGH.E, n - 1) - 0.9]; };
    const [a, p, q] = [all[i - 1], rear(all[i - 1]), rear(b)];
    return [...band([[17.75, 10.2], [22, 10.2]], a, b), [spot(a, 22, 10.2), spot(b, 22, 10.2), spot(b, ...q), spot(a, ...p)]];
  });
  add(sheets([...under, ...band([[17.6, 14.5], [26, 14.5]], U0, U1)]), shade);
  darks.push(...band([[22, DECK], [22, 10.2]], H0, H1), ...band([[19.5, DECK], [19.5, 10.9]], U0, U1));

  const stands = [add(sheets(slabs), treads)];

  // Ways in through the upper stands: green walls, white rails, a dark door and a navy sign
  // that lies on the slope. From the pitch the four of the south read 파랑검정, blue and black.
  const [wells, signs, floors] = [[], [], []];
  for (const g of doors) {
    const { tier } = g;
    const [a, b] = [g.at - g.wide / 2, g.at + g.wide / 2];
    const [o0, o1] = [tier.off + g.from * tier.tread, tier.off + g.to * tier.tread];
    const low = g.zone === 'S' ? DECK : floorOf(tier, g.from) - tier.rise;
    const y = (o) => tier.y + ((o - tier.off) / tier.tread) * tier.rise;
    const q = (s, o, h) => spot(s, o, h);
    floors.push([q(a, o0, low), q(b, o0, low), q(b, o1, low), q(a, o1, low)]);
    for (const [s, e] of [[a, -0.14], [b, 0.14]]) for (const d of [0, e]) wells.push([q(s + d, o0, low - 0.3), q(s + d, o1, low - 0.3), q(s + d, o1, y(o1) + 0.35), q(s + d, o0, y(o0) + 0.35)]);
    for (const s of [a - 0.07, b + 0.07]) { const top = [o0, (o0 + o1) / 2, o1].map((o) => q(s, o, y(o) + 1.05)); stout.push([top[0], top[1]], [top[1], top[2]]); [o0, (o0 + o1) / 2, o1].forEach((o, i) => stout.push([q(s, o, y(o) + 0.3), top[i]])); }
    stout.push([q(a, o1, y(o1) + 1.05), q(b, o1, y(o1) + 1.05)]);
    darks.push(...band([[o1 - 0.05, low], [o1 - 0.05, y(o1)]], a, b));
    const o = g.letter ? o0 + (o1 - o0) * 0.52 : o0 + (o1 - o0) * 0.66;
    const sheet = strip(a - 0.05, b + 0.05, o, y(o) + 0.5, y(o1) + 0.62, 1, o1 - o);
    const under = (sheet.clone().translate(0, -0.12, 0));
    add(under, shade);
    if (!g.letter) { add(sheet, grey, true); continue; }
    signs.push(add(sheet, lambert('#FFFFFF', { ...both, map: print(256, 256, (c) => {
      c.fillStyle = '#101C42';
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = '#FFFFFF';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 210px ${FACE}`;
      c.fillText(g.letter, 128, 138, 236);
    }) }), true));
  }
  add(sheets(floors), concrete);
  add(sheets(wells), lambert('#4C8C5B', both));
  add(sheets(darks), deep);
  add(sheets(walls), grey);
  add(sheets(parapets), lambert('#C6C8C8', both));

  // ---- Boards and banners. ----
  const band1 = fascia(kit);
  const rowCloth = [tableCloth(kit, '#FFFFFF'), tableCloth('#E2602A', '#FFFFFF')];
  add(strip(H0, H1, 17.7, 9.15, 10.95, 1.5), band1);
  // In the west the plates come in the order of the photo, from the south to the north.
  const [NAVY, PALE, DARK] = [['#132A5E', '#FFFFFF', '또직관'], ['#F2F4F6', '#0B1F45', 'ddojik.com'], ['#0D1118', '#FFFFFF', 'INCHEON UNITED F.C.']];
  const NAME = [kit, '#FFFFFF', 'INCHEON UNITED F.C.'];
  add(strip(U0, MID.W - 8.6, 17.4, 9.6, 11.25), plates([[...NAVY, 8], [...PALE, 6.6], [...DARK, 9], [...NAME, 8.3], [...PALE, 6.2], [...NAVY, 6.2]]));
  add(strip(MID.W + 8.6, U1, 17.4, 9.6, 11.25), plates([[...PALE, 6.2], [...NAVY, 6.2], [...NAME, 8.3], [...DARK, 9], [...PALE, 6.6], [...NAVY, 8]]));
  for (const [, a, b] of TABLES) for (let r = 0; r < SOLO.rows; r++) add(strip(a + 0.8, b - 0.8, SOLO.off + (r + 0.45) * SOLO.tread - 0.8, floorOf(SOLO, r) + 0.1, floorOf(SOLO, r) + 0.76), rowCloth[r % 2]);
  // Stripes of blue and black: the wall in front of the south, the west and behind the last rows.
  const check = lambert('#FFFFFF', { ...both, map: print(1024, 32, (c) => stripes(c, 1024, 32, 16, kit)) });
  check.map.wrapS = THREE.RepeatWrapping;
  const wrap = (s0, s1, off, y0, y1) => add(strip(s0, s1, off, y0, y1, reach(s0, s1, off) / 14), check);
  wrap(S0, S1, -0.12, 0.06, 1.3);
  wrap(CORNERS.SW[1], DOOR[0], -0.12, 0.06, 1.3);
  wrap(DOOR[1], W1, -0.12, 0.06, 1.3);
  wrap(E0, E1, 15.95, DECK - 0.75, DECK + 0.02);
  wrap(...CORNERS.SE, 16.1, DECK - 0.3, DECK + 0.6);
  wrap(W0, W1, 13.65, DECK - 0.7, DECK + 0.02);
  wrap(...CORNERS.SW, 16.1, DECK - 0.6, DECK + 0.75);
  // The middle of the west carries the name of the club, and a long white cloth above it.
  add(strip(MID.W - 8.6, MID.W + 8.6, 17.3, 9.6, 11.25), nameplate(kit));
  add(strip(MID.W - 8.6, MID.W + 8.6, 17.5, 14.42, 15.52), longCloth(kit));
  const words = ribbon(kit, 2048, 128, ['INCHEON', '또직관', 'INCHEON', '또직관'], true);
  add(strip(MID.S - 14.5, MID.S + 14.5, -0.2, 0.12, 1.28), words);
  add(strip(CORNERS.SW[0] + 0.8, PORTS.SW[0] - 0.3, 15.98, DECK - 0.15, DECK + 1.1), ribbon(kit, 1024, 136, ['INCHEON', '또직관']));
  add(strip(PORTS.SW[1] + 0.3, CORNERS.SW[1] - 0.8, 15.98, DECK - 0.15, DECK + 1.1), ribbon(kit, 1024, 136, ['또직관', 'INCHEON']));
  // On the rail before the visitors hang a blue cloth and grey ones.
  add(strip(MID.N - 11, MID.N + 11, -0.02, 1.2, 1.92), ribbon(kit, 1536, 50, ['INCHEON', 'INCHEON', 'INCHEON'], true));
  for (const [a, b] of [[-29, -13], [13, 29]]) add(strip(MID.N + a, MID.N + b, -0.02, 1.2, 1.9), lambert('#8D949C', both));

  // The board under the roof of the south hangs from the catwalk; the cloths in the corners of
  // the east are pulled down from the roof.
  const roofing = buildRoof();
  const hung = new THREE.PlaneGeometry(16, 8);
  // They belong to the roof and go with it when the page takes it away.
  const drapes = [];
  // Words are printed on one side only; the back is plain.
  const plain = lambert(new THREE.Color(kit).multiplyScalar(0.5), { side: THREE.BackSide });
  const drape = (g, material) => {
    material.side = THREE.FrontSide;
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.add(new THREE.Mesh(g, plain));
    drapes.push(mesh);
    return mesh;
  };
  const flag = drape(hung, billboard(kit));
  flag.position.set(-1, 21.2, 75.6);
  flag.rotation.y = Math.PI;
  const ropes = [];
  for (let k = 0; k <= 8; k++) ropes.push([V(-9 + k * 2, 25.2, 75.6), V(-9 + k * 2, 27, 76)]);
  // A long blue cloth slants down from the catwalk of the east.
  const [CW, CH] = [12, 5];
  const pennant = new THREE.PlaneGeometry(1, 1, CW, CH);
  const four = [V(50, 32, 22), V(51.5, 30.6, 38), V(53.4, 25.4, 50), V(54.6, 24.2, 37)];
  for (let i = 0; i < pennant.attributes.position.count; i++) {
    const [u, v] = [pennant.attributes.uv.getX(i), pennant.attributes.uv.getY(i)];
    const p = four[3].clone().lerp(four[2], u).lerp(four[0].clone().lerp(four[1], u), v);
    pennant.attributes.position.setXYZ(i, p.x + Math.sin(u * 9 + v * 2) * 0.18, p.y - Math.sin(u * Math.PI) * 0.7 * (1 - v), p.z);
  }
  pennant.computeVertexNormals();
  // Read from the pitch the south lies on the right.
  drape(pennant, cloth(1024, 420, (c) => { stripes(c, 1024, 420, 1, kit); c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(620, 0); c.lineTo(1024, 0); c.lineTo(1024, 420); c.lineTo(420, 420); c.fill(); c.fillStyle = '#FFFFFF'; c.font = `700 190px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('INCHEON', 512, 220, 900); }));
  for (const p of four) ropes.push([p, V(p.x + 2.5, p.y + 3.5, p.z)]);
  // Small signs on the gates in the front rail of the visitors: litter goes in the bin.
  const bin = lambert('#FFFFFF', { ...both, map: print(256, 128, (c) => { c.fillStyle = '#1B3E93'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#FFFFFF'; c.font = `700 44px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('쓰레기는', 160, 44); c.fillText('휴지통에', 160, 92); c.fillRect(26, 46, 34, 50); c.fillRect(20, 34, 46, 7); }) });
  for (const s of joints(NORTH).slice(1, -1)) { const g = strip(s - 0.42, s + 0.42, 0.12, 1.42, 1.84); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); add(g, bin); }
  drapes.push(tubes(ropes, 0.025, lambert('#D5D9DD')));

  // ---- The building in the west. Around the middle its rooms open onto a balcony with seats of
  // many colours behind a glass rail; toward the ends a wall of green glass closes them. ----
  const picture = (w, h, draw) => { const map = print(w, h, draw); map.wrapS = THREE.RepeatWrapping; return map; };
  // Eight panes to 10.4 metres: tall ones over a low row, and the lit rooms behind them.
  const greenOf = (night) => picture(1024, 320, (c) => {
    c.fillStyle = night ? '#000000' : '#1E3A33';
    c.fillRect(0, 0, 1024, 320);
    for (let i = 0; i < 8; i++) for (const [y, h] of [[6, 208], [222, 92]]) {
      const lit = chance(Math.floor(i / 2) * 7 + 3);
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, night ? (lit > 0.45 ? '#C4AE7C' : '#07100D') : ['#6FA592', '#649986', '#79AD9B'][i % 3]);
      g.addColorStop(1, night ? (lit > 0.45 ? '#5A4B2E' : '#040907') : ['#2F5C50', '#2A5449', '#356557'][i % 3]);
      c.fillStyle = g;
      c.fillRect(i * 128 + 4, y, 120, h);
      if (night) continue;
      // Lamps of the ceiling behind the glass, dim shapes inside, and the sky on it.
      if (h > 100) { c.fillStyle = 'rgba(240,250,240,.55)'; c.fillRect(i * 128 + 22, 34 + (i % 2) * 16, 58, 6); c.fillStyle = 'rgba(12,28,24,.4)'; c.fillRect(i * 128 + 14 + chance(i) * 40, 122, 44, 92); }
      c.fillStyle = 'rgba(220,245,235,.2)';
      c.beginPath(); c.moveTo(i * 128 + 50, y); c.lineTo(i * 128 + 96, y); c.lineTo(i * 128 + 40, y + h); c.lineTo(i * 128 + 4, y + h); c.lineTo(i * 128 + 4, y + h * 0.7); c.fill();
    }
  });
  const green = lambert('#FFFFFF', { ...both, map: greenOf(false), emissive: '#FFFFFF', emissiveMap: greenOf(true), emissiveIntensity: 0 });
  // The back of the balcony: rooms with doors, one picture to 12.8 metres.
  const roomOf = (night) => picture(2048, 512, (c) => {
    c.fillStyle = night ? '#1A150E' : '#5B5F62';
    c.fillRect(0, 0, 2048, 512);
    for (let i = 0; i < 4; i++) {
      const x = i * 512;
      const g = c.createLinearGradient(0, 60, 0, 512);
      g.addColorStop(0, night ? '#F0DDB2' : '#5A6468');
      g.addColorStop(1, night ? '#8C7146' : '#2B3236');
      c.fillStyle = g;
      c.fillRect(x + 12, 66, 488, 446);
      c.fillStyle = night ? '#FFF6DD' : '#E9ECE4';
      for (let k = 0; k < 3; k++) c.fillRect(x + 40 + k * 160, 92, 96, 9);
      // A screen on the wall, a table, a door in a bright frame.
      c.fillStyle = night ? '#3F86D8' : '#1D2529';
      c.fillRect(x + 60, 190, 120, 70);
      c.fillStyle = night ? '#2A2015' : '#20272B';
      c.fillRect(x + 30, 380, 210, 132);
      c.strokeStyle = night ? '#4A3E2A' : '#D5D9DA';
      c.lineWidth = 9;
      c.strokeRect(x + 320, 130, 130, 390);
      c.lineWidth = 5;
      for (const m of [256]) { c.beginPath(); c.moveTo(x + m, 66); c.lineTo(x + m, 512); c.stroke(); }
      c.beginPath(); c.moveTo(x, 130); c.lineTo(x + 512, 130); c.stroke();
    }
  });
  const glazed = lambert('#FFFFFF', { ...both, map: roomOf(false), emissive: '#FFFFFF', emissiveMap: roomOf(true), emissiveIntensity: 0 });
  const OPEN = 21;
  add(sheets(band([[17.4, 9.6], [19.5, 9.6]], U0, U1)), shade);
  for (const [a, b] of [[U0, MID.W - OPEN], [MID.W + OPEN, U1]]) {
    add(strip(a, b, 17.75, 11.25, 14.45, reach(a, b, 17.75) / 10.4, -0.3), green);
    add(sheets(band([[17.4, 11.25], [17.8, 11.25]], a, b)), grey);
  }
  const [seating, posts2, thins, rails2, glassy] = [[], [], [], [], []];
  for (const [a, b] of [[MID.W - OPEN, MID.W - 3.9], [MID.W + 3.9, MID.W + OPEN]]) {
    add(strip(a, b, 20.6, 11.25, 14.45, (b - a) / 12.8), glazed);
    add(sheets([...band([[17.4, 11.25], [20.6, 11.25]], a, b), ...band([[17.6, 14.42], [20.6, 14.42]], a, b), ...[a, b].map((s) => [spot(s, 17.5, 11.25), spot(s, 20.6, 11.25), spot(s, 20.6, 14.45), spot(s, 17.5, 14.45)])]), grey);
    glassy.push(...band([[17.5, 11.3], [17.5, 12.35]], a, b));
    rails2.push([spot(a, 17.5, 12.38), spot(b, 17.5, 12.38)]);
    thins.push([spot(a, 17.62, 13.75), spot(b, 17.62, 13.75)]);
    const n = Math.round((b - a) / 5.7);
    for (let k = 0; k <= n; k++) posts2.push([spot(a + ((b - a) * k) / n, 17.75, 11.25), spot(a + ((b - a) * k) / n, 17.75, 14.45)]);
    for (let k = 1; k < n * 3; k++) if (k % 3) thins.push([spot(a + ((b - a) * k) / n / 3, 17.62, 12.4), spot(a + ((b - a) * k) / n / 3, 17.62, 14.45)]);
    for (let s = a + 0.7, k = 0; s < b - 0.5; s += 0.58, k++) if (k % 10 !== 9) for (const row of [0, 1]) seating.push([s, 18.4 + row * 0.95, 11.25 + row * 0.22, ['#E9B42B', '#E9B42B', '#8450A6', '#C4395A', '#EB8C60', '#3F93CC'][Math.floor(k / 5 + row * 1.7) % 6]]);
  }
  add(sheets(glassy), new THREE.MeshLambertMaterial({ color: '#CFE8EE', transparent: true, opacity: 0.3, depthWrite: false, ...both }));
  root.add(tubes(posts2, 0.16, lambert('#D3D3CC')), tubes(thins, 0.035, lambert('#DDE0DF')), tubes(rails2, 0.05, lambert('#EEF1F3')));
  const lounge = new THREE.InstancedMesh(new THREE.BoxGeometry(0.48, 0.5, 0.1).translate(0, 0.62, -0.2), lambert('#FFFFFF'), seating.length * 2);
  {
    const one = new THREE.Matrix4();
    const ink = new THREE.Color();
    seating.forEach(([s, off, y, color], i) => {
      const p = spot(s, off);
      for (const k of [0, 1]) {
        one.makeRotationY(turnOf(s));
        if (k) one.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(p.x + 0.55, y + 0.22, p.z); else one.setPosition(p.x, y, p.z);
        lounge.setMatrixAt(i * 2 + k, one);
        lounge.setColorAt(i * 2 + k, ink.set(color));
      }
    });
  }
  root.add(lounge);
  // Its ends, and a dark glass house beside the end of the east stand under the screen.
  const pane = lambert('#33504D', both);
  for (const s of [U0, U1]) add(sheets([[spot(s, 17.5, DECK), spot(s, 21.5, DECK), spot(s, 21.5, 15), spot(s, 17.7, 15)]]), pane);
  // Two houses of green glass stand behind the corners beside the visitors. The one in the
  // north-east was measured on a photo; the other is its mirror image and wears a blue cloth.
  const facing = (night) => {
    const map = print(1024, 512, (c) => {
      c.fillStyle = night ? '#000000' : '#A9C9BE';
      c.fillRect(0, 0, 1024, 512);
      for (let f = 0; f < 3; f++) for (let k = 0; k < 8; k++) {
        const [x, y, on] = [k * 128, f * 170, chance(f * 11 + k * 3 + 2)];
        // Clear glass at eye level, painted glass at the floors.
        for (const [top, h, tones] of [[8, 104, ['#3F8272', '#35746A', '#4A8F7C']], [118, 48, ['#2C6358', '#2A5C53', '#306A5C']]]) {
          c.fillStyle = night ? (h > 60 && on > 0.8 ? '#A98F5C' : '#050807') : tones[(k + f) % 3];
          c.fillRect(x + 4, y + top, 120, h);
        }
        if (!night) { c.fillStyle = 'rgba(214,240,230,.28)'; c.beginPath(); c.moveTo(x + 30, y + 8); c.lineTo(x + 70, y + 8); c.lineTo(x + 34, y + 112); c.lineTo(x + 4, y + 112); c.lineTo(x + 4, y + 80); c.fill(); }
      }
    });
    map.wrapS = THREE.RepeatWrapping;
    return map;
  };
  const front = lambert('#FFFFFF', { ...both, map: facing(false), emissive: '#FFFFFF', emissiveMap: facing(true), emissiveIntensity: 0 });
  // Their corners were found by crossing the lines of sight of two photos: one long face toward
  // the pitch, a shorter one toward the visitors, and behind them the wall under the roof.
  const [FOOT, TOP] = [10.5, 17];
  const [pillars, caps, recess, frames2] = [[], [], [], []];
  const pale = lambert('#E9ECEC', both);
  const facade = ([x0, z0], [x1, z1], [nx, nz], y0, y1, repeat, material) => {
    const g = sheets([[V(x0, y0, z0), V(x1, y0, z1), V(x1 + nx, y1, z1 + nz), V(x0 + nx, y1, z0 + nz)]]);
    [[0, 0], [repeat, 0], [repeat, 1], [0, 1]].forEach(([u, v], k) => g.attributes.uv.setXY(k, u, v));
    return add(g, material);
  };
  for (const m of [1, -1]) {
    const [A, B, C] = [[38.2 * m, -80.8], [57.2 * m, -60], [40.2 * m, -93.5]];
    // As one reads it from the pitch, from the left to the right.
    const [face, side] = m > 0 ? [[A, B], [C, A]] : [[B, A], [A, C]];
    const [toward, across] = [[-0.62 * m, 0.57], [-0.5 * m, 0]];
    const [long, short] = [face, side].map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1]));
    facade(...face, toward, FOOT, TOP, long / 12.8, front);
    facade(...side, across, FOOT, TOP, short / 12.8, front);
    const step = (list, k) => list.map(([x, z]) => [x + k[0], z + k[1]]);
    if (m < 0) facade(...step(face, [0.1, 0.1]), toward, FOOT + 0.05, TOP - 0.05, 1, wall(kit, long / 6.4));
    facade(...step(side, [-0.36 * m, 0]), [-0.22 * m, 0], 13.7, TOP - 0.05, 1, wall(kit, short / 3.25));
    for (const [p, q] of [face, side]) {
      const [a, b] = [p, q].map(([x, z]) => V(x, 0, z));
      const at = (v, y) => v.clone().setY(y);
      caps.push([at(a, FOOT - 0.6), at(b, FOOT - 0.6), at(b, FOOT), at(a, FOOT)]);
      const back = p === C || q === C ? V(1.2 * m, 0, 5) : V(3 * m, 0, -2.6);
      recess.push([at(a, FOOT - 0.6), at(b, FOOT - 0.6), at(b.clone().add(back), FOOT - 0.6), at(a.clone().add(back), FOOT - 0.6)], [at(a, DECK), at(b, DECK), at(b, FOOT), at(a, FOOT)].map((v) => v.add(back.clone().multiplyScalar(0.55))));
      for (let k = 0; k <= 5; k++) { const v = a.clone().lerp(b, k / 5).add(back.clone().multiplyScalar(0.12)); pillars.push([at(v, DECK), at(v, FOOT - 0.5)]); }
    }
    // The roof of the house, and the white edge between its faces.
    const tops = [B, A, C].map(([x, z], k) => V(x + (k < 2 ? toward[0] : across[0]), TOP, z + (k < 2 ? toward[1] : 0)));
    const inner = [V(56.5 * m, TOP, -64), V(44.5 * m, TOP, -80.5), V(41 * m, TOP, -88.5)];
    // Its back, which shows when the roof is open.
    [tops[0], ...inner, tops[2]].forEach((p, k, all) => { if (k) caps.push([all[k - 1].clone().setY(DECK), p.clone().setY(DECK), p, all[k - 1]]); });
    caps.push([tops[0], tops[1], inner[1], inner[0]], [tops[1], tops[2], inner[2], inner[1]]);
    frames2.push([tops[0], tops[1]], [tops[1], tops[2]], [V(A[0], FOOT, A[1]), tops[1]], [V(B[0], FOOT, B[1]), tops[0]], [V(C[0], FOOT, C[1]), tops[2]]);
  }
  add(sheets(caps), lambert('#C9BFAE', both));
  add(sheets(recess), deep);
  root.add(tubes(pillars, 0.2, lambert('#D9DCDC')), tubes(frames2, 0.2, pale));
  // A black steel frame stands behind the western half of the visitors, and flags beside it.
  const steelwork = [];
  const [P0, P1, Q0, Q1, HIGHEST] = [-20.5, -4, -79.6, -90.4, DECK + 3.6];
  for (let i = 0; i <= 5; i++) {
    const x = P0 + ((P1 - P0) * i) / 5;
    for (const z of [Q0, Q1]) steelwork.push([V(x, DECK, z), V(x, HIGHEST, z)]);
    for (const h of [0, -0.6]) steelwork.push([V(x, HIGHEST + h, Q0), V(x, HIGHEST + h, Q1)]);
    for (let k = 0; k < 8; k++) { const [a, b] = [k, k + 1].map((n) => Q0 + ((Q1 - Q0) * n) / 8); steelwork.push([V(x, HIGHEST - (k % 2 ? 0 : 0.6), a), V(x, HIGHEST - (k % 2 ? 0.6 : 0), b)]); }
  }
  for (let k = 0; k <= 4; k++) {
    const z = Q0 + ((Q1 - Q0) * k) / 4;
    for (const h of [0, -0.6]) steelwork.push([V(P0, HIGHEST + h, z), V(P1, HIGHEST + h, z)]);
    for (let i = 0; i < 12; i++) { const [a, b] = [i, i + 1].map((n) => P0 + ((P1 - P0) * n) / 12); steelwork.push([V(a, HIGHEST - (i % 2 ? 0 : 0.6), z), V(b, HIGHEST - (i % 2 ? 0.6 : 0), z)]); }
  }
  root.add(tubes(steelwork, 0.055, lambert('#17191C')));
  const poles = [3.4, 6, 8.6, 11.2, 13.8].map((x) => V(x, DECK, -80.6));
  root.add(tubes(poles.map((p) => [p, p.clone().setY(DECK + 7)]), 0.05, lambert('#E4E7EA')));
  poles.forEach((p, n) => {
    const g = new THREE.PlaneGeometry(1.7, 1.1, 8, 3);
    const v = g.attributes.position;
    for (let i = 0; i < v.count; i++) { const far = v.getX(i) + 0.85; v.setXYZ(i, far, v.getY(i) - far * 0.28, Math.sin(far * 3.4 + n) * 0.14); }
    g.computeVertexNormals();
    add(g, lambert(n % 2 ? '#F2F4F6' : kit, both)).position.set(p.x, DECK + 6.3, p.z);
  });
  // Behind the last row of the visitors runs a white fence, with a round gatehouse behind it.
  const slats = lambert('#FFFFFF', { ...both, map: print(512, 64, (c) => { c.fillStyle = '#E8ECEC'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#AEB7BA'; for (let x = 0; x < 512; x += 16) c.fillRect(x, 0, 3, 64); c.fillStyle = '#C7CDCF'; c.fillRect(0, 30, 512, 3); }) });
  slats.map.wrapS = THREE.RepeatWrapping;
  add(strip(MID.N - 31, MID.N + 31, 17, DECK + 0.1, DECK + 1.9, 12), slats);
  for (const s of [15.8]) {
    const at = spot(MID.N + s, 25);
    for (const [r, h, y, color] of [[2, 2.7, DECK + 1.35, '#D6D8D6'], [2.35, 0.35, DECK + 2.85, '#F0F1F0'], [2.03, 0.8, DECK + 1.7, '#3C4A50']]) add(new THREE.CylinderGeometry(r, r, h, 28).translate(at.x, y, at.z), lambert(color), true);
  }
  // Where the reporters sit there are long tables instead of seats.
  const press = [];
  for (let r = 0; r < HIGH.W.rows; r += 2) press.push(...band([[HIGH.W.off + (r + 0.9) * 0.8, floorOf(HIGH.W, r) + 0.1], [HIGH.W.off + (r + 0.9) * 0.8, floorOf(HIGH.W, r) + 0.85], [HIGH.W.off + (r + 1.45) * 0.8, floorOf(HIGH.W, r) + 0.85]], PRESS[0] + 0.9, PRESS[1] - 0.9));
  add(sheets(press), lambert('#3F8CCB', both));
  // Between them and the name of the club the commentators sit in a room of their own.
  {
    const [a, b] = [MID.W - 3.9, MID.W + 3.9];
    add(strip(a, b, 17.45, 11.95, 14.4, 0.75), green);
    add(sheets([...band([[17.4, 11.25], [17.4, 11.95], [17.5, 11.95]], a, b), ...[a, b].map((s) => [spot(s, 17.4, 11.25), spot(s, 19, 11.25), spot(s, 19, 14.4), spot(s, 17.4, 14.4)])]), lambert('#C9CDCF', both));
    const lines = [[spot(a, 17.42, 13.55), spot(b, 17.42, 13.55)]];
    for (let k = 0; k <= 5; k++) { const s = a + ((b - a) * k) / 5; lines.push([spot(s, 17.42, 11.95), spot(s, 17.42, 14.4)]); }
    root.add(tubes(lines, 0.05, lambert('#DDE1E3')));
  }

  // Shops along the walkway under the upper stand in the east.
  const shops = lambert('#FFFFFF', { ...both, map: print(2048, 64, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = ['#23303E', '#C9A66A', '#2B3540', '#8FB5C9'][i % 4]; c.fillRect(i * 128, 0, 128, 64); c.fillStyle = 'rgba(10,14,20,.6)'; c.fillRect(i * 128 + 6, 22, 116, 42); c.fillStyle = '#F2EBD9'; if (i % 4 === 1) { c.font = `700 17px ${FACE}`; c.textAlign = 'center'; c.fillText('매점', i * 128 + 64, 17); } } }) });
  add(strip(H0 + 3, H1 - 3, 21.9, DECK, 10.2, 2), shops);

  // ---- Standing places: a dark frame to every row, in the three middle sections. ----
  const [frames, ends] = [[], []];
  for (const [k, a, b] of SOUTH) {
    if (k < 3 || k > 5) continue;
    for (let r = 0; r < PEN.rows; r++) {
      const [off, y] = [PEN.off + (r + 0.93) * PEN.tread, floorOf(PEN, r)];
      const [p, q] = [a + 0.65, b - 0.65];
      ends.push([p, off - 0.2, y], [q, off - 0.2, y]);
      // A thin upright to every place.
      const n = Math.round((q - p) / 0.52);
      for (let i = 0; i <= n; i++) { const s = p + ((q - p) * i) / n; frames.push([spot(s, off, y), spot(s, off, y + 1.05)]); }
      const joint = cuts(p, q);
      joint.slice(1).forEach((s, i) => { for (const h of [0.42, 0.74, 1.05]) frames.push([spot(joint[i], off, y + h), spot(s, off, y + h)]); });
    }
  }
  // Behind them runs a white rail across the whole stand.
  for (const [, a, b] of SOUTH) rail(a + 0.7, b - 0.7, PEN.rows * PEN.tread + 0.02, KOP.y, 0.95, [0.48], stout);

  const m4 = new THREE.Matrix4();
  const place = (mesh, i, s, off, y, size) => { const p = spot(s, off); mesh.setMatrixAt(i, m4.makeRotationY(turnOf(s)).scale(size).setPosition(p.x, y, p.z)); };
  const stair = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.32), lambert('#C7C8C5'), stairs.length);
  stairs.forEach(([s, off, y, h, w], i) => place(stair, i, s, off, y, V(w, h, 1)));
  stair.receiveShadow = true;
  root.add(stair, tubes(bars, 0.026, lambert('#DDE1E4')), tubes(stout, 0.036, lambert('#EEF1F3')), tubes(frames, 0.021, lambert('#B4B9BA')));
  // The rows end in dark plates, and a white sign on the rail behind names the section.
  const plate = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.42, 0.46).translate(0, 0.36, 0), lambert('#23272E'), ends.length);
  ends.forEach(([s, off, y], i) => place(plate, i, s, off, y, V(1, 1, 1)));
  root.add(plate);
  const label = (text, paper, ink, w = 256, h = 96) => lambert('#FFFFFF', { ...both, map: print(w, h, (c) => { c.fillStyle = paper; c.fillRect(0, 0, w, h); c.fillStyle = ink; c.font = `700 ${h * 0.68}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h * 0.54, w - 16); }) });
  for (const [k, a, b] of SOUTH) add(strip((a + b) / 2 - 0.55, (a + b) / 2 + 0.55, PEN.rows * PEN.tread - 0.04, KOP.y + 0.5, KOP.y + 0.92), label(`S${k}`, '#F4F5F5', '#101C42'));
  // Small green signs show the way out on both sides of the gates in the south.
  const exit = label('나가는 곳', '#12803F', '#FFFFFF');
  for (const g of GATES) if (g.zone === 'S') for (const d of [-1, 1]) { const s = g.at + d * (g.wide / 2 + 0.62); add(strip(s - 0.45, s + 0.45, HIGH.S.off - 0.12, DECK + 1.0, DECK + 1.34), exit); }

  // Tables, their fronts in white and green, white and navy, or dark in the terrace.
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  for (const [tone, face, top] of [['white', '#F1F2EF', '#D9DBDA'], ['green', '#1C6B3A', '#D9DBDA'], ['blue', '#1F66CC', '#D9DBDA'], ['orange', '#E2602A', '#D9DBDA'], ['dark', '#2B2E33', '#5A4A3C']]) {
    const those = desks.filter((d) => d.tone === tone);
    for (const [g, color] of [[box(1, 0.05, 0.42, 0, 0.73, 0), top], [box(1, 0.55, 0.04, 0, 0.42, 0.2), face]]) {
      const mesh = new THREE.InstancedMesh(g, lambert(color), those.length);
      those.forEach((d, i) => place(mesh, i, d.at, d.off - (tone === 'dark' ? 0.25 : 0.12), floorOf(d.tier, d.row), V(d.long, 1, 1)));
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  }

  // Standing places have no seat to sit on: a small folded one at the frame.
  const sitting = seats.filter((s) => !s.bare);
  const standing = seats.filter((s) => s.bare);
  const made = instancedSeats(sitting, root, { seatColor, tint: TINT });
  const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.26, 0.07).translate(0, 0.3, -0.34), lambert('#FFFFFF'), standing.length);
  const tone = new THREE.Color();
  const padColor = (chosen, dark) => { standing.forEach((s, i) => { if (chosen?.has(s)) tone.set(TINT.S); else seatColor(s, i, tone); if (chosen && !chosen.has(s)) tone.multiplyScalar(0.72 * (1 - 0.7 * dark)); pads.setColorAt(i, tone); }); pads.instanceColor.needsUpdate = true; };
  standing.forEach((s, i) => pads.setMatrixAt(i, m4.makeRotationY(s.ry).setPosition(s.x, s.y, s.z)));
  padColor(null, 0);
  root.add(pads);
  let marked = -1;
  let before = null;
  const mark = (seat) => {
    const i = seat?.bare ? standing.indexOf(seat) : -1;
    made.mark(seat?.bare ? null : seat);
    if (i === marked) return;
    if (marked >= 0) pads.setColorAt(marked, before);
    marked = i;
    if (i >= 0) { before ??= new THREE.Color(); pads.getColorAt(i, before); pads.setColorAt(i, tone.set('#FFFFFF')); }
    pads.instanceColor.needsUpdate = true;
  };
  const spotlight = (chosen, dark = 1) => { marked = -1; made.spotlight(chosen, dark); padColor(chosen, dark); };

  const names = sectionLabels(labels, TINT);
  names.children.forEach((s) => { s.userData.back = false; });
  root.add(names);

  // ---- The pitch. ----
  const map = adverts();
  const led = lambert('#FFFFFF', { map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0 });
  root.add(buildBoards([{ x: 39.2, z: 0, ry: -Math.PI / 2, long: 98, repeat: 4 }, { x: 0, z: 58.4, ry: Math.PI, long: 60, repeat: 2.5 }], led, '#1B1D21'));
  // From the visitors' end one sees the pale backs of the boards, with dark posts.
  root.add(buildBoards([{ x: 0, z: -58.2, ry: 0, long: 60, repeat: 2.5 }], led, '#DCCDC7'));
  const posts = [];
  for (let k = 0; k <= 24; k++) posts.push([V(-30 + k * 2.5, 0, -58.27), V(-30 + k * 2.5, 1, -58.27)]);
  root.add(tubes(posts, 0.045, lambert('#1D1B1C')));
  const corners = buildCorners();
  root.add(buildGoals(), corners.group);
  const benches = dugouts(root, { x: -X0 + 0.5, table: -4.7, rows: [
    { z: 12.5, long: 11, seat: '#23272E', bib: '#1C3F86', sign: 'HOME TEAM' },
    { z: -12.5, long: 11, seat: '#23272E', bib: '#C9E265', sign: 'AWAY TEAM' },
  ] });
  // A sign along the edge of each roof; the home side sits nearer its own supporters.
  for (const side of [1, -1]) add(new THREE.PlaneGeometry(11, 0.36).rotateY(Math.PI / 2).translate(-X0 + 2.19, 2.14, side * 12.5), bench(kit, side > 0));
  const board = screens(kit, underRoof);
  root.add(board.group);

  // Roof. The first child is what the page asks when it looks for things in the way.
  const roof = new THREE.Group();
  roof.add(...roofing.covers, ...roofing.frame, ...drapes);
  const { bulbs, glow } = lampHeads(roofing.lamps);
  roof.add(bulbs, glow);
  root.add(roof);

  const fans = crowd(seats, people, {
    pool: POOL,
    light: true,
    queues: [[(s) => s.home, 0.97, 0.3], [(s) => s.away, 0.85, 0.06], [(s) => !s.home && !s.away, 0.97, 0.64]],
    side: (s) => (s.away ? -1 : s.home ? 1 : 0),
    first: (s) => (s.level * 0.5 + Math.abs(s.zone === 'N' || s.zone === 'S' ? s.x : s.z) / 90) * 0.9,
    loyal: [0.88, 0.45, 0.95],
  });
  fans.meshes.forEach((m) => root.add(m));
  const shell = new THREE.Group();
  root.add(shell);
  const outside = buildOutside(shell, { rough });
  root.add(...outside.walls);
  const skin = new Set(roofing.skin);
  shell.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => skin.add(m)); });
  return { root, covers: roofing.covers, stands, seats, roof, glow, bulbs, lamps: roofing.lamps, led, glazed, board, fans, flags: signs, outside: outside.group, detail: (eye) => { made.detail(eye); benches(eye); outside.clear(eye); }, spotlight, mark, names, skin: [...skin], lit: [...outside.lit, front, green], drapes, corners };
}
