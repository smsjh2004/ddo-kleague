// Sections, rows, seats and prices of 인천축구전용경기장. Sections and prices are those of the
// club's own chart for 2026 (https://www.incheonutd.com/ticket/ticket_intro.php). Rows were
// counted and widths measured on photos; the number of seats in a row follows from the width.
import * as THREE from '../three.js';
import { along, MID, reach, spot, turnOf } from './ring.js';

export const CELL = 0.49;
const AISLE = 1.2;
const step = (rows, off, y, tread, rise) => ({ rows, off, y, tread, rise });
export const floorOf = (tier, row) => tier.y + row * tier.rise;
export const LOW = { E: step(20, 0, 1.1, 0.8, 0.355), N: step(20, 0, 1.1, 0.8, 0.33), W: step(17, 0, 1.1, 0.8, 0.39) };
// The south is one steep stand: ten rows with a bar each, eight more up to the gates, and
// twenty behind them.
export const PEN = step(10, 0, 1, 0.8, 0.33);
export const KOP = step(8, 8, 4.3, 0.8, 0.47);
export const HIGH = { S: step(20, 15.2, 8.55, 0.8, 0.5), E: step(15, 18, 10.9, 0.8, 0.6), W: step(10, 18, 15, 0.8, 0.6) };
// Rows of tables, and the corners: a deep step to a row.
export const SOLO = step(6, 0.6, 1.1, 2.4, 1.065);
export const CORNER = step(10, 0, 1.1, 1.6, 0.71);
export const SOFA = step(6, 0.8, 1.1, 2.3, 1.1);
// The walkway behind the lower stands is level with the square outside.
export const DECK = 8.2;

// The ends of the long stands in the corners, and of the stand behind the south goal.
const [LONG_END, SHORT_END] = [52.9, 32.1];
const PITCH = 13.5;
const [e, s, w, n] = [MID.E, MID.S, MID.W, MID.N];
// [name, from, to] along the front line, clockwise.
export const EAST = [3, 4, 5, 6, 7, 8].map((k, i) => [k, e + (i - 3) * PITCH, e + (i - 2) * PITCH]);
export const EAST_HIGH = Array.from({ length: 9 }, (_, i) => [11 + i, i ? e + (i - 4.5) * PITCH : e - LONG_END, i < 8 ? e + (i - 3.5) * PITCH : e + LONG_END]);
const GOAL = [-SHORT_END, -19.7, -6.24, 6.24, 19.7, SHORT_END];
export const SOUTH = [2, 3, 4, 5, 6].map((k, i) => [k, s + GOAL[i], s + GOAL[i + 1]]);
const DUG = [5, 11.9, 19.75, 31.7, 43.6, LONG_END];
export const WEST = [
  [2, w - DUG[5], w - DUG[4]], [3, w - DUG[4], w - DUG[3]], [4, w - DUG[3], w - DUG[2]], [5, w - DUG[2], w - DUG[1]],
  ['1V', w - DUG[1], w - DUG[0]], ['2V', w - DUG[0], w + DUG[0]], ['3V', w + DUG[0], w + DUG[1]],
  [6, w + DUG[1], w + DUG[2]], [7, w + DUG[2], w + DUG[3]], [8, w + DUG[3], w + DUG[4]], [9, w + DUG[4], w + DUG[5]], [10, w + LONG_END, w + LONG_END + 5.6],
];
const TOP = [9, 18.5, 33, 47, LONG_END];
export const WEST_HIGH = [
  ...[3, 2, 1, 0].map((i, k) => [11 + k, w - TOP[i + 1], w - TOP[i]]), ...[0, 1, 2, 3].map((i, k) => [15 + k, w + TOP[i], w + TOP[i + 1]]),
];
export const PRESS = [w - TOP[0], w + TOP[0]];
const AWAY = 11.7;
export const NORTH = [[1, w + LONG_END + 5.6, n - SHORT_END], [2, n - SHORT_END, n - 2 * AWAY], ...[3, 4, 5, 6].map((k, i) => [k, n + (i - 2) * AWAY, n + (i - 1) * AWAY]), [7, n + 2 * AWAY, n + SHORT_END]];
// Tables for one beside the east stand, and the two corners there.
export const TABLES = [['2T', e - LONG_END, e - 3 * PITCH], ['9T', e + 3 * PITCH, e + LONG_END]];
export const CORNERS = { SE: [e + LONG_END, s - SHORT_END], SW: [s + SHORT_END, w - LONG_END], NW: [w + LONG_END, n - SHORT_END], NE: [n + SHORT_END, n + SHORT_END + (s - SHORT_END - LONG_END)] };
// Ways out to the pitch in the western corners.
const third = (CORNERS.SW[1] - CORNERS.SW[0]) / 2;
export const PORTS = { SW: [CORNERS.SW[0] + third - 1.35, CORNERS.SW[0] + third + 1.35], NW: [w + LONG_END + 5.6, n - SHORT_END - 4.4] };
// The first section of the visitors runs over the way out in the north-west from this row on.
export const OVER = 7;
// The team comes out under the first rows in the middle of the west: half its width, and the rows it takes.
export const TUNNEL = [2.35, 6];
// The tops of the upper stands are cut in wide arcs that follow the roof.
const arc = (tier, middle, end, less, bend) => (at) => Math.round(tier.rows - less * Math.abs((at - middle) / end) ** bend);
export const topRow = arc(HIGH.S, s, SHORT_END, 10, 2.2);
export const topEast = arc(HIGH.E, e, LONG_END, 7.2, 2.2);
export const topWest = arc(HIGH.W, w, LONG_END, 3.4, 3);

// Ways in through the upper stands: from, to, and the rows they take.
export const GATES = [
  ...[1, 2, 3, 4].map((i) => ({ zone: 'S', at: s + GOAL[i], wide: 3.3, from: 0, to: 8, letter: '파랑검정'[i - 1] })),
  ...Array.from({ length: 8 }, (_, i) => ({ zone: 'E', at: e + (i - 3.5) * PITCH, wide: 2.6, from: 2, to: 8 })),
];

export const ZONES = { W: 'W석', E: 'E석', S: 'S석(서포터즈석)', N: 'N석' };
export const TINT = { W: '#D9472F', E: '#1F9E54', S: '#E08A10', N: '#7A5146' };
// Prices of 2026 for an adult. A table has one price, shared by those who sit at it.
const KINDS = {
  S: ['S석', 1, 16000], STAND: ['S석 스탠딩석', 1, 17000], E1: ['Exciting석', 1, 17000], E2: ['Expert석', 1, 16000],
  WC: ['World Class석', 1, 25000], WITH: ['With석', 1, 24000], WIDE: ['Wide View석', 1, 23000],
  CLASSIC: ['프리미엄석 클래식', 1, 40000], GOLD: ['프리미엄석 골드', 1, 55000], HALF: ['프리미엄석 하프', 1, 20000],
  SOLO: ['1인 테이블석', 1, 27000], PICNIC: ['피크닉 테이블석', 2, 60000], HEINEKEN: ['하이네켄 테이블석', 2, 66000], RATTAN: ['라탄 테라스 존', 4, 125000], AWAY: ['원정석', 1, 17000],
};
const FOR_ALL = new Set(['CLASSIC', 'GOLD', 'HALF', 'SOLO']);
export const priceOf = (seat) => KINDS[seat.kind][2] / KINDS[seat.kind][1];
export function aboutOf(seat) {
  const [name, people, price] = KINDS[seat.kind];
  return `${name} ${people > 1 ? `${people}인 ` : FOR_ALL.has(seat.kind) ? '' : '성인 '}${price.toLocaleString()}원`;
}
const NAMES = { T: '1인 테이블석', H: '하이네켄 테이블석', P: '피크닉 테이블석', R: '라탄 테라스 존' };
export const nameOf = ({ zone, section }) => {
  const text = String(section);
  return text.endsWith('V') ? `V${text[0]}구역` : NAMES[text.at(-1)] ?? (zone === 'N' ? '원정석' : `${zone}${text}구역`);
};
// Rows go by letters and numbers grow clockwise, as the seats of the visitors' stand are marked.
export const rowNameOf = (seat) => ` ${String.fromCharCode(64 + seat.line)}열 ${seat.no}번`;

export function seatList() {
  const [seats, labels, desks] = [[], [], []];
  const p = new THREE.Vector3();
  const put = (zone, tier, row, at, section, line, no, kind, more = {}) => {
    const y = floorOf(tier, row) + (more.bare ? 0.12 : 0);
    const off = tier.off + (row + 0.45) * tier.tread + (more.back ?? 0);
    spot(at, off, y, p);
    const away = kind === 'AWAY';
    seats.push({ x: p.x, y, z: p.z, t: Math.atan2(p.z, p.x), ry: turnOf(at), at, off, zone, section, line, no, row, tier, level: Number(tier.y > 8), open: more.open ?? true, home: zone === 'S', table: 0, kind, ...more, away, back: false });
  };
  // One section from aisle to aisle. `skip` says which seats are left out for a narrow way.
  const block = (zone, tier, [section, from, to], kindOf, { first = 0, cell = CELL, only = tier.rows, skip, more, start = 0 } = {}) => {
    for (let r = start; r < only; r++) {
      const off = tier.off + (r + 0.45) * tier.tread;
      const room = reach(from, to, off) - AISLE;
      const count = Math.floor(room / cell + 0.02);
      const lead = (AISLE + room - count * cell) / 2;
      let no = 1;
      for (let k = 0; k < count; k++) {
        const at = along(from, lead + (k + 0.5) * cell, off);
        if (skip?.(r, k, count, at)) continue;
        const extra = more?.(r) ?? {};
        put(zone, tier, r, at, section, first + r + 1, no++, kindOf(r), extra);
      }
    }
  };
  const table = (zone, tier, [section, from, to], kind, sizes, tone, { rows = [0, tier.rows], cell = 0.62, gap = 0.5 } = {}) => {
    for (let r = rows[0]; r < rows[1]; r++) {
      const off = tier.off + (r + 0.45) * tier.tread;
      const room = reach(from, to, off) - AISLE;
      const long = sizes * cell + gap;
      const count = Math.floor((room + gap) / long);
      const lead = (AISLE + room - count * long + gap) / 2;
      for (let k = 0; k < count; k++) {
        for (let j = 0; j < sizes; j++) put(zone, tier, r, along(from, lead + k * long + (j + 0.5) * cell, off), section, r - rows[0] + 1, k * sizes + j + 1, kind, { table: 1, back: 0.1 });
        desks.push({ at: along(from, lead + k * long + (sizes * cell) / 2, off), off: off - 0.42, row: r, tier, long: long - gap + 0.1, kind, tone: tone(r, k) });
      }
    }
  };

  // East: in the second and the fifth section a narrow way runs through the middle.
  for (const part of EAST) block('E', LOW.E, part, () => 'E1', { skip: part[0] === 4 || part[0] === 7 ? (r, k, count) => k === Math.floor(count / 2) : undefined });
  const inGate = (zone, tier) => (r, k, count, at) => GATES.some((g) => g.zone === zone && r >= g.from && r < g.to && Math.abs(at - g.at) * (reach(g.at, g.at + 1, tier.off)) < g.wide / 2 + 0.75);
  for (const part of EAST_HIGH) block('E', HIGH.E, part, () => 'E2', { skip: (r, k, count, at) => r >= topEast(at) || inGate('E', HIGH.E)(r, k, count, at) });
  for (const part of TABLES) table('E', SOLO, part, 'SOLO', 1, (r) => (r % 2 ? 'orange' : 'blue'), { cell: 0.72, gap: 0.04 });
  for (const [key, solo, big, kind] of [['SE', '10T', '1H', 'HEINEKEN'], ['NE', '1T', '1P', 'PICNIC']]) {
    const [a, b] = CORNERS[key];
    const half = (a + b) / 2;
    const tone = (r, k) => (kind === 'HEINEKEN' ? ((r + k) % 2 ? 'white' : 'green') : 'blue');
    // Its two halves count on, so every table has a number of its own.
    for (const [rows, section, what, size] of [[[0, 5], solo, 'SOLO', 1], [[5, 10], big, kind, 2]]) {
      const before = seats.length;
      table('E', CORNER, [section, a, half], what, size, tone, { rows, cell: size > 1 ? 0.62 : 0.72, gap: size > 1 ? 0.5 : 0.04 });
      const count = new Map();
      seats.slice(before).forEach((one) => count.set(one.line, one.no));
      const next = seats.length;
      table('E', CORNER, [section, half, b], what, size, tone, { rows, cell: size > 1 ? 0.62 : 0.72, gap: size > 1 ? 0.5 : 0.04 });
      seats.slice(next).forEach((one) => { one.no += count.get(one.line); });
    }
  }

  // South: S2 to S6 are standing places on the ticket; the bars stand in the middle three.
  for (const part of SOUTH) {
    const [k] = part;
    const barred = k > 2 && k < 6;
    block('S', PEN, part, () => 'STAND', { more: () => ({ bare: barred }) });
    block('S', KOP, part, () => 'STAND', { first: PEN.rows });
    const thin = k === 3 ? 5 : k === 5 ? -6 : null;
    block('S', HIGH.S, [k + 6, part[1], part[2]], () => 'S', { skip: (r, i, count, at) => r >= topRow(at) || (thin !== null && r > 7 && i === (thin + count) % count) || inGate('S', HIGH.S)(r, i, count, at) });
  }

  // West: the seats with the dearest view are wider, and the last two rows lie under the rooms.
  for (const part of WEST) {
    const dear = String(part[0]).endsWith('V');
    block('W', LOW.W, part, (r) => (!dear ? (part[0] < 6 ? 'WC' : 'WITH') : part[0] !== '2V' && r < 2 ? 'GOLD' : part[0] !== '2V' && r >= LOW.W.rows - 2 ? 'HALF' : 'CLASSIC'), { cell: dear ? 0.62 : CELL, skip: part[0] === '2V' ? (r, k, count, at) => r < TUNNEL[1] && Math.abs(at - w) < TUNNEL[0] + 0.36 : undefined });
  }
  for (const part of WEST_HIGH) block('W', HIGH.W, part, () => 'WIDE', { skip: (r, k, count, at) => r >= topWest(at) });
  const [a, b] = CORNERS.SW;
  table('W', SOFA, ['1R', a, PORTS.SW[0]], 'RATTAN', 4, () => 'dark', { cell: 0.6, gap: 0.3 });
  table('W', SOFA, ['2R', PORTS.SW[1], b], 'RATTAN', 4, () => 'dark', { cell: 0.6, gap: 0.3 });

  // North: the visitors. The last part toward the east is closed.
  // Two of its sections have a narrow way of their own.
  const lane = { 3: 0.56, 6: 0.42 };
  for (const part of NORTH) {
    const [k] = part;
    block('N', LOW.N, part, () => 'AWAY', {
      more: k === 7 ? () => ({ open: false }) : undefined,
      skip: (r, i, count, at) => (k === 1 && r < OVER && at < PORTS.NW[1] + 0.4) || (lane[k] && i === Math.floor(count * lane[k])),
    });
  }

  // Names float over the middle of a section.
  for (const list of Map.groupBy(seats, (one) => one.zone + one.section).values()) {
    const [{ zone, section, open }] = list;
    if (!open) continue;
    const rows = [...new Set(list.map((one) => one.line))].sort((x, y) => x - y);
    const near = list.filter((one) => one.line === rows[Math.floor(rows.length / 2)]);
    const middle = near.reduce((sum, one) => sum.add(p.set(one.x, one.y, one.z)), new THREE.Vector3()).divideScalar(near.length);
    const text = String(section);
    const short = { T: '1인', H: '하이네켄', P: '피크닉', R: '라탄' }[text.at(-1)];
    labels.push({ text: text.endsWith('V') ? `V${text[0]}` : short ?? (zone === 'N' ? '원정' : `${zone}${text}`), zone, section, at: middle.setY(middle.y + 2.1) });
  }
  return { seats, labels, desks };
}
