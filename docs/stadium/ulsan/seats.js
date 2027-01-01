// Sections, rows, seats and colours of 문수축구경기장. Heights and depths come from photos with the
// lines of the pitch as a ruler; rows were counted on photos. The names of the lower and middle
// sections go clockwise, as far as signs on photos show them; those upstairs go by their gate.
import * as THREE from '../three.js';
import { FOOT, RING } from './ring.js';

const step = (line, rows, off, y, tread, rise, pitch) => ({ line, rows, off, y, tread, rise, pitch });
export const LOW = step(FOOT, 22, 0, 1.1, 0.74, 0.27, 0.52);
export const MID = step(RING, 15, 12.2, 10.6, 0.8, 0.47, 0.52);
export const TOP = step(RING, 17, 25, 18.5, 0.8, 0.61, 0.54);
export const AISLE = 1.3;
export const floorOf = (tier, row) => tier.y + row * tier.rise;
// Ways in to the upper stand, each in the middle of its section.
export const GATE = { wide: 4.4, rows: 5, floor: 17.7 };
// Ways for cars in the corners: how far back they are open, under rows that go on above.
export const DRIVE = { half: 2.9, rows: 14 };
export const DRIVES = [9, 23, 41, 55];
// Rows behind the screens have no seats.
export const SCREEN = { S: 16, N: 48, rows: 4 };

export const ZONES = { W: 'W석', E: 'E석', N: 'N석(원정석)', S: 'S석(서포터즈석)' };
export const TINT = { W: '#B98900', E: '#2F6BFF', N: '#159A63', S: '#D0313B' };
// The signs over the gates have the colours of their stand.
export const SIGN = { W: '#D9A400', E: '#1769C2', N: '#0F7F62', S: '#B3202C' };

// Where a place belongs: a stand ends in the middle of the corner.
export const zoneAt = (u) => { const w = (((u + 9) % 64) + 64) % 64; return w < 18 ? 'E' : w < 32 ? 'S' : w < 50 ? 'W' : 'N'; };

// Sections as [zone, name, first bay, last bay].
const LOWER = [];
const MIDDLE = [];
const UPPER = [];
{
  const long = 5.0 / 56.8 * 50.8;
  const eight = (from) => Array.from({ length: 8 }, (_, i) => [from + (i * 2 * long) / 8, from + ((i + 1) * 2 * long) / 8]);
  eight(-long).forEach(([a, b], i) => LOWER.push(['E', i + 1, a, b]));
  const ends = (zone, first) => [[first - 4, first], ...Array.from({ length: 6 }, (_, i) => [first + i, first + i + 1]), [first + 6, first + 10]].forEach(([a, b], i) => LOWER.push([zone, i + 1, a, b]));
  ends('S', 13);
  [[23, 32 - long], ...eight(32 - long), [32 + long, 41]].forEach(([a, b], i) => LOWER.push(['W', i + 1, a, b]));
  ends('N', 45);
  for (const [zone, from, n] of [['E', -9, 10], ['S', 9, 6], ['W', 23, 10], ['N', 41, 6]]) {
    const list = [[from, from + 2], [from + 2, from + 4], ...Array.from({ length: n }, (_, i) => [from + 4 + i, from + 5 + i]), [from + 4 + n, from + 6 + n], [from + 6 + n, from + 8 + n]];
    list.forEach(([a, b], i) => MIDDLE.push([zone, 11 + i, a, b]));
  }
  // Gate 1 stands at the south end of the east; the numbers go round against the clock.
  for (let gate = 1; gate <= 32; gate++) {
    const u = ((16 - 2 * gate + 64) % 64) - 5;
    const zone = gate <= 10 ? 'E' : gate <= 16 ? 'N' : gate <= 26 ? 'W' : 'S';
    UPPER.push([zone, `${gate}G`, u - 1, u + 1, gate]);
  }
}
export const SECTIONS = { LOWER, MIDDLE, UPPER };
// The supporters' sections are for standing.
export const STANDING = [3, 4, 5, 6];
const TABLES = [4, 5, 6, 7];
const LOUNGE = [18, 19, 20, 21];

export function nameOf(s) {
  if (s.kind === 'SOFA') return 'E석 소파석';
  return s.level === 2 ? `${s.zone}석 3층 ${parseInt(s.section, 10)}번 게이트` : `${s.zone}석 ${s.level + 1}층 ${s.section}구역`;
}
export const KINDS = { STAND: '스탠딩석', TABLE: '테이블석', LOUNGE: '2층 테이블석', SOFA: '소파석', SEAT: '' };

// ---- Words in white seats with a dark shade, one over the other in the east. ----
const GLYPHS = {
  U: ['XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXXX....XXXX', '.XXXXXXXXXX.', '..XXXXXXXX..'],
  L: ['XXX.........', 'XXX.........', 'XXX.........', 'XXX.........', 'XXX.........', 'XXX.........', 'XXX.........', 'XXX.........', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX'],
  S: ['..XXXXXXXXX.', '.XXXXXXXXXXX', 'XXXX.....XXX', 'XXX.........', 'XXXXXXXXXX..', '.XXXXXXXXXX.', '..XXXXXXXXXX', '.........XXX', 'XXX.....XXXX', 'XXXXXXXXXXX.', '.XXXXXXXXX..'],
  A: ['....XXXX....', '....XXXX....', '...XXXXXX...', '...XX..XX...', '..XXX..XXX..', '..XX....XX..', '.XXX....XXX.', '.XXXXXXXXXX.', '.XXXXXXXXXX.', 'XXX......XXX', 'XXX......XXX'],
  N: ['XXXX.....XXX', 'XXXX.....XXX', 'XXXXX....XXX', 'XXXXXX...XXX', 'XXX.XX...XXX', 'XXX.XXX..XXX', 'XXX..XXX.XXX', 'XXX...XX.XXX', 'XXX...XXXXXX', 'XXX....XXXXX', 'XXX.....XXXX'],
  H: ['XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX'],
  D: ['XXXXXXXXX...', 'XXXXXXXXXXX.', 'XXX....XXXXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX......XXX', 'XXX....XXXXX', 'XXXXXXXXXXX.', 'XXXXXXXXX...'],
  F: ['XXXXXXXXXXXX', 'XXXXXXXXXXXX', 'XXX.........', 'XXX.........', 'XXXXXXXXXX..', 'XXXXXXXXXX..', 'XXX.........', 'XXX.........', 'XXX.........', 'XXX.........', 'XXX.........'],
  C: ['..XXXXXXXXX.', '.XXXXXXXXXXX', 'XXXX.....XXX', 'XXX.........', 'XXX.........', 'XXX.........', 'XXX.........', 'XXX.........', 'XXXX.....XXX', '.XXXXXXXXXXX', '..XXXXXXXXX.'],
};
// 1 white, 2 shade. `x` grows to the right as seen from the pitch, `v` from foot to head.
function letter(name, x, row, wide, from, to) {
  const on = (a, r) => {
    const [i, k] = [Math.floor((a / wide + 0.5) * 12), Math.floor(((r - from) / (to - from)) * 11)];
    return GLYPHS[name][10 - k]?.[i] === 'X';
  };
  return on(x, row) ? 1 : on(x - 1.05, row + 1) ? 2 : 0;
}

export function seatList() {
  const seats = [];
  const labels = [];
  const p = new THREE.Vector3();
  const put = (tier, zone, section, row, u, no, more = {}) => {
    const off = tier.off + (row + 0.45) * tier.tread + (more.back ?? 0);
    const y = floorOf(tier, row);
    tier.line.spot(u, off, y, p);
    const level = tier === LOW ? 0 : tier === MID ? 1 : 2;
    const wedge = level === 0 && (zone === 'S' || zone === 'N') && (section === 1 || section === 8);
    seats.push({
      x: p.x, y, z: p.z, t: Math.atan2(p.z, p.x), ry: tier.line.turnOf(u), u, off, zone, section, line: row + 1, no, row, level, tier, patch: `${level}`, kind: 'SEAT', back: false, open: true,
      home: zone === 'S' && !level && !wedge, away: zone === 'N' && !level && [2, 3, 4].includes(section), table: 0, word: 0, ...more,
    });
    if (more.back) seats.at(-1).back = false;
    return seats.at(-1);
  };
  // Seats of a row between two bays, clear of the aisles at both ends. `gaps` are [bay, half
  // width in metres] to leave free.
  const fill = (tier, row, a, b, pitch, each, { pairs = false, left = AISLE / 2, right = AISLE / 2, gaps = [] } = {}) => {
    const { line } = tier;
    const off = tier.off + (row + 0.45) * tier.tread;
    let spans = [[line.metres(a, off) + left, line.metres(b, off) - right]];
    for (const [u, half] of gaps) {
      const m = line.metres(u, off);
      spans = spans.flatMap(([p0, p1]) => [[p0, Math.min(p1, m - half)], [Math.max(p0, m + half), p1]].filter(([q0, q1]) => q1 - q0 > 0.1));
    }
    let no = 0;
    for (const [m0, m1] of spans) {
      const n = pairs ? 2 * Math.floor((m1 - m0) / pitch / 2) : Math.floor((m1 - m0) / pitch);
      const gap = (m1 - m0) / n;
      for (let k = 0; k < n; k++) { no += 1; each(line.bayAt(m0 + (k + 0.5) * gap, off), no); }
    }
  };
  const from = (tier, mid, u, off) => tier.line.metres(u, off) - tier.line.metres(mid, off);

  for (const [zone, section, a, b] of LOWER) for (let r = 0; r < LOW.rows; r++) {
    const ramp = (zone === 'S' && section === 1) || (zone === 'W' && section === 1) || (zone === 'S' && section === 8) || (zone === 'N' && (section === 1 || section === 8)) || (zone === 'W' && section === 10);
    const gaps = ramp && (r < DRIVE.rows || b === 59 || a === 51) ? DRIVES.map((u) => [u, DRIVE.half + 0.3]) : [];
    // The corner wedges end against the walls of the way for cars.
    const ends = { gaps, left: DRIVES.includes(a) ? 0 : AISLE / 2, right: DRIVES.includes(b) ? 0 : AISLE / 2 };
    const name = zone === 'E' ? { 1: 'H', 3: 'D', 5: 'F', 7: 'C' }[section] : null;
    const standing = zone === 'S' && STANDING.includes(section);
    if (zone === 'W' && TABLES.includes(section)) {
      if (r % 2 || r > 19) continue;
      fill(LOW, r, a, b, 0.72, (u, no) => put(LOW, zone, section, r, u, no, { kind: 'TABLE', table: 1, back: 0.35 }), { ...ends, pairs: true });
      continue;
    }
    fill(LOW, r, a, b, LOW.pitch, (u, no) => put(LOW, zone, section, r, u, no, {
      ...(standing ? { kind: 'STAND', bare: true } : {}),
      ...(name ? { word: letter(name, from(LOW, (a + b) / 2, u, LOW.off + r * LOW.tread), r, 9.6, 3, 19) } : {}),
    }), ends);
  }
  // Sofas for two or three on seven steps in the south-eastern corner.
  for (let r = 0; r < 7; r++) {
    const row = r * 3 + 1;
    const off = LOW.off + row * LOW.tread;
    const [m0, m1] = [FOOT.metres(5.0 / 56.8 * 50.8, off) + 1, FOOT.metres(9, off) - DRIVE.half - 0.8];
    const n = Math.max(1, Math.floor((m1 - m0) / 2.6));
    for (let k = 0; k < n; k++) for (const d of [-0.5, 0.5]) put(LOW, 'E', 9, row, FOOT.bayAt(m0 + ((k + 0.5) * (m1 - m0)) / n + d, off), k * 2 + (d > 0 ? 2 : 1), { kind: 'SOFA', table: 2, back: 0.3, line: r + 1 });
  }
  for (const [zone, section, a, b] of MIDDLE) for (let r = 0; r < MID.rows; r++) {
    if (zone === 'W' && LOUNGE.includes(section)) {
      if (r % 2 || r > 13) continue;
      fill(MID, r, a, b, 0.72, (u, no) => put(MID, zone, section, r, u, no, { kind: 'LOUNGE', table: 1, back: 0.35 }), { pairs: true });
      continue;
    }
    // A narrow aisle climbs the upper half of the wide wedges.
    const wide = b - a === 2 ? [[(a + b) / 2, r > 7 ? 0.5 : 0]] : [];
    const at = zone === 'E' ? Math.floor((a + 5) / 2) : -1;
    fill(MID, r, a, b, MID.pitch, (u, no) => put(MID, zone, section, r, u, no, at >= 0 && at < 5 ? { word: letter('ULSAN'[at], from(MID, at * 2 - 4, u, MID.off + r * MID.tread), r, 9.8, 2.5, 13.5) } : {}), { gaps: wide });
  }
  for (const [zone, section, a, b] of UPPER) for (let r = 0; r < TOP.rows; r++) {
    const mid = (a + b) / 2;
    const gaps = r < GATE.rows ? [[mid, GATE.wide / 2 + 0.25]] : [];
    const board = SCREEN[zone];
    // Bare steps lie round the screen in the south. In the north seats go on behind it.
    const behind = (u) => board && r >= SCREEN.rows && Math.abs(u - board) < (zone === 'S' ? 2 : 1.55);
    fill(TOP, r, a, b, TOP.pitch, (u, no) => { if (zone === 'N' || !behind(u)) put(TOP, zone, section, r, u, no, behind(u) ? { hid: true } : {}); }, { gaps });
  }

  // Names float over the middle of a section.
  for (const list of Map.groupBy(seats, (s) => s.zone + s.section).values()) {
    const { zone, section, level, kind } = list[0];
    const rows = [...new Set(list.map((s) => s.row))].sort((a, b) => a - b);
    const row = rows[Math.floor(rows.length * 0.45)];
    const near = list.filter((s) => s.row === row);
    const middle = near.reduce((sum, s) => sum.add(p.set(s.x, s.y, s.z)), new THREE.Vector3()).divideScalar(near.length);
    labels.push({ text: kind === 'SOFA' ? '소파석' : level === 2 ? `${parseInt(section, 10)}게이트` : `${zone}${section}`, zone, section, at: middle.setY(middle.y + 2.2) });
  }
  return { seats, labels };
}

const chance = (i) => { const n = Math.sin(i * 12.9898) * 43758.5453; return n - Math.floor(n); };
// Middle stand: deep blue at the front that breaks up into bright blue toward the back. Upper
// stand, as renewed in 2025: blue below, red ones strewn over its middle, dark red on top.
export function seatColor(s, i, color) {
  const r = chance(i);
  const tone = 0.93 + chance(i + 0.5) * 0.14;
  if (s.kind === 'SOFA') return color.set('#E9E8EC');
  if (s.kind === 'LOUNGE') return color.set('#46536B').multiplyScalar(tone);
  if (s.word === 1) return color.set('#F3F5F7');
  if (s.word === 2) return color.set('#20252F').multiplyScalar(tone);
  if (s.level === 0) return color.set(s.kind === 'STAND' ? '#2256D2' : s.kind === 'TABLE' ? '#2F70EA' : '#2760E2').multiplyScalar(tone);
  if (s.level === 1) {
    if (s.zone === 'E' && s.section > 12 && s.section < 23) return color.set('#2760E2').multiplyScalar(tone);
    const k = (s.row - 1.5) / 11.5;
    return color.set(s.row > 13 || r < k ** 1.3 ? '#2690FF' : r < k * 1.3 ? '#2274EE' : '#1E4FC8').multiplyScalar(tone);
  }
  if (s.row > 11) return color.set(s.row === 12 && r > 0.72 ? '#2A45B8' : '#9C2140').multiplyScalar(tone);
  const red = s.row < 3 ? 0 : s.row > 10 ? 0.55 : 0.05 + 0.13 * ((s.row - 3) / 7);
  // Red ones tend to stand in small groups, one behind the other.
  const group = chance(Math.floor(s.u * 16) * 31 + Math.floor(s.row / 2) * 7);
  return color.set(group < red || r < red * 0.35 ? '#DC2B3C' : '#2A45B8').multiplyScalar(tone);
}
