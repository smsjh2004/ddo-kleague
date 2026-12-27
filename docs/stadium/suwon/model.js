// 수원월드컵경기장, built from numbers in metres. See ../shape.js for the axes; the pitch runs
// 6.67° west of north, and everything here is measured along it.
//
// Section names, their order and widths, gates and vomitories follow the foundation's map:
// https://suwonworldcup.gg.go.kr/gg_world_cup_schedule/seat
// Rows, seats a row, step heights and tables were counted and read on the seat plans and view
// photos of https://myseatcheck.com (2026). How deep the stands are was measured on an aerial
// photo; heights were worked out from angles in those view photos.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { adverts, buildBoards, buildCorners, buildGoals, markings, ticket } from '../field.js';
import { poolOf } from '../lights.js';
import { concreteMap, coverCloth, crowd, dugouts, fineMap, gateBoxes, handrail, instancedSeats, sectionLabels } from '../parts.js';
import { suwonEntrance } from '../entrance.js';
import { HALF, at, facing, sweep, walk } from './ring.js';
import { buildRoof } from './roof.js';
import { buildOutside } from './outside.js';
import { buildSkyboxes, controlRoom, skyboxSeats } from './skybox.js';
import { E1, E9, NORTH, ROWS, SOUTH, rowsOf } from './plan.js';
import { DECKS, DEEP, buildArms, buildDecks, buildFloors, buildTables, familyBoxes, fence } from './tables.js';

const { lerp } = THREE.MathUtils;
const LOWER = { rows: 22, off: 0, y: 1.3, tread: 0.8, rise: 0.35 };
// The upper east stand is deeper than the other three, the west one lifted over the skyboxes.
const EASTERN = { rows: 31, off: 16.6, y: 11.7, tread: 0.8, rise: 0.55 };
const UPPER = { ...EASTERN, rows: 26 };
const WESTERN = { ...EASTERN, rows: 28, off: 20.4, y: 14.4 };
const upperOf = (zone) => ({ E: EASTERN, W: WESTERN })[zone] ?? UPPER;
// The walkway before the first row of the upper stands hangs over the back of the lower one, so
// that nobody up there sees the seats below. Worked out from the lines of the pitch in the view
// photos of E15, rows 1 to 19 (https://myseatcheck.com), and N9, row 19. It lies a step of 90 cm lower.
const WALK = 3.7;
const DROP = 0.9;
const CURB = 0.2;
const topOf = (tier) => [tier.off + tier.rows * tier.tread, tier.y + tier.rows * tier.rise];
const [LOW_OFF, LOW_Y] = topOf(LOWER);
const [TOP_OFF] = topOf(UPPER);
const BACK = 44.4;
const FACE = '"IBM Plex Sans KR", sans-serif';

const below = walk(8);
const above = walk(31);
// Where east and west end; north and south take what is left of each quarter.
const [EAST, WEST, RAMP] = [61.5, 61.5, 5];
const MAIN = 77.5;
const END = above.quarter - MAIN - 3;
const count = (from, to) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + i * Math.sign(to - from));
// [sections, edges in metres], clockwise seen from above: east runs north to south,
// south east to west, west south to north and north west to east.
const ends = [-(below.quarter - EAST), -34, -17, 0, 17, 34, below.quarter - WEST - RAMP];
const wide = [-MAIN, -60.8, -45.6, -30.7, 30.7, 45.6, 60.8, MAIN];
const seven = Array.from({ length: 8 }, (_, i) => -END + (i * 2 * END) / 7);
const MAP = {
  E: { lower: [count(1, 9), [-EAST, -46.6, -32.6, -19.1, -5.7, 6.5, 20.8, 34.5, 48.5, EAST]], upper: [count(10, 19), Array.from({ length: 11 }, (_, i) => -MAIN + i * MAIN / 5)] },
  S: { lower: [count(6, 1), ends], upper: [count(13, 7), seven] },
  W: { lower: [count(9, 1), [-WEST, -47.3, -33.8, -20, -9.6, 9.6, 20, 33.8, 47.3, WEST]], upper: [count(16, 10), wide] },
  N: { lower: [count(1, 6), ends.map((e) => -e).reverse()], upper: [count(7, 13), seven] },
};
// The control room fills the back of the middle of the upper west stand, and
// the players walk out under the first rows of W5.
const ROOM = { half: 12, row: 22 };
const MOUTH = { half: 1.9, rows: 8, high: 2.75, deep: 12 };

export const POOL = poolOf(...HALF.map((n) => n * 1.12));
export const ZONES = { W: 'W석', E: 'E석', N: 'N석(서포터즈석)', S: 'S석(원정석)' };
export const TINT = { W: '#D9480F', E: '#23833F', N: '#1F62D6', S: '#D9A400' };
const PRICES = { 5: 48000, 4: 34000, 6: 27000, 2: 27000, 3: 27000, 1: 25000, 7: 22000, 8: 22000, 9: 22000, 10: 20000, 11: 20000, 12: 20000, 14: 20000, 15: 20000, 16: 20000 };
// Adults on a weekend or holiday in 2026. Tables are sold whole, so they have no price a seat.
// Nobody lists a price for the upper south stand.
export const priceOf = (s) => {
  if (s.party) return null;
  if (s.zone === 'W') return PRICES[s.section] ?? null;
  if (s.zone === 'E') return s.section === 5 ? 18000 : 16000;
  return s.zone === 'S' && s.level ? null : 17000;
};
const PARTY = { E1: { 2: 52000, 3: 78000, 4: 104000 }, E9: { 4: 100000, 6: 150000 }, WX: { 2: 48000 }, WY: { 2: 48000 }, WT: { 2: 150000 }, WU: { 4: 400000 } };
export const tableOf = (s) => {
  const price = PARTY[s.zone + s.section]?.[s.party];
  return price && `${s.party}인 ${price.toLocaleString()}원`;
};
export const NAMES = { WT: '프리미엄 테이블석', WU: '프리미엄 패밀리박스', WX: '2층 테이블석(N)', WY: '2층 테이블석(S)', W13: '미디어석' };

// A stand seen by its rows: `spot(zone, tier, m, row, along)` is a place `along` metres from the
// point m metres off the middle, and `row` treads up.
function walkRow(zone, tier, m, row, list) {
  const t0 = (tier.y > 5 ? above : below).angle(zone, m);
  const off = tier.off + (row + 0.45) * tier.tread;
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const order = [...list].sort((a, b) => Math.abs(a) - Math.abs(b));
  const found = new Map();
  const reach = { 1: [t0, 0], '-1': [t0, 0] };
  for (const want of order) {
    const way = want < 0 ? -1 : 1;
    let [t, gone] = reach[way];
    while (Math.abs(want) - gone > 1e-6) {
      const step = Math.min(0.5, Math.abs(want) - gone);
      at(t, off, 0, p);
      const speed = at(t + way * 1e-3, off, 0, q).distanceTo(p) / 1e-3;
      t += (way * step) / speed;
      gone += step;
    }
    reach[way] = [t, gone];
    found.set(want, t);
  }
  return list.map((want) => found.get(want));
}
const ROLE = (zone, level) => ({ zone, level, back: Boolean(level), home: zone === 'N' && !level, away: zone === 'S' && !level, open: true });

// The least there is between the last seat of a section and the first of the next.
const AISLE = 0.75;

function seatList() {
  const seats = [];
  const gates = [];
  const tables = [];
  const floors = [];
  const sheet = [];
  const p = new THREE.Vector3();
  const put = (tag, tier, t, row, line, y = tier.y + row * tier.rise) => {
    at(t, tier.off + (row + 0.45) * tier.tread, y, p);
    seats.push({ x: p.x, y, z: p.z, t, ry: facing(t), row, line, along: 0, ...tag });
  };
  for (const [zone, tiers] of Object.entries(MAP)) {
    // Plans run north to south in the east and against the clock elsewhere.
    const way = zone === 'E' ? 1 : -1;
    for (const [tier, [names, edges], { angle }] of [[LOWER, tiers.lower, below], [upperOf(zone), tiers.upper, above]]) {
      const level = tier === LOWER ? 0 : 1;
      const tag = ROLE(zone, level);
      const [end0, end1] = [angle(zone, edges[0]), angle(zone, edges.at(-1))];
      const lines = [];
      names.forEach((section, i) => {
        if (!ROWS[zone + section]) return;
        const [from, to] = [edges[i], edges[i + 1]];
        const rows = rowsOf(zone + section);
        const [mid, corner] = [(from + to) / 2, i === 0 ? -1 : i === names.length - 1 ? 1 : 0];
        // Rows are measured from the middle, and those of a corner from the stairs beside it.
        const main = rows[9].at(-1);
        const pitch = corner ? 0.46 : Math.min(0.5, (to - from - 1.1) / main[1]);
        const last = Math.max(...rows[9].map(([a, n]) => a + n));
        const [anchor, zero] = corner
          ? [corner < 0 ? to - 0.55 : from + 0.55, corner * way > 0 ? main[0] : last]
          : [mid, main[0] + main[1] / 2];
        const place = (c) => way * (c - zero) * pitch;
        const gap = level && rows[0].length > 1 ? place((rows[0][0][0] + rows[0][0][1] + rows[0][1][0]) / 2) : null;
        const door = level && zone !== 'E' && zone !== 'W' && corner ? null : gap;
        if (door !== null) gates.push({ t: walkRow(zone, tier, anchor, 0, [door])[0], tier, row: 0, zone });
        rows.forEach((cells, row) => {
          if (row >= tier.rows) return;
          const list = cells.flatMap(([a, n]) => Array.from({ length: n }, (_, k) => place(a + k + 0.5)))
            .filter((d) => door === null || row > 4 || Math.abs(d - door) > 1.85);
          lines.push({ section, i, anchor, row, list, spots: walkRow(zone, tier, anchor, row, list) });
        });
      });
      // Where a row ends too close to the same row next door, both draw in a little.
      const y = (row) => tier.off + (row + 0.45) * tier.tread;
      for (const a of lines) {
        const b = lines.find((l) => l.i === a.i + 1 && l.row === a.row);
        if (!b) continue;
        const [end, start] = [a.spots.indexOf(Math.max(...a.spots)), b.spots.indexOf(Math.min(...b.spots))];
        const far = at(a.spots[end], y(a.row), 0).distanceTo(at(b.spots[start], y(a.row), 0));
        const short = AISLE - (b.spots[start] > a.spots[end] ? far : -far);
        if (short <= 0) continue;
        for (const [l, k] of [[a, end], [b, start]]) {
          // Its other end stays where it is.
          const edge = l.list[k];
          const still = l.list.reduce((p, d) => (Math.abs(d - edge) > Math.abs(p - edge) ? d : p));
          const less = 1 - short / 2 / Math.abs(edge - still);
          l.list = l.list.map((d) => still + (d - still) * less);
          l.spots = walkRow(zone, tier, l.anchor, l.row, l.list);
        }
      }
      for (const { section, anchor, row, list, spots } of lines) {
        spots.forEach((t, k) => {
          if (t < end0 + 0.004 || t > end1 - 0.004) return;
          if (zone + section === 'N10' && row >= COVERED) {
            const [a, b] = sheet[row] ?? [t, t];
            sheet[row] = [Math.min(a, t), Math.max(b, t)];
            return;
          }
          put({ ...tag, section, along: anchor + list[k] }, tier, t, row, row + 1);
        });
      }
    }
  }
  // One row of tables: [middle, party, colour, seat colour] each, `place` metres a seat, middles
  // measured in metres from m0. Chairs stand on tread `row`, the table on the one before it.
  // Floors run on under gaps narrower than `bridge`.
  const tableRow = (tag, tier, m0, row, line, list, { kind, place, arms = null, bridge = 0.5 }) => {
    const { zone } = tag;
    const y = tier.y + row * tier.rise;
    const front = tier.off + (row - 1) * tier.tread;
    const spans = [];
    for (const [middle, party, colour, paint] of [...list].sort((a, b) => a[0] - b[0])) {
      const chairs = Array.from({ length: party }, (_, k) => middle + (k - (party - 1) / 2) * place);
      walkRow(zone, tier, m0, row, chairs).forEach((t) => put({ ...tag, party, paint, arms }, tier, t, row, line));
      const long = party * place;
      const [t, a, b] = walkRow(zone, tier, m0, row - 0.8, [middle, middle - long / 2 - 0.06, middle + long / 2 + 0.06]);
      tables.push({ kind, at: at(t, front + 0.05 + DEEP[kind] / 2, y), ry: facing(t), long: long - 0.03, colour });
      const last = spans.at(-1);
      if (last && middle - long / 2 - last.end < bridge) Object.assign(last, { end: middle + long / 2, t1: b });
      else spans.push({ end: middle + long / 2, t0: a, t1: b });
    }
    spans.forEach(({ t0, t1 }) => floors.push({ t0, t1, off: front, y, tread: tier.tread, drop: 2 * tier.rise }));
  };
  const west = ROLE('W', 0);
  // W5: the premium seats, tables down both sides and six boxes for families at the back.
  for (let line = 4; line <= 13; line++) {
    const list = Array.from({ length: 22 }, (_, k) => (10.5 - k) * 0.485).filter((_, k) => line > 8 || k < 7 || k > 14);
    walkRow('W', LOWER, 0, line - 1, list).forEach((t, k) => put({ ...west, section: 5, along: list[k] }, LOWER, t, line - 1, line));
  }
  for (let line = 4; line <= 20; line += 2) tableRow({ ...west, section: 'T' }, LOWER, 0, line - 1, line, [8.95, 7.7, -7.7, -8.95].map((m) => [m, 2, '#1F56B8', '#2A3F8C']), { kind: 'frame', place: 0.6, arms: '#20242C' });
  for (const [row, line, lift] of [[14, 1, 0.45], [15.1, 2, 0.5]]) {
    const list = Array.from({ length: 12 }, (_, k) => (2.5 - Math.floor(k / 2)) * 1.78 + (k % 2 ? -0.33 : 0.33));
    walkRow('W', LOWER, 0, row, list).forEach((t) => put({ ...west, section: 'U', party: 4, paint: C.navy }, LOWER, t, row, line, LOWER.y + row * LOWER.rise + lift));
  }
  // The tables of the upper west stand, two treads a row.
  const high = ROLE('W', 1);
  const seven = [0, 1.95, 3.9, 6.6, 8.55, 10.5, 12.45].map((x) => x + 0.95);
  // Those to the south start behind their gate.
  for (const [section, rows, start, skip] of [['X', NORTH, 29.7, 0], ['Y', SOUTH, -15.6, 2]]) rows.forEach((row, i) => tableRow({ ...high, section }, WESTERN, start, 2 * (i + skip) + 1, i + 1, row.map((k) => [-seven[k], 2, '#2F70C8', C.navy]), { kind: 'cloth', place: 0.9 }));
  // The press sits between them, and behind the tables of the south side.
  const press = { ...high, section: 13, open: false };
  for (let i = 2; i < 11; i++) {
    for (const [from, n, colour] of [[-1.4, 6, '#2F70C8'], [12.6, 6, i > 7 ? '#2F70C8' : '#DDE5EE']]) tableRow(press, WESTERN, from, 2 * i + 1, i + 1, Array.from({ length: n }, (_, k) => [-0.95 - k * 1.9, 2, colour, C.navy]), { kind: 'cloth', place: 0.94 });
    if (i > 6) tableRow(press, WESTERN, -15.6, 2 * i + 1, i + 1, (i === 10 ? [3, 4, 5] : [0, 1, 2, 3, 4, 5, 6]).map((k) => [-seven[k], 2, '#2F70C8', C.navy]), { kind: 'cloth', place: 0.9 });
  }
  for (const m of [-22.4, -7, 7, 22.4]) gates.push({ t: above.angle('W', m), tier: WESTERN, row: 0, zone: 'W' });
  // E1 has tables for two, three and four, E9 decks of wood.
  const hue = { B: ['#1F56C4', C.royal], R: ['#D8232E', '#C9242C'], W: ['#F4F5F6', '#E4E7E9'] };
  const east = ROLE('E', 0);
  // Real tables have 0.57 metres a seat; the front rows of the corner leave room for 0.51.
  E1.forEach((row, i) => tableRow({ ...east, section: 1 }, LOWER, -47.2, 2 * i + 1, i + 1, row.map(([a, n, c = 'W']) => [-(29 - a - n / 2) * 0.51, n, ...hue[c]]), { kind: 'box', place: 0.51, arms: '#8397A6', bridge: 1.1 }));
  E9.forEach((row, i) => row.forEach(([a, n]) => {
    const m = 49.1 + (a + n / 2) * 0.46;
    const list = Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * 0.46);
    const deck = DECKS[i];
    walkRow('E', LOWER, m, deck.row, list).forEach((t) => put({ ...east, section: 9, party: n, paint: '#23262B' }, LOWER, t, deck.row, i + 1, deck.y));
    const t = below.angle('E', m);
    tables.push({ at: at(t, (deck.row + 0.45) * LOWER.tread - 0.68, deck.y), ry: facing(t), long: n * 0.46 - 0.2, colour: '#8A6547', kind: 'wood' });
  }));
  seats.push(...skyboxSeats());

  // One name over the middle of every section; the boxes in a row share two.
  const groups = new Map();
  seats.forEach((s) => { const key = s.zone + s.section; if (!s.sky || 'DO'.includes(s.section)) groups.set(key, [...(groups.get(key) ?? []), s]); });
  const labels = [...groups].filter(([key]) => key !== 'WT' && key !== 'W13').map(([key, list]) => {
    const row = list.reduce((sum, s) => sum + s.row, 0) / list.length;
    const near = list.reduce((a, b) => (Math.abs(b.row - row) < Math.abs(a.row - row) ? b : a));
    const line = list.filter((s) => s.row === near.row);
    const middle = line[line.length >> 1];
    const text = middle.sky ? '스카이박스' : { WU: '패밀리박스', WX: '테이블석', WY: '테이블석' }[key] ?? key;
    return { text, zone: middle.zone, section: middle.section, at: new THREE.Vector3(middle.x, middle.y + 2.3, middle.z) };
  });
  // Upstairs the first row has the rail before it, and rows 2, 3, 6 and 7 the rails of the way in
  // where they pass it (https://myseatcheck.com lists them so).
  for (const s of seats) {
    if (!s.level || s.party || s.line > 7) continue;
    const near = () => gates.some((g) => g.zone === s.zone && at(g.t, g.tier.off + (s.row + 0.45) * g.tier.tread, 0, p).distanceTo(new THREE.Vector3(s.x, 0, s.z)) < 2.8);
    s.veiled = s.line === 1 || ([2, 3, 6, 7].includes(s.line) && near());
  }
  return { seats, gates, labels, tables, floors, sheet };
}

// The seats make one big picture of waves, read off a plan of the colours and photos.
const C = { navy: '#22376F', deep: '#1D4FA8', royal: '#2450BE', azure: '#2B83DC', blue: '#2E74C9', light: '#79B4DF', white: '#D9E6EC', mint: '#A5D8CE', green: '#58BC3A', lime: '#B9CC3C', yellow: '#F2C62F', orange: '#EE8B25', red: '#CB4A2C', wine: '#8C2B38' };
// West: 'a>b' turns from a into b on the way north. Lower north: two blues, mixed.
const PAINT = {
  W: { 1: 'yellow>orange', 2: 'green>yellow', 3: 'green>green', 4: 'royal>royal', 5: 'azure>azure', 6: 'royal>royal', 7: 'royal>royal', 8: 'royal>royal', 9: 'royal>royal', 10: 'yellow>orange', 11: 'green>yellow', 12: 'green>green', 14: 'azure>azure', 15: 'azure>azure', 16: 'azure>azure' },
};
// Elsewhere flames of colour run along a whole stand, here from its north or west end on.
const FLAMES = {
  E1: 'navy navy blue light navy blue blue light mint light green yellow lime yellow blue red yellow orange red yellow red orange yellow orange',
  E0: 'navy blue light navy blue light light green yellow lime yellow orange yellow green yellow orange red yellow orange orange',
  N0: 'deep blue deep light deep blue light deep blue deep light blue deep',
  N1: 'orange yellow yellow blue deep blue navy blue blue light blue light white light light deep blue light navy blue navy',
  S0: 'navy deep navy deep blue deep navy light deep green light yellow orange yellow orange red',
  S1: 'blue light blue deep blue white light blue deep light green light blue light mint light yellow orange yellow red orange',
};
for (const key of Object.keys(FLAMES)) FLAMES[key] = FLAMES[key].split(' ');
function seatColor(s, i, color) {
  const n = Math.sin(i * 12.9898) * 43758.5453;
  const r = n - Math.floor(n);
  // The seats of the skyboxes are wine red to the south and in the last two boxes, blue between.
  if (s.sky) return color.set('JKLMNOP'.includes(s.section) ? C.royal : C.wine).multiplyScalar(0.95 + r * 0.1);
  if (s.paint) return color.set(s.paint).multiplyScalar(0.96 + r * 0.08);
  const depth = s.row / (s.level ? upperOf(s.zone).rows : LOWER.rows);
  const shade = (0.94 + ((r * 7) % 1) * 0.12) * (1 - 0.22 * depth);
  if (s.zone === 'W') {
    const [a, b] = PAINT.W[s.section].split('>');
    const [names, edges] = MAP.W[s.level ? 'upper' : 'lower'];
    const k = names.indexOf(s.section);
    const share = (s.along - edges[k]) / (edges[k + 1] - edges[k]);
    return color.set(C[share + (r - 0.5) * 0.45 - (depth - 0.5) * 0.35 > 0.55 ? b : a]).multiplyScalar(shade);
  }
  const flames = FLAMES[s.zone + s.level];
  const half = s.zone === 'E' ? (s.level ? MAIN : EAST) : s.level ? END : below.quarter - EAST;
  const m = s.zone === 'S' ? -s.along : s.along;
  // Seats are painted three or four in a row, so the edges come out in little steps.
  const block = Math.sin((Math.floor(m * 0.7) * 57 + s.row * 131) * 12.9898) * 43758.5453;
  const loose = block - Math.floor(block) - 0.5;
  const drift = m + 7 * Math.sin(m * 0.07 + s.row * 0.21) + s.row * 0.75 * Math.cos(m * 0.05) + 3 * Math.sin(m * 0.31 - s.row * 0.42) + loose * 5;
  const step = THREE.MathUtils.clamp(((drift + half) / (2 * half)) * flames.length, 0, flames.length - 1);
  return color.set(C[flames[Math.floor(step)]]).multiplyScalar(shade);
}

const steps = (tier, from = 0, to = tier.rows) => () => {
  const pts = [[tier.off + from * tier.tread, tier.y + from * tier.rise, 0.95]];
  for (let r = from; r < to; r++) {
    pts.push([tier.off + (r + 1) * tier.tread, tier.y + r * tier.rise, 0.5]);
    pts.push([tier.off + (r + 1) * tier.tread, tier.y + (r + 1) * tier.rise, 0.95]);
  }
  return pts;
};
// A wall across a stand at one angle, between two lines of [off, y].
function crossWall(t, low, high) {
  const tri = [];
  for (let i = 1; i < low.length; i++) {
    const [a, b, c, d] = [low[i - 1], low[i], high[i], high[i - 1]].map(([off, y]) => at(t, off, y));
    tri.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry().setFromPoints(tri);
  g.computeVertexNormals();
  return g;
}

// 114 by 77 metres of grass in a blue apron, painted at 14 px per metre.
const FLOOR = [100, 142];
function groundPicture() {
  const [W, H] = FLOOR;
  return canvas(W * 14, H * 14, (c) => {
    c.scale(14, 14);
    c.translate(W / 2, H / 2);
    c.fillStyle = '#2C5C9E';
    c.fillRect(-W / 2, -H / 2, W, H);
    c.fillStyle = 'rgba(10,25,60,.06)';
    for (let i = 0; i < 2500; i++) c.fillRect((Math.random() - 0.5) * W, (Math.random() - 0.5) * H, 1.2, 0.5);
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#2F6E2A' : '#418036'; c.fillRect(-38.5, -57 + i * 9.5, 77, 9.55); }
    c.fillStyle = 'rgba(20,60,10,.05)';
    for (let i = 0; i < 9000; i++) c.fillRect(Math.random() * 77 - 38.5, Math.random() * 114 - 57, 0.35, 0.9);
    markings(c);
  });
}

// The players' way out under the first rows of W5, and the blue awning in front of it.
function tunnel(root) {
  const group = new THREE.Group();
  const { half, high, deep } = MOUTH;
  const add = (g, material, cast = false) => { const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
  const wall = new THREE.MeshLambertMaterial({ color: '#A9ACAB', side: THREE.DoubleSide });
  const top = LOWER.y + MOUTH.rows * LOWER.rise;
  const [cover, rails] = [high + 0.2, []];
  for (const s of [-1, 1]) {
    // Its walls follow the rows beside it.
    const side = new THREE.Shape([[0, 0], [0, cover], [MOUTH.rows * LOWER.tread - 2.8, cover], [MOUTH.rows * LOWER.tread, top + 0.1], [MOUTH.rows * LOWER.tread, 0]].map(([z, y]) => new THREE.Vector2(z, y)));
    add(new THREE.ExtrudeGeometry(side, { depth: 0.25, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * (half + 0.2) - 0.125, 0, 0), wall, true);
    add(new THREE.PlaneGeometry(deep, high).rotateY((s * -Math.PI) / 2).translate(s * half, high / 2, -deep / 2), new THREE.MeshBasicMaterial({ color: '#1A2C52' }));
  }
  add(new THREE.BoxGeometry(2 * half + 0.6, 0.2, MOUTH.rows * LOWER.tread).translate(0, high + 0.1, (-MOUTH.rows * LOWER.tread) / 2), wall, true);
  add(new THREE.PlaneGeometry(2 * half + 0.6, top - high).translate(0, (top + high) / 2, 0.05 - MOUTH.rows * LOWER.tread), wall);
  // Rails round the hole.
  const edge = [[0, cover], [-(MOUTH.rows * LOWER.tread - 2.8), cover], [-MOUTH.rows * LOWER.tread, top + 0.1]];
  for (const s of [-1, 1]) {
    const line = (i, h) => new THREE.Vector3(s * (half + 0.2), edge[i][1] + h, edge[i][0]);
    for (const h of [0.35, 0.7]) rails.push([line(0, h), line(1, h)], [line(1, h), line(2, h)]);
    for (const i of [0, 1, 2]) rails.push([line(i, 0), line(i, 0.7)]);
  }
  const rear = -MOUTH.rows * LOWER.tread;
  for (const h of [0.35, 0.7]) rails.push([new THREE.Vector3(-half - 0.2, top + 0.1 + h, rear), new THREE.Vector3(half + 0.2, top + 0.1 + h, rear)]);
  group.add(tubes(rails, 0.03, new THREE.MeshLambertMaterial({ color: '#D5DADD' })));
  add(new THREE.PlaneGeometry(2 * half, deep).rotateX(Math.PI / 2).translate(0, high, -deep / 2), new THREE.MeshBasicMaterial({ color: '#2A313C' }));
  add(new THREE.PlaneGeometry(2 * half, deep).rotateX(-Math.PI / 2).translate(0, 0.03, -deep / 2), new THREE.MeshLambertMaterial({ color: '#254C86' }));
  const back = canvas(512, 256, (c) => {
    c.fillStyle = '#28364F';
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#FFF1CF';
    for (const x of [142, 264]) c.fillRect(x, 40, 106, 216);
  });
  add(new THREE.PlaneGeometry(2 * half, high).translate(0, high / 2, -deep), new THREE.MeshBasicMaterial({ map: back, color: '#8E9196' }));
  group.add(suwonEntrance(4.7));
  at(Math.PI, 0, 0, group.position);
  group.rotation.y = facing(Math.PI);
  root.add(group);
}

// One board behind the last row of each end, on posts.
function scoreboards() {
  const group = new THREE.Group();
  const el = document.createElement('canvas');
  [el.width, el.height] = [1024, 400];
  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const sides = [Math.PI / 2, 1.5 * Math.PI].map((t) => {
    const screen = new THREE.MeshBasicMaterial({ map, toneMapped: false });
    const [frame, plate, post] = ['#20262F', '#C9CED2', '#8F969C'].map((color) => new THREE.MeshLambertMaterial({ color }));
    const board = new THREE.Group();
    const put = (g, m, x, y, z) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = true; board.add(mesh); };
    put(new THREE.BoxGeometry(19.6, 8, 1.4), frame, 0, 0, 0);
    put(new THREE.BoxGeometry(20.6, 8.8, 1.8), plate, 0, 0, -1.3);
    put(new THREE.PlaneGeometry(18.6, 7.27), screen, 0, 0, 0.72);
    for (const x of [-8, -3, 3, 8]) put(new THREE.BoxGeometry(0.5, 4, 0.5), post, x, -5.4, -1.2);
    at(t, TOP_OFF - 2.4, UPPER.y + 21 * UPPER.rise + 5.6, board.position);
    board.rotation.y = facing(t);
    group.add(board);
    return { z: board.position.z, materials: [screen, frame, plate, post] };
  });
  // Seen from behind, a board would stand in the way of the pitch. It keeps its shadow.
  const watch = (eye) => sides.forEach(({ z, materials }) => {
    const seen = eye.length() > 330 || eye.z / Math.sign(z) < Math.abs(z);
    materials.forEach((m) => { m.colorWrite = m.depthWrite = seen; });
  });
  const show = () => {
    const c = el.getContext('2d');
    c.fillStyle = '#0A0E16';
    c.fillRect(0, 0, 1024, 400);
    c.fillStyle = '#FFFFFF';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 116px ${FACE}`;
    c.fillText('수원월드컵경기장', 512, 208, 940);
    map.needsUpdate = true;
  };
  return { group, show, watch };
}

// The last ten rows of N10 lie under a cloth, so nobody sits there.
const COVERED = 10;
function banner(group, edges, kit) {
  const cloth = coverCloth(1600, 840, kit, '#FFFFFF', (c) => {
    ticket(c, 800, 250, 330, '#FFFFFF', kit);
    c.fillStyle = '#FFFFFF';
    c.font = `700 330px ${FACE}`;
    c.fillText('또직관', 800, 575);
  });
  const g = new THREE.PlaneGeometry(1, 1, 24, 40);
  const [v, uv] = [g.attributes.position, g.attributes.uv];
  for (let i = 0; i < v.count; i++) {
    const [x, y] = [uv.getX(i), uv.getY(i)];
    const row = lerp(COVERED, 19.4, y);
    // Its sides run straight from the first covered row to the last.
    const [a, b] = [edges[COVERED], edges.at(-1)].map(([t0, t1]) => lerp(t0, t1, x));
    const sag = 0.05 * Math.sin(row * Math.PI) ** 2 + 0.03 * Math.sin(x * 9 + row) * Math.sin(x * Math.PI);
    const p = at(lerp(a, b, y), UPPER.off + (row + 0.5) * UPPER.tread, UPPER.y + row * UPPER.rise + 1.02 - sag);
    v.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, cloth);
  mesh.receiveShadow = true;
  group.add(mesh);
}

export function buildStadium({ people, rough, kit }) {
  const root = new THREE.Group();
  const both = { side: THREE.DoubleSide };
  const treads = new THREE.MeshLambertMaterial({ color: '#B9BAB6', map: concreteMap(), vertexColors: true, ...both });
  const concrete = new THREE.MeshLambertMaterial({ color: '#A9ABAC', ...both });
  const pale = new THREE.MeshLambertMaterial({ color: '#DDE0E1', ...both });
  const shade = new THREE.MeshLambertMaterial({ color: '#4B5057', emissive: '#15181D', ...both });
  const dark = new THREE.MeshBasicMaterial({ color: '#12151B', ...both });
  const add = (g, material, cast = false) => {
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const M = { metres: true };

  // The floor ends at the front wall.
  const rim = Array.from({ length: 240 }, (_, i) => { const p = at((i / 240) * 2 * Math.PI, 0.1); return new THREE.Vector2(p.x, p.z); });
  const floor = new THREE.ShapeGeometry(new THREE.Shape(rim.map((p) => new THREE.Vector2(p.x, -p.y))));
  const flat = floor.attributes;
  for (let i = 0; i < flat.uv.count; i++) flat.uv.setXY(i, flat.position.getX(i) / FLOOR[0] + 0.5, flat.position.getY(i) / FLOOR[1] + 0.5);
  const fine = fineMap();
  const turf = new THREE.MeshLambertMaterial({ map: groundPicture() });
  turf.onBeforeCompile = (shader) => {
    shader.uniforms.fine = { value: fine };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D fine;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.55 + 0.9 * texture2D(fine, vMapUv * vec2(33.0, 47.0)).r;');
  };
  add(floor.rotateX(-Math.PI / 2), turf).position.y = 0.01;

  // ---- Lower tier: one ring, cut by the two ramps in the west corners ----
  const stands = [];
  const bars = [];
  const angle = (zone, m) => below.angle(zone, m);
  const gap = below.quarter - WEST;
  const ramps = [[angle('S', gap - RAMP), angle('S', gap)], [angle('W', WEST), angle('W', WEST + RAMP)]];
  const parts = [[ramps[1][1] - 2 * Math.PI, ramps[0][0], 190], [ramps[0][1], Math.PI, 40], [Math.PI, ramps[1][0], 40]];
  const slit = Math.abs(at(Math.PI + 0.05, 0).z) / 0.05;
  const cut = MOUTH.half / slit;
  parts.forEach(([t0, t1, n], i) => {
    const [a, z] = [i === 2 ? Math.PI + cut : t0, i === 1 ? Math.PI - cut : t1];
    add(sweep(() => [[-0.05, 0], [-0.05, LOWER.y + CURB], [0.15, LOWER.y + CURB], [0.15, LOWER.y]], a, z, n, M), concrete);
    stands.push(add(sweep(steps(LOWER, 0, MOUTH.rows), a, z, n, M), treads), add(sweep(steps(LOWER, MOUTH.rows), t0, t1, n, M), treads));
    root.add(fence({ at, sweep }, bars, a, z, 0.05, LOWER.y + CURB, 0.8));
  });
  const rows = [...Array(LOWER.rows + 1).keys()];
  const bank = rows.map((r) => [LOWER.off + r * LOWER.tread, LOWER.y + r * LOWER.rise + CURB]);
  for (const [t0, t1] of ramps) {
    for (const t of [t0, t1]) add(crossWall(t, bank.map(([off]) => [off, 0]), bank.map(([off, y]) => [off, y + 0.9])), concrete, true);
    add(sweep(() => [[-0.1, 0.02], [LOW_OFF, 0.02], [30, 0.6]], t0, t1, 6), shade);
    add(sweep(() => [[30, 0], [30, LOW_Y]], t0, t1, 6), dark);
    for (const t of [t0, t1]) add(crossWall(t, [[LOW_OFF, 0], [30, 0]], [[LOW_OFF, LOW_Y], [30, LOW_Y]]), shade);
  }
  // ---- The walkway behind it, and what lies under the upper stands ----
  const FULL = [0, 2 * Math.PI];
  add(sweep(() => [[LOW_OFF, LOW_Y - LOWER.rise], [LOW_OFF, LOW_Y], [BACK, LOW_Y]], ...FULL, 260, M), concrete);
  handrail({ at: (t, off, y) => at(t, off + LOW_OFF, y) }, bars, ...FULL, LOW_Y);
  add(sweep(() => [[LOW_OFF, LOW_Y - 0.6], [30, LOW_Y - 0.6]], ...FULL, 160), shade);
  const shops = canvas(1024, 128, (c) => {
    c.fillStyle = '#767D84';
    c.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = ['#2B3542', '#39505A', '#22303F', '#4B5C6B'][i % 4];
      c.fillRect(i * 128 + 8, 26, i % 3 === 2 ? 54 : 110, 102);
      if (i % 3 !== 1) continue;
      c.fillStyle = 'rgba(255,240,205,.8)';
      c.fillRect(i * 128 + 14, 34, 98, 22);
    }
  });
  shops.wrapS = THREE.RepeatWrapping;
  shops.repeat.set(24, 1);
  const glazed = new THREE.MeshLambertMaterial({ map: shops, ...both, emissive: '#FFDFA8', emissiveMap: shops, emissiveIntensity: 0 });
  add(sweep(() => [[27, LOW_Y], [27, LOW_Y + 6]], ...FULL, 200), glazed);
  // Pale walls close the space behind the rows of the lower east stand, but for the stairs.
  const [, sides] = MAP.E.lower;
  for (let i = 1; i < 8; i++) {
    const [t0, t1] = [below.angle('E', sides[i] + 0.7), below.angle('E', sides[i + 1] - 0.7)];
    if (i !== 4) add(sweep(() => [[16.9, LOW_Y - 1.2], [16.9, EASTERN.y - DROP - 0.3]], t0, t1, 8), pale);
  }
  // ---- Upper tier: four stands ----
  const band = new THREE.MeshLambertMaterial({ color: '#1F4FB0', ...both });
  const under = (off, tier = UPPER) => (off < tier.off + 1 ? tier.y - DROP - 0.25 : tier.y - 1.5 + ((off - tier.off) / tier.tread) * tier.rise);
  for (const zone of ['E', 'S', 'W', 'N']) {
    const tier = upperOf(zone);
    const [topOff, topY] = topOf(tier);
    const half = zone === 'E' || zone === 'W' ? MAIN : END;
    const [t0, t1] = [above.angle(zone, -half), above.angle(zone, half)];
    stands.push(add(sweep(steps(tier), t0, t1, 90, M), treads));
    const lip = tier.off - WALK;
    const floor = tier.y - DROP;
    const [kerb, soffit] = [floor + 0.2, floor - 0.25];
    add(sweep(() => [[tier.off + 1, soffit], [lip, soffit], [lip, kerb], [lip + 0.2, kerb], [lip + 0.2, floor]], t0, t1, 80), zone === 'W' ? pale : band, true);
    add(sweep(() => [[lip + 0.2, floor], [tier.off, floor], [tier.off, tier.y]], t0, t1, 80, M), concrete, true);
    add(sweep(() => [[tier.off + 1, soffit], [topOff + 1.4, under(topOff + 1.4, tier)], [topOff + 1.4, topY + 1.1], [topOff + 1.2, topY + 1.1], [topOff + 1.2, topY], [topOff, topY]], t0, t1, 80, M), concrete, true);
    root.add(fence({ at, sweep }, bars, t0, t1, lip + 0.1, kerb, 1.2));
    const line = [...Array(tier.rows + 1).keys()].map((r) => tier.off + r * tier.tread);
    for (const t of [t0, t1]) add(crossWall(t, [[lip, soffit], [tier.off, soffit]], [[lip, kerb + 1.2], [tier.off, kerb + 1.2]]), concrete, true);
    for (const t of [t0, t1]) add(crossWall(t, line.map((off) => [off, under(off, tier)]), line.map((off, r) => [off, tier.y + r * tier.rise + 1])), concrete, true);
  }
  const inside = buildSkyboxes(root, bars);
  root.add(tubes(bars, 0.03, new THREE.MeshLambertMaterial({ color: '#A3A8AD' })));
  const [westOff, westY] = topOf(WESTERN);
  const [roomOff, roomY] = [WESTERN.off + ROOM.row * WESTERN.tread, WESTERN.y + ROOM.row * WESTERN.rise];
  const control = controlRoom({ off: roomOff, y: roomY, half: ROOM.half, deep: westOff - roomOff + 1.2, high: westY - roomY + 1.8 });
  root.add(control.group);

  // ---- Seats, people and what else stands inside ----
  const { seats, gates, labels, tables, floors, sheet } = seatList();
  buildTables(root, tables);
  buildFloors(root, floors, treads.map);
  buildArms(root, seats.filter((s) => s.arms));
  buildDecks(root, below.angle('E', 48.8), below.angle('E', EAST), LOWER);
  familyBoxes(root, LOWER);
  const { detail: fit, spotlight, mark } = instancedSeats(seats, root, { seatColor, tint: TINT });
  const names = sectionLabels(labels, TINT);
  root.add(names);
  // The gates open on the walkway, and rails stand on their roofs.
  gates.forEach((g) => { g.tier = { ...g.tier, y: g.tier.y - DROP }; });
  const tops = [];
  for (const { t, tier } of gates) {
    const turn = new THREE.Group();
    at(t, tier.off, tier.y + 2.12, turn.position);
    turn.rotation.y = facing(t);
    turn.updateMatrixWorld();
    const p = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(turn.matrixWorld);
    const back = -5 * tier.tread;
    const corners = [[-1.6, back], [-1.6, -0.1], [1.6, -0.1], [1.6, back]];
    corners.forEach(([x, z], i) => {
      tops.push([p(x, 0, z), p(x, 0.9, z)]);
      if (i) for (const h of [0.45, 0.9]) tops.push([p(corners[i - 1][0], h, corners[i - 1][1]), p(x, h, z)]);
    });
  }
  root.add(tubes(tops, 0.028, new THREE.MeshLambertMaterial({ color: '#C4CBD0' })));
  gateBoxes(gates, root, { at, facing }, { N: '#C3C8CA', S: '#C3C8CA', W: '#C3C8CA', E: '#C3C8CA' });
  const corners = buildCorners();
  root.add(buildGoals(), corners.group);
  banner(root, sheet, kit);
  tunnel(root);
  const benches = dugouts(root, { x: -42, table: -3.3, rows: [
    { z: -8.6, long: 8, seat: '#23438F', bib: '#1D4FA8', sign: 'SUWON' },
    { z: 8.6, long: 8, seat: '#23438F', bib: '#C9E265', sign: 'AWAY' },
    { z: 3.4, long: 2, seat: '#23438F', bib: '#20242C', sign: '' },
  ] });
  const strip = adverts();
  const led = new THREE.MeshLambertMaterial({ map: strip, emissive: '#FFFFFF', emissiveMap: strip, emissiveIntensity: 0 });
  const boards = buildBoards([
    { x: 38.6, z: 0, ry: -Math.PI / 2, long: 96, repeat: 4 },
    ...[-1, 1].map((s) => ({ x: 0, z: s * 57.4, ry: s > 0 ? Math.PI : 0, long: 72, repeat: 3 })),
  ], led);
  // Their backs are black.
  boards.traverse((o) => { if (o.geometry?.type === 'BoxGeometry') o.material.color.set('#1D2025'); });
  root.add(boards);
  const board = scoreboards();
  root.add(board.group);
  const { roof, covers: sheets, lamps, bulbs, glow, silver } = buildRoof({ W: topOf(WESTERN), E: topOf(EASTERN) });
  root.add(roof);

  // The sections of the price table fill first; the rest of the upper stands take a few.
  const main = (s) => s.open && (s.zone === 'W' ? !(s.section > 13) : s.zone === 'E' && !s.level);
  const more = (s) => s.open && s.level && !(s.zone === 'W' && !(s.section > 13));
  const fans = crowd(seats, people, {
    pool: POOL,
    light: true,
    full: true,
    queues: [[(s) => s.home, 0.97, 0.22], [(s) => s.away, 0.85, 0.12], [main, 0.97, 0.6], [more, 0.5, 0.06], [(s) => s.sky, 0.8, 0.01]],
    side: (s) => (s.zone === 'S' ? -1 : s.zone === 'N' ? 1 : 0),
    first: (s) => (s.away ? Math.abs(s.x) / 60 : Math.abs(s.z) / 80 + s.level * 0.3) * 0.9,
    loyal: [0.86, 0.5, 0.94],
  });
  fans.meshes.forEach((m) => root.add(m));

  const shell = new THREE.Group();
  root.add(shell);
  const outside = buildOutside(shell, { rough, at, facing, sweep, back: BACK, under });
  const skin = new Set(silver);
  shell.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => skin.add(m)); });
  return { root, covers: sheets, stands, seats, roof, glow, bulbs, lamps, led, glazed, board, fans, flags: outside.flags, outside: outside.group, detail: (eye) => { fit(eye); benches(eye); board.watch(eye); }, spotlight, mark, names, skin: [...skin], lit: [...outside.lit, ...inside, ...control.lit], corners };
}
