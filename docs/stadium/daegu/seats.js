// Sections, rows, seats and prices of 대구iM뱅크PARK. plan.js has the numbers; this file puts
// them in place. Steps are as high as https://myseatcheck.com measured them, and the height of
// each stand was worked out from photos with the lines of the pitch as a ruler.
import * as THREE from '../three.js';
import { FAN, FRONT9, PLAN, PREMIUM, SKY } from './plan.js';
import { half, SIDE, spot, turnOf } from './ring.js';

export const CELL = 0.49;
const step = (rows, off, y, tread, rise) => ({ rows, off, y, tread, rise });
export const LOW = { E: step(8, 0, 1.1, 0.8, 0.45), N: step(10, 0, 1.1, 0.8, 0.43), S: step(10, 0, 1.1, 0.8, 0.43), W: step(10, 0, 1.3, 0.8, 0.42) };
// The supporters stand on nine deeper steps.
export const TERRACE = step(9, 0, 1.1, 0.89, 0.39);
export const TABLE = step(6, 0, 1.5, 1.6, 0.83);
export const HIGH = { E: step(13, 8.9, 5.5, 0.8, 0.56), N: step(15, 9.6, 5.5, 0.8, 0.56), S: step(15, 9.6, 5.5, 0.8, 0.56) };
// Two more rows of N5 stand where the others have their walkway.
const BACK5 = step(17, 9.6, 5.5, 0.8, 0.56);
// Tables in the north-east corner, two steps to a row.
export const FANS = step(6, 9.7, 6.06, 1.6, 1.12);
// The walkway behind the upper stands, with tables for two at its rail.
export const DECK = 13.4;
export const deckOff = (side) => (side % 4 === 2 ? 21.6 : 19.3);
const RAILS = { 0: step(1, 19.45, DECK, 1.1, 0), 2: step(1, 21.75, DECK, 1.1, 0) };
RAILS[7] = RAILS[0];
RAILS[6] = RAILS[2];
// Between the lower and the upper stands.
export const WALK = { 0: 4.35, 1: 4.35, 7: 4.35, 2: 4.6, 6: 5 };
// How far the ends reach west, half the way out for the players, and the edges of the west.
export const WEST = { 2: 36.4, 6: 36.9 };
export const TUNNEL = 1.9;
const [PLACE, GAP] = [0.53, 1.1];
export const INNER = TUNNEL + 21.6 * PLACE;
export const OUTER = INNER + 3 * (25 * CELL + GAP);
export const floorOf = (tier, row) => tier.y + row * tier.rise;

export const ZONES = { W: 'W석', E: 'E석', S: 'S석(서포터즈석)', N: 'N석' };
export const TINT = { W: '#7552C8', E: '#1487C9', S: '#C98A00', N: '#D2527A' };
// Price of a seat for an adult in 2026; at a table it is a share of the table.
const KINDS = {
  W: 25000, E: 20000, S: 18000, N: 18000, AWAY: 18000,
  T2: ['T테이블석', 2, 80000], T4: ['T테이블석', 4, 140000],
  E2: ['E테이블석', 2, 70000], E4: ['E테이블석', 4, 120000], SKY: ['스카이테이블석', 2, 70000],
};
export const priceOf = (s) => { const k = KINDS[s.kind]; return Array.isArray(k) ? k[2] / k[1] : k; };
export function aboutOf(s) {
  const k = KINDS[s.kind];
  if (Array.isArray(k)) return `${k[0]} ${k[1]}인 ${k[2].toLocaleString()}원`;
  return `${s.away ? '원정석' : s.bare ? '스탠딩석' : `${s.zone}석`} 성인 ${k.toLocaleString()}원`;
}
export function nameOf(s) {
  const text = String(s.section);
  if (text.endsWith('T')) return `T${text[0]}구역`;
  if (text.endsWith('K')) return `${s.zone} 스카이테이블`;
  return `${s.zone}${text[0]}구역${text.endsWith('U') ? ' 2층' : ''}`;
}
// Tables have no numbers on the charts, so there the row is all.
export const rowNameOf = (s) => (s.kind === 'SKY' ? ` ${s.no}번` : s.table ? ` ${s.line}열` : ` ${s.line}열 ${s.no}번`);

export function seatList() {
  const seats = [];
  const labels = [];
  const desks = [];
  const p = new THREE.Vector3();
  const put = (zone, side, tier, row, m, section, line, no, more = {}) => {
    const y = floorOf(tier, row) + (more.bare ? 0.12 : 0);
    const off = tier.off + (row + 0.45) * tier.tread + (more.back ?? 0);
    spot(side, m, off, y, p);
    const away = zone === 'N' && String(section)[0] === '5';
    seats.push({ x: p.x, y, z: p.z, t: Math.atan2(p.z, p.x), ry: turnOf(side), m, off, side, zone, section, line, no, row, tier, level: Number(tier.y > 5), open: true, home: zone === 'S' && more.kind !== 'SKY', table: 0, kind: away ? 'AWAY' : zone, ...more, away, back: false });
  };
  // A section whose left end, as seen toward the pitch, lies at metre `left`.
  const block = (zone, side, tier, key, section, left, cell = CELL, more = {}) => PLAN[key].rows.forEach((spans, row) => {
    for (const { from, count, first } of spans) for (let k = 0; k < count; k++) put(zone, side, tier, row, left - (from + k + 0.5) * cell, section, row + 1, first + k, more);
  });
  // Tables with their seats; `more` may know the seats' numbers.
  const table = (zone, side, tier, row, left, cell, [from, count], section, line, kind, no) => {
    for (let k = 0; k < count; k++) put(zone, side, tier, row, left - (from + k + 0.5) * cell, section, line, no + k, { table: 1, kind, back: tier.tread * 0.18 });
    desks.push({ side, m: left - (from + count / 2) * cell, off: tier.off + (row + 0.32) * tier.tread, row, tier, long: count * cell + 0.06, kind: kind[0] === 'T' ? 'grey' : 'navy' });
  };
  const sky = (zone, side, key, left, cell) => {
    const [first, ...cells] = SKY[key];
    cells.forEach((from, i) => table(zone, side, RAILS[side], 0, left, cell, [from, 2], `${key[1]}K`, 1, 'SKY', first + i * 2));
  };

  // The ends: the middle section lies behind the goal, the others beside it.
  const [mid, wide] = [17 * CELL, 28 * CELL];
  const from = { 1: mid + 1 + wide + 1, 2: mid + 1 + wide, 3: mid, 4: -mid - 1, 5: -mid - 1 - wide - 1 };
  for (const zone of ['N', 'S']) for (let n = 1; n <= 5; n++) {
    const side = SIDE[zone];
    const upper = PLAN[`${zone}${n}U`].cells * CELL;
    const lower = PLAN[`${zone}${n}`].cells * CELL;
    block(zone, side, zone === 'N' && n === 5 ? BACK5 : HIGH[zone], `${zone}${n}U`, `${n}U`, n === 1 ? from[1] + upper : from[n]);
    const slack = zone === 'S' && n % 2 === 0 ? CELL : 0;
    if (zone === 'S' && n === 3) block(zone, side, TERRACE, 'S3', 3, mid, (2 * mid) / 30, { bare: true });
    else block(zone, side, LOW[zone], `${zone}${n}`, n, n === 1 ? from[1] + lower : from[n] - slack);
    if (SKY[`${zone}${n}U`]) sky(zone, side, `${zone}${n}U`, n === 1 ? from[1] + upper : from[n], CELL);
  }
  // The long stand in the east. DAEGU runs over the five middle sections.
  const pitch = 2 * mid + 1;
  for (let n = 2; n <= 8; n++) {
    const left = n === 2 ? 2.5 * pitch + 0.5 + 27 * CELL : (5 - n) * pitch + mid;
    block('E', 0, HIGH.E, `E${n}U`, `${n}U`, left);
    block('E', 0, LOW.E, `E${n}`, n, n === 2 ? 2 * pitch + 16 * CELL + 1 + 12 * CELL : n === 8 ? -2 * pitch - 16 * CELL - 1 : (5 - n) * pitch + 16 * CELL);
    sky('E', 0, `E${n}U`, left, CELL);
  }
  block('E', 1, HIGH.E, 'E1', 1, 29.25 * CORNER, CORNER);
  let no = 1;
  for (const [c, count] of FRONT9) for (let k = 0; k < count; k++, no++) put('E', 7, HIGH.E, 0, (24.4 - c - k - 0.5) * 0.51, 9, 1, no);
  FAN.forEach((row, r) => { let n = 1; for (const t of row) { table('E', 7, FANS, r, 24 * 0.56, 0.56, t, 9, r + 2, `E${t[1]}`, n); n += t[1]; } });
  sky('E', 7, 'E9', 24 * 0.56, 0.56);
  // The west: three sections, tables, the way out for the players, tables, three sections.
  for (let i = 0; i < 3; i++) {
    const right = INNER + GAP + i * (25 * CELL + GAP);
    block('W', 4, LOW.W, `W${3 - i}`, 3 - i, right + 25 * CELL);
    block('W', 4, LOW.W, `W${4 + i}`, 4 + i, -right);
  }
  for (const [section, rows, left] of [['1T', PREMIUM.left, INNER], ['2T', PREMIUM.right, -TUNNEL]]) rows.forEach((row, r) => { let n = 1; for (const t of row) { table('W', 4, TABLE, r, left, PLACE, t, section, r + 1, `T${t[1]}`, n); n += t[1]; } });

  // Names float over the middle of a section.
  for (const list of Map.groupBy(seats, (s) => s.zone + s.section).values()) {
    const { zone, section } = list[0];
    if (String(section).endsWith('K')) continue;
    const rows = [...new Set(list.map((s) => s.row))].sort((a, b) => a - b);
    const near = list.filter((s) => s.row === rows[Math.floor(rows.length * (section === 1 && zone === 'E' ? 0.2 : 0.5))]);
    const middle = near.reduce((sum, s) => sum.add(p.set(s.x, s.y, s.z)), new THREE.Vector3()).divideScalar(near.length);
    const text = String(section);
    labels.push({ text: text.endsWith('T') ? `T${text[0]}` : `${zone}${text[0]}`, zone, section, at: middle.setY(middle.y + 2.1) });
  }
  return { seats, labels, desks };
}
const CORNER = 0.482;

// Ways in through the upper stands: the hole in the rows, the walls of the way itself, and how
// many rows deep it is.
const pitchE = 35 * CELL + 0.51;
const way = (side, lo, hi, inset, deep) => ({ side, lo, hi, m0: lo + inset, m1: hi - inset, deep });
export const WAYS = [
  ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => way(0, k * pitchE - 4.4, k * pitchE + 4.4, 1.4, 6)),
  ...[2, 6].flatMap((side) => [
    way(side, 17 * CELL - 4 * CELL, 17 * CELL + 1 + 5 * CELL, 0.95, 7),
    way(side, -17 * CELL - 1 - 4 * CELL, -17 * CELL + 5 * CELL, 0.95, 7),
    way(side, 45 * CELL + 1 - 4 * CELL, 45 * CELL + 2 + (side === 2 ? 4 : 0) * CELL, side === 2 ? 0.95 : 0.55, 7),
    way(side, -45 * CELL - 2 - 4 * CELL, -45 * CELL - 1 + 5 * CELL, 0.95, 7),
  ]),
  way(1, (29.25 - 36.4) * CORNER, (29.25 - 25) * CORNER, 0, 6),
  way(7, -3.6, 3.6, 0.8, 7),
];
// The ends of an upper stand, `off` metres back: the corner, or where it stops in the west.
export const endsOf = (side) => (side === 2 ? [(o) => -half(2, o), () => WEST[2]] : side === 6 ? [() => -WEST[6], (o) => half(6, o)] : [(o) => -half(side, o), (o) => half(side, o)]);
