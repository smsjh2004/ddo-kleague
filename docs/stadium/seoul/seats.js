// Sections, rows, seats and prices of 서울월드컵경기장. plan.js has the numbers; this file
// puts them in place. Distances and heights were worked out from photos taken in the seats
// (https://myseatcheck.com/서울-월드컵경기장/) with the lines of the pitch as a ruler, and
// from the step heights that site measured.
import * as THREE from '../three.js';
import { PLAN } from './plan.js';
import { angleAt, half, spot, turnOf } from './ring.js';


// Rows 1 to 14 in front of the walkway, 15 to 40 behind it; upstairs 41 to 47 and 48 to 69.
export const FRONT = { rows: 14, off: 0, y: 1, tread: 0.8, rise: 0.24, first: 1 };
export const BACK = { rows: 26, off: 12.6, y: 5.3, tread: 0.8, rise: 0.3, first: 15 };
export const LOFT = { rows: 7, off: 33.5, y: 17.8, tread: 0.8, rise: 0.54, first: 41 };
export const UPPER = { rows: 22, off: 39.8, y: 21.8, tread: 0.8, rise: 0.54, first: 48 };
// K and L have deeper steps of their own on the same slope, with a table in every row.
export const TABLE = { rows: 16, off: 12.6, y: 5.3, tread: 1.3, rise: 0.48, first: 15 };
export const VIP = 18.6;
// Boxes behind glass between the two tiers, with a row of seats outside each. The city
// lists 56 rooms; where each stands and how many seats it has is ours.
export const BOX = { off: 33.7, glass: 36.2, y: 13.9, top: 16.4, wide: 5.05, rooms: { W: 20, E: 20, S: 16 } };
export const topOf = (tier) => [tier.off + tier.rows * tier.tread, tier.y + tier.rows * tier.rise];
export const SIDE = { E: 0, S: 2, W: 4, N: 6 };
// The rows in front of the walkway start with row 8 behind the goals and at the corners,
// where vehicles drive in, and slant back at both ends of the long sides. Players come out
// in the middle of the west, under the fifth row.
export const LOW = 7;
export const DRIVE = 3.4;
export const DOOR = { wide: 4.3, rows: 4 };
export const slant = (off) => 54.7 + 0.7 * off;

export const ZONES = { W: 'W석', E: 'E석', N: 'N석(서포터즈석)', S: 'S석(원정석)' };
export const TINT = { W: '#D9480F', E: '#23833F', N: '#C8102E', S: '#0B86D0' };
// Members' price for an adult, https://www.fcseoul.com/tickets/reserveSingleTicket
const KINDS = {
  VIP: ['VIP 테이블석', 50000], T: ['테이블석', 45000], J: ['라이트 테이블석', 40000], C: ['W센터석', 37000],
  WP: ['W피치석', 32000], W: ['W석', 25000], EP: ['E피치석', 22000], E: ['E석', 17000], N: ['N석', 17000], BOX: ['스카이박스', null], S: ['원정석', 17000],
};
export const kindOf = (s) => KINDS[s.kind][0];
export const priceOf = (s) => KINDS[s.kind][1];

// The width of one seat number. An aisle takes the place of two or three numbers, except
// where the numbers run on across it: there the list says from which number on to add how many.
const PITCH = 0.472;
const ON = [[10, 3], [27, 6]];
const ON2 = [[10, 3], [26, 6]];
// Where number 0 of each section lies, in seats clockwise from the middle of its side.
const PLACE = {
  EG: [-129], EF: [-80], EE: [-69], ED: [-29], EC: [40], EB: [80],
  EGb: [-129], EFb: [-80], EEb: [-40, ON], EDb: [0, ON], ECb: [40], EBb: [80],
  WG: [-130, [[20, 3], [37, 6]]], WF: [-80, ON], WE: [-40, ON2], WD: [0, ON2], WC: [39, ON], WB: [79, ON],
  WGb: [-131.3, [[20, 3]]], WMb: [-98.3, [[8, 3], [23, 6], [42, 9]]], WJb: [41.3, [[8, 3], [27, 6], [42, 9]]], WBb: [83.3, [[27, 3]]],
  NE: [-90], ND: [-40], NC: [0], NB: [40], SE: [-90], SD: [-40], SC: [0], SB: [40],
  ES: [-164], ER: [-118], EQ: [-80], EP: [-40], EN: [0], EM: [40], EL: [80], EK: [118],
  WW: [-165.5], WV: [-119.5], WU: [-61.5], WT: [-37.5], WS: [1.5], WR: [38.5], WQ: [62.5], WP: [119.5],
  NN: [-124.5], NM: [-79.5], NL: [-40.5], NK: [-0.5], NJ: [39.5], NH: [78.5],
};
for (const c of 'NMLKJH') PLACE[`S${c}`] = PLACE[`N${c}`];
PLACE.WZb = PLACE.WMb;
PLACE.WYb = PLACE.WJb;
// The outermost block on each long and short side ends here.
const EDGE = { E: 129, W: 129.3, N: 89, S: 89 };
// Middle of each way in, as a seat number, and how many rows it takes.
const GATES = {
  EGb: 30, EFb: 21, EEb: 18, EDb: 18, ECb: 21, EBb: 21, WGb: 27.5, WMb: 32, WJb: 17, WBb: 18.5, NE: 31, ND: 21, NC: 21, NB: 21, SE: 31, SD: 21, SC: 21, SB: 21,
  EH: 13.5, EA: 41.5, WH: 13.5, WA: 43.5, NF: 13.5, NA: 41.5, SF: 13.5, SA: 43.5,
  ET: 20, ES: 27, ER: 20, EQ: 21, EP: 21, EN: 21, EM: 21, EL: 20, EK: 21, EJ: 35, WX: 20, WW: 27, WV: 20, WU: 2, WT: 19, WS: 20, WR: 23, WQ: 38, WP: 20, WN: 35,
  NP: 20, NN: 27, NM: 20, NL: 21, NK: 21, NJ: 21, NH: 20, NG: 35, SP: 20, SN: 27, SM: 20, SL: 21, SK: 21, SJ: 21, SH: 20, SG: 35,
};
const add = (n, more = []) => more.reduce((sum, [from, extra]) => (n >= from ? extra : sum), 0);

// Tables of K and L from the inner end: numbers and metres. The two blocks are alike.
const BOARDS = [[1, 2], [4, 7], [8, 11], [13, 16], [18, 21], [22, 25], [27, 28]];
const LONG = 0.5625;
const vip = [];
{
  let at = 0.75;
  BOARDS.forEach(([a, b], i) => { vip.push([a, b, at]); at += (b - a + 1) * LONG + ([1, 4].includes(i) ? 0.12 : 1); });
}
const seated = (n) => { const [a, , at] = vip.find(([, b]) => n <= b); return at + (n - a + 0.5) * LONG; };

// Where a seat stands: the side it faces and the metres along it. Sections at the corners
// begin at the middle of the corner and reach around the bend.
function place(key, row, n) {
  const [zone, letter] = key;
  const side = SIDE[zone];
  const upper = row > 40;
  const next = (side + 1) % 8;
  const last = (side + 7) % 8;
  if (upper) {
    if (['ET', 'WX', 'NP', 'SP'].includes(key)) return [last, n - 0.5];
    if (['EJ', 'WN', 'NG', 'SG'].includes(key)) return [next, n - 54.5];
  } else if (letter === 'A') {
    const end = zone === 'E' || zone === 'N' ? 54 : 56;
    if (row < 15) return [next, n - 0.5 - (end === 54 ? 54.6 : 58)];
    if (n <= 19) return [side, EDGE[zone] + 0.9 + n - 0.5];
    return [next, n - 0.5 - end];
  } else if (letter === (zone === 'E' || zone === 'W' ? 'H' : 'F')) {
    const end = zone === 'E' || zone === 'S' ? 54 : 56;
    if (row < 15) return [last, n + 0.5 + (zone === 'W' || zone === 'S' ? 1 : 0)];
    if (n >= end - 18) return [side, -(EDGE[zone] + 0.9) - (end - n) - 0.5];
    return [last, n - 0.5];
  }
  if (key === 'WKb') return [side, seated(n) / PITCH];
  if (key === 'WLb') return [side, (seated(n) - VIP) / PITCH];
  const [from, more] = PLACE[key];
  return [side, from + n - 0.5 + add(n, more)];
}

const tierOf = (row) => (row < 15 ? FRONT : row < 41 ? BACK : row < 48 ? LOFT : UPPER);
const nameOf = (tier) => ({ 1: 'front', 15: 'back', 41: 'loft', 48: 'upper' })[tier.first];

export function seatList() {
  const seats = [];
  const gates = [];
  const labels = [];
  const aisles = [];
  const desks = [];
  const p = new THREE.Vector3();
  // Seats across a corner stand a little closer together where the numbers ask for more
  // than the corner has; the same goes for a whole tier.
  const all = Object.entries(PLAN).flatMap(([key, rows]) => rows.flatMap(([row, spans]) => {
    const tier = key === 'WKb' || key === 'WLb' ? TABLE : tierOf(row);
    const off = tier.off + (row - tier.first + 0.45) * tier.tread;
    return spans.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => {
      const [side, u] = place(key, row, a + i);
      return { key, row, n: a + i, tier, off, side, u, group: `${side}${nameOf(tier)}` };
    }));
  }));
  const tight = {};
  for (const s of all) tight[s.group] = Math.min(tight[s.group] ?? 1, (half(s.side, s.off) - 0.06) / ((Math.abs(s.u) + 0.5) * PITCH));
  const metre = (s) => s.u * PITCH * tight[s.group];
  for (const s of all) {
    const [zone, section] = s.key;
    const back = s.key.endsWith('b');
    const split = (zone === 'E' || zone === 'W') && !'AH'.includes(section);
    const level = s.row > 40 ? 1 : 0;
    const away = zone === 'S' && !level && 'CBA'.includes(section);
    const front = split && !level && !back;
    const kind = level || !split ? zone : front ? (zone === 'E' ? 'EP' : 'DE'.includes(section) ? 'C' : 'WP') : { K: 'VIP', L: 'VIP', Z: 'T', Y: 'T', J: 'J' }[zone === 'W' ? section : ''] ?? zone;
    const m = metre(s);
    const y = s.tier.y + (s.row - s.tier.first) * s.tier.rise;
    // Chairs behind a table stand further back on their deep step.
    const off = s.tier === TABLE ? s.off + 0.3 : s.off;
    spot(s.side, m, off, y, p);
    const table = 'KL'.includes(section) && zone === 'W' ? (s.row < 31 ? 4 : 0) : 'ZY'.includes(section) && zone === 'W' ? 2 : 0;
    seats.push({
      x: p.x, y, z: p.z, t: angleAt(s.side, m, off), ry: turnOf(s.side), m, off, side: s.side, line: s.row, no: s.n, table,
      row: level ? s.row - 41 : s.row - 1, zone, section, level, kind, away, home: zone === 'N' && !level, back: Boolean(level) || (split && back),
      open: zone !== 'S' || away,
    });
    s.m = m;
  }

  // The aisles are where no row has a seat although it has some on both sides.
  const groups = Map.groupBy(all, (s) => s.group + (s.tier === TABLE ? 'vip' : ''));
  for (const list of groups.values()) {
    const { side, tier } = list[0];
    const rows = [...Map.groupBy(list, (s) => s.row).entries()].map(([row, those]) => ({ row, at: those.map((s) => s.m).sort((a, b) => a - b) }));
    const wide = tier === TABLE ? 0.72 : 0.62;
    const [lo, hi] = [Math.min(...list.map((s) => s.m)), Math.max(...list.map((s) => s.m))];
    let from = null;
    let first = 0;
    for (let m = lo; m <= hi; m += 0.08) {
      const inside = rows.filter((r) => r.at[0] < m && r.at.at(-1) > m);
      const free = inside.length > 2 && inside.every((r) => r.at.every((v) => Math.abs(v - m) > 0.27));
      if (free && from === null) [from, first] = [m, Math.min(...inside.map((r) => r.row))];
      if (free || from === null) continue;
      const mid = (from + m - 0.08) / 2;
      const width = m - 0.08 - from + 0.54;
      if (width > wide && width < 2.6) aisles.push({ side, tier, m: () => mid, from: first - tier.first });
      from = null;
    }
  }

  for (const [key, number] of Object.entries(GATES)) {
    const [zone, section] = key;
    const upper = !(key in PLACE ? /[A-F]/.test(section) || key.endsWith('b') : 'AHF'.includes(section) && !(section === 'H' && 'NS'.includes(zone)));
    const row = upper ? 48 : 16;
    const tier = upper ? UPPER : BACK;
    const [side, u] = place(key, row, number);
    const m = u * PITCH * (tight[`${side}${nameOf(tier)}`] ?? 1);
    gates.push({ m: () => m, side, tier, row: 0, deep: upper ? 4 : 7, wide: upper ? 4 : 3.1, zone, number: section, t: angleAt(side, m, tier.off) });
  }
  for (const section of 'KL') {
    const m = seated(14.5) - (section === 'L' ? VIP : 0);
    gates.push({ m: () => m, side: SIDE.W, tier: TABLE, row: 0, deep: 4, wide: 3.2, zone: 'W', number: section, color: '#D9811E', t: angleAt(SIDE.W, m, TABLE.off) });
  }

  // One board for every table.
  const boards = Map.groupBy(seats.filter((s) => s.table), (s) => {
    if (s.table === 4) return `${s.section}${s.line}-${BOARDS.findIndex(([, b]) => s.no <= b)}`;
    const base = (s.section === 'Z' ? [42, 23] : [8, 1]).find((k) => s.no >= k);
    return `${s.section}${s.line}-${base}-${Math.floor((s.no - base) / 2)}`;
  });
  for (const list of boards.values()) {
    const ms = list.map((s) => s.m);
    const [lo, hi] = [Math.min(...ms), Math.max(...ms)];
    const [{ side, off, y, table }] = list;
    desks.push([side, (lo + hi) / 2, off - (table === 4 ? 0.74 : 0.95), y, hi - lo + (table === 4 ? 0.52 : 0.42), table === 2]);
  }

  // Names float over the middle of a block.
  for (const list of Map.groupBy(seats, (s) => `${s.zone}${s.section}${s.back}`).values()) {
    const { zone, section, back, level } = list[0];
    if (zone === 'W' && 'ZY'.includes(section)) continue;
    const lines = [...new Set(list.map((s) => s.line))].sort((a, b) => a - b);
    const row = level ? (zone === 'S' ? 51 : 56) : back ? Math.min(26, lines.at(-1)) : lines.includes(30) ? 21 : 8;
    const near = list.filter((s) => s.line === lines.reduce((a, b) => (Math.abs(a - row) <= Math.abs(b - row) ? a : b)));
    const middle = near.reduce((sum, s) => sum.add(p.set(s.x, s.y, s.z)), new THREE.Vector3()).divideScalar(near.length);
    labels.push({ text: `${zone}${section}`, zone, section, back, at: middle.setY(middle.y + 2.5) });
  }

  for (const [zone, rooms] of Object.entries(BOX.rooms)) {
    for (let i = 0; i < rooms; i++) {
      const middling = i - (rooms - 1) / 2;
      const [mid, n] = [middling * BOX.wide, zone !== 'S' && Math.abs(middling) < 2 ? 11 : 10];
      const pitch = Math.min(0.46, (BOX.wide - 0.2) / n);
      for (let k = 0; k < n; k++) {
        const m = mid + (k - (n - 1) / 2) * pitch;
        const off = BOX.off + 1.1;
        spot(SIDE[zone], m, off, BOX.y, p);
        seats.push({ x: p.x, y: BOX.y, z: p.z, t: angleAt(SIDE[zone], m, off), ry: turnOf(SIDE[zone]), row: 0, m, off, side: SIDE[zone], line: 1, no: k + 1, zone, section: i + 1, level: 2, open: true, away: false, home: false, back: false, kind: 'BOX' });
      }
    }
  }
  return { seats, gates, labels, aisles, desks, tight };
}
