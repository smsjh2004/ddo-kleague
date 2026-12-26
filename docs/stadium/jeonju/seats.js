// Sections, rows, seats and prices of 전주월드컵경기장. plan.js has the numbers; this file puts
// them in place. Heights come from the step heights https://myseatcheck.com measured and from
// a photo with the lines of the pitch as a ruler.
import * as THREE from '../three.js';
import { FAN, PLAN } from './plan.js';
import { half, SIDE, spot, turnOf } from './ring.js';

export const CELL = 0.49;
export const AISLE = 1.2;
const step = (rows, off, y, tread, rise) => ({ rows, off, y, tread, rise });
// Lower stand, the five rows (nine in the west) at the front of the upper one, and the rest of
// it behind a walkway.
export const LOW = step(24, 0, 1.2, 0.8, 0.3);
export const LIP = step(5, 19.6, 11.2, 0.8, 0.49);
export const LIPW = step(9, 19.6, 11.2, 0.8, 0.49);
export const HIGH = step(31, 25.4, 14.2, 0.8, 0.49);
export const HIGHN = step(26, 25.4, 14.2, 0.8, 0.52);
export const HIGHW = step(23, 28.6, 16.16, 0.8, 0.49);
// The middle of the west: benches in front, then deeper steps on the same slope.
export const BENCH = step(7, 0, 1.2, 0.8, 0.3);
export const CENTRE = step(11, 6.8, 3, 1.127, 0.5);
export const DESK = step(9, 6.8, 3, 1.38, 0.6);
export const CORNER = step(10, 0.2, 1.2, 1.9, 0.69);
// One row at a counter in front of the upper stands, and the terrace over the sky boxes.
export const COUNTER = step(1, 18.7, 10.71, 0.9, 0);
export const TERRACE = step(2, 23.6, 14.2, 1.7, 0.5);
export const BOX = { front: 18.9, glass: 21.6, y: 10.7, top: 13.7, rooms: 7, half: 26.5, seats: [8, 7] };
export const TUNNEL = 3.5;
// Half the middle of the west as far as its aisles, and where the upper stands beside it begin.
export const MIDDLE = 34.35;
export const WING = 33.2;
// Ways in under the last three rows of tables there, between two aisles.
export const PORCH = { from: 26.97, to: 30.1, row: 6 };
// The way for cars through every corner, under the sixth row of tables.
export const DRIVE = { wide: 3.4, rows: 5 };
export const floorOf = (tier, row) => tier.y + row * tier.rise;

export const ZONES = { W: 'W석', E: 'E석', N: 'N석', S: 'S석(원정석)' };
export const TINT = { W: '#7B4FB5', E: '#0E7A50', N: '#1B9A5E', S: '#C98A00' };
// Members' price for an adult in 2026, https://hyundai-motorsfc.com/ticket
const KINDS = {
  E: ['E 일반', 15000], N: ['N 일반', 15000], S: ['S 중립', 15000], AWAY: ['S 원정', 15000], EC: ['E 센터', 20000],
  W1: ['W 일반', 22000], W2: ['W 일반', 20000], WV: ['W 밸류', 27000], AB: ['A 벤치', 31000], HB: ['H 벤치', 37000], WC: ['W 센터', 44000],
  CT: ['코너 테이블', 30000], ET: ['E 테이블', 30000], WF: ['W 패밀리', 35000], WT: ['W 테이블', 35000],
  AT: ['A 테이블', 41000], AP: ['A 커플', 41000], HT: ['H 테이블', 44000], HP: ['H 커플', 44000], BOX: ['스카이박스', null], NONE: ['W석', null],
};
export const kindOf = (s) => KINDS[s.kind][0];
export const priceOf = (s) => KINDS[s.kind][1];
const KIND = { E1D: 'EC', E1E: 'EC', W1A: 'WV', W1B: 'WV', W1P: 'W1', W1Q: 'W1', W1C: 'HB', W1D: 'HB', W1M: 'AB', W1N: 'AB', W1G: 'WC', W1H: 'WC', W1J: 'WC', W1F: 'HT', W1K: 'AT', W5F: 'HP', W5K: 'AP', W1L: 'WF' };
const AWAY = ['1A', '1B', '1C', '2A', '2B', '2C', '2D', '2E', '2F'];

// Side tables by the letter the club gives them. Addresses take no Korean, so they are 3A to 3H.
const FANNED = [['3A', '가', 'W', 3, 'left'], ['3B', '나', 'W', 5, 'right'], ['3C', '다', 'N', 5, 'left'], ['3D', '라', 'N', 7, 'right'], ['3E', '마', 'E', 7, 'left'], ['3F', '바', 'E', 1, 'right'], ['3G', '사', 'S', 1, 'left'], ['3H', '아', 'S', 3, 'right']];
const HANGUL = Object.fromEntries(FANNED.map(([id, name]) => [id, name]));
export function nameOf(s) {
  const [group, letter] = s.section;
  if (group === '3') return `코너 테이블 ${HANGUL[s.section]}구역`;
  if (group === '4') return `스카이박스 ${letter.charCodeAt(0) - 64}번 방`;
  if (group === '5') return kindOf(s);
  if (group === '6') return `${kindOf(s)} (2${letter} 앞)`;
  if (group === '7') return `${kindOf(s)} 2${letter}구역`;
  if (group === '8') return 'W석 1C구역 뒤';
  if (group === '9') return `S석 ${letter === 'C' ? 1 : 2}${letter}구역`;
  return `${s.zone}석 ${s.section}구역`;
}
// Rows behind tables go by letters there; side tables and couples go by table.
export function rowNameOf(s) {
  const [group] = s.section;
  if (group === '4' || group === '8') return '';
  if (group === '3') return ` ${s.line}번 테이블 ${s.no}번`;
  if (group === '5') return ` ${s.section === '5F' ? 'H' : 'A'}${s.line}`;
  if (s.zone === 'W' && (s.section === '1F' || s.section === '1K')) return ` ${'ABCDEFGH'[s.line - 1]}열 ${s.no}번`;
  return ` ${s.line}열 ${s.no}번`;
}

// Where the sections stand: from the left end as seen toward the pitch, that is from the
// highest metre down. A number instead of a name leaves that many metres free.
const abc = (tier, letters) => [...letters].map((c) => `${tier}${c}`);
const FRONTS = [
  ['E', LOW, abc(1, 'ABCDEFGH')], ['N', LOW, abc(1, 'ABCDEF')], ['S', LOW, abc(1, 'ABCDEF')],
  ['W', LOW, ['1A', '1B', 71.2 - 2 * AISLE, '1P', '1Q']],
  ['W', BENCH, ['1C', '1D', 2 * TUNNEL - 2 * AISLE, '1M', '1N']],
  ['E', LIP, abc(2, 'BDFHKMPR')], ['N', LIP, abc(2, 'BDFHKM')], ['S', LIP, abc(2, 'BDFHKM')],
  ['W', LIPW, ['2B', '2D', 2 * WING - 2 * AISLE, '2P', '2R']],
  ['E', HIGH, abc(2, 'ACEGJLNQS')], ['N', HIGHN, abc(2, 'ACEGJLN')], ['S', HIGHN, abc(2, 'ACEGJLN')], ['W', HIGHW, abc(2, 'ACEGJLNQS')],
];
// Those in the middle of the west by hand: left end and the row they begin with.
const PLACED = [['1G', CENTRE, 12, 1], ['1H', CENTRE, 3.92, 2], ['1J', CENTRE, -5.1, 0], ['1F', DESK, 25.9, 1], ['1K', DESK, -12.7, 1]];

export function seatList() {
  const seats = [];
  const labels = [];
  const aisles = [];
  const gates = [];
  const desks = [];
  // Floors: for every group of sections, side and tier, the spans of each row in metres.
  const floors = [];
  const p = new THREE.Vector3();
  const put = (zone, side, tier, row, m, section, line, no, more = {}) => {
    const off = tier.off + (row + 0.45) * tier.tread + (more.back ?? 0);
    const y = floorOf(tier, row);
    spot(side, m, off, y, p);
    const level = Number(tier.y > 10);
    const kind = more.kind ?? KIND[zone + section] ?? (zone === 'W' && level ? 'W2' : zone);
    const away = zone === 'S' && AWAY.includes(section);
    seats.push({ x: p.x, y, z: p.z, t: Math.atan2(p.z, p.x), ry: turnOf(side), m, off, side, zone, section, line, no, row, level, tier, back: false, open: true, home: zone === 'N' && !level && section[0] === '1', away, table: 0, ...more, kind: away ? 'AWAY' : kind });
    return seats.at(-1);
  };
  const block = (zone, tier, section, left, from, scale, floor) => {
    const plan = PLAN[zone + section];
    const [cell, gap] = [CELL * scale, AISLE * scale];
    const edge = (c) => left - c * cell - plan.cuts.filter((cut) => cut <= c).length * gap;
    plan.cuts.forEach((c) => aisles.push({ side: SIDE[zone], tier, m: edge(c) + gap / 2 }));
    plan.rows.forEach((spans, i) => {
      const row = from + i;
      for (const { from: a, count, first, step: way } of spans) {
        for (let k = 0; k < count; k++) {
          // Cloth lies over these seats of the south, between both sets of fans. They are a
          // section of their own, so that the open part of 1C can be picked alone.
          const shut = zone === 'S' && (section === '2G' ? a === 0 : (section === '1C' || section === '2F') && a + k > 12);
          const desk = zone === 'W' && (section === '1F' || section === '1K');
          const line = zone === 'W' && section === '1K' ? 8 - i : i + 1;
          put(zone, SIDE[zone], tier, row, edge(a + k) - cell / 2, shut ? `9${section[1]}` : section, line, first + way * k, { ...(shut ? { open: false, away: false } : {}), ...(desk ? { table: 1, back: 0.2 } : {}) });
        }
        if (tier === DESK && count > 27) floor[row].push([edge(26) - cell, edge(a)], [edge(count - 1) - cell, edge(27)]);
        else floor[row].push([edge(a + count - 1) - cell, edge(a)]);
      }
    });
    return edge(plan.cells - 1) - cell;
  };
  for (const [zone, tier, list] of FRONTS) {
    const side = SIDE[zone];
    const width = (one) => (typeof one === 'number' ? one : PLAN[zone + one].cells * CELL + PLAN[zone + one].cuts.length * AISLE);
    const all = list.reduce((sum, one) => sum + width(one), 0) + (list.length - 1) * AISLE;
    // Where the charts ask for more than the side has room for, seats stand a little closer.
    let scale = 1;
    if (tier === LOW) {
      let left = all / 2;
      for (const one of list) {
        if (typeof one !== 'number') PLAN[zone + one].rows.forEach((spans, r) => spans.forEach((s) => {
          for (const c of [s.from, s.from + s.count]) scale = Math.min(scale, (half(side, r * tier.tread) - 0.1) / Math.abs(left - c * CELL - (c ? PLAN[zone + one].cuts.length * AISLE : 0)));
        }));
        left -= width(one) + AISLE;
      }
    }
    const rows = Array.from({ length: tier.rows }, () => []);
    let left = (all / 2) * scale;
    list.forEach((one, i) => {
      const from = left;
      if (typeof one === 'number') left -= one * scale;
      else left = block(zone, tier, one, left, 0, scale, rows);
      if (tier.y > 14) {
        // The way in lies in the rows that have a gap, in the middle of the section.
        const open = one === '2J' && zone === 'W' ? [from - 12.5 * CELL, from - 20.5 * CELL] : null;
        const spans = PLAN[zone + one].rows[0];
        const hole = open ?? (one === '2L' && zone === 'W' ? [from - 10 * CELL, from - 18 * CELL] : spans.length > 1 ? [from - spans[0].count * CELL, from - spans[1].from * CELL] : null);
        if (hole) gates.push({ side, tier, m0: hole[1], m1: hole[0], deep: 4, zone, name: one });
        // The closed rows in the middle of the west have floors too.
        if (zone === 'W' && (one === '2J' || one === '2L')) rows.forEach((r, k) => { if (k < 15) r.push(...(k < 4 ? [[hole[0], from], [left, hole[1]]] : [[left, from]])); });
      }
      if (i < list.length - 1) aisles.push({ side, tier, m: left - (AISLE * scale) / 2 });
      left -= AISLE * scale;
    });
    if (tier === LOW) rows.forEach((r, k) => {
      const [lo, hi] = [Math.min(...r.map((s) => s[0])), Math.max(...r.map((s) => s[1]))];
      const end = half(side, (k + 0.5) * tier.tread);
      r.push([-end, lo], [hi, end]);
    });
    floors.push({ side, tier, rows });
  }
  for (const [section, tier, left, from] of PLACED) {
    const rows = Array.from({ length: tier.rows }, () => []);
    const right = block('W', tier, section, left, from, 1, rows);
    // The same floor goes on in front of a section that begins further back.
    for (let r = 0; r < from; r++) rows[r].push([right, left]);
    floors.push({ side: 4, tier, rows });
  }
  for (const m of [12.6, 4.5, -4.5, -12.1]) aisles.push({ side: 4, tier: CENTRE, m });

  // Couples in front of both blocks of tables: twelve tables for two. Seen toward the pitch
  // the home side counts from the right, the away side from the left.
  for (const [section, left] of [['5F', 25.9], ['5K', -12.7]]) for (let c = 0; c < 12; c++) for (const k of [0, 1]) {
    put('W', 4, DESK, 0, left - 0.53 - c * 1.06 - (k - 0.5) * 0.5, section, section === '5F' ? 12 - c : c + 1, k + 1, { table: 2, back: 0.2 });
  }
  // Four at a table on eight steps in the family seats, counted on a photo.
  for (let r = 1; r < 9; r++) for (let k = 0; k < 4; k++) put('W', 4, DESK, r, -31.45 - 0.3 - k * 0.68, '1L', r, 4 - k, { table: 1, back: 0.35 });
  floors.push({ side: 4, tier: DESK, rows: Array.from({ length: 9 }, () => [[-MIDDLE, -31.3]]) });
  // On the home side the club sells neither the tables over the way in nor the narrow block
  // beside it.
  const spare = { open: false, kind: 'NONE' };
  for (let r = PORCH.row; r < 9; r++) for (let k = 0; k < 6; k++) put('W', 4, DESK, r, 30 - (k + 0.5) * CELL, '8B', r, k + 1, { ...spare, table: 1, back: 0.2 });
  floors.push({ side: 4, tier: DESK, rows: Array.from({ length: 9 }, (_, r) => (r < PORCH.row ? [] : [[PORCH.from, PORCH.to]])) });
  for (let r = 8; r < 24; r++) for (let k = 0; k < 6; k++) put('W', 4, LOW, r, MIDDLE - 0.05 - (k + 0.5) * CELL, '8A', r + 1, 6 - k, spare);
  // The aisles between all of these, on the slope of the stand beside them.
  floors.push({ side: 4, tier: LOW, rows: Array.from({ length: 24 }, (_, r) => (r < 8 ? [[MIDDLE, 35.6], [-35.6, -MIDDLE]] : [[25.9, PORCH.from], [PORCH.to, 35.6], [-PORCH.from, -25.95], [-31.3, -PORCH.to], [-35.6, -MIDDLE]])) });
  for (const m of [26.45, 30.72]) aisles.push({ side: 4, tier: LOW, m }, { side: 4, tier: LOW, m: -m });

  // Side tables. Their rows keep clear of the way for cars and of the neighbouring stand.
  for (const [section, , zone, side, hand] of FANNED) {
    const rows = FAN[hand];
    const pitch = 0.46;
    let table = 25;
    rows.forEach((spans, r) => {
      table -= spans.length;
      const off = CORNER.off + r * CORNER.tread;
      const end = half(side, off) - 0.55;
      const first = Math.min(...spans.map((s) => s.from));
      const last = Math.max(...spans.map((s) => s.from + s.count));
      spans.forEach(({ from, count }, i) => {
        // Seen toward the pitch, 'left' ones start at the left end of the corner.
        const m = hand === 'left' ? end - (from - first) * pitch : -end + (last - from) * pitch;
        for (let k = 0; k < count; k++) put(zone, side, CORNER, r, m - (k + 0.5) * pitch, section, table + i, k + 1, { table: 3, kind: 'CT', back: 0.35 });
        desks.push({ side, m: m - (count * pitch) / 2, off: off + 0.62, y: floorOf(CORNER, r), long: count * pitch - 0.04, kind: 'box' });
      });
    });
  }

  // A counter along the front of the upper stands. The club's map shows it in front of these
  // sections; how many seats it has there is ours, 168 in the west with the terrace.
  for (const [zone, letters] of [['E', 'BDFHKMPR'], ['W', 'BDPR']]) for (const letter of letters) {
    const those = seats.filter((s) => s.zone === zone && s.section === `2${letter}` && s.line === 1).map((s) => s.m);
    const [lo, hi] = [Math.min(...those), Math.max(...those)];
    const n = zone === 'W' ? 14 : Math.floor((hi - lo) / 0.78 / 2) * 2;
    for (let k = 0; k < n; k++) put(zone, SIDE[zone], COUNTER, 0, hi - ((k + 0.5) * (hi - lo)) / n, `6${letter}`, 1, n - k, { table: 1, kind: `${zone}T`, back: 0.12 });
    desks.push({ side: SIDE[zone], m: (lo + hi) / 2, off: COUNTER.off + 0.17, y: COUNTER.y, long: hi - lo + 0.3, kind: 'slab' });
  }
  const quarter = BOX.half / 2;
  [...'FHKM'].forEach((letter, i) => {
    for (const r of [0, 1]) for (let c = 0; c < 7; c++) {
      const m = BOX.half - i * quarter - ((c + 0.5) * quarter) / 7;
      for (const k of [0, 1]) put('W', 4, TERRACE, r, m + (0.5 - k) * 0.72, `7${letter}`, r + 1, 14 - 2 * c - k, { table: 1, kind: 'WT', back: 0.3 });
      desks.push({ side: 4, m, off: TERRACE.off + r * TERRACE.tread + 0.5, y: floorOf(TERRACE, r), long: 1.6, kind: 'slab' });
    }
  });
  // Sky boxes for fifteen each. The map shows seven.
  const wide = (2 * BOX.half) / BOX.rooms;
  for (let i = 0; i < BOX.rooms; i++) BOX.seats.forEach((n, r) => {
    for (let k = 0; k < n; k++) {
      const s = put('W', 4, { off: BOX.front, y: BOX.y, tread: 0.95, rise: 0.25 }, r, BOX.half - (i + 0.5) * wide - (k - (n - 1) / 2) * 0.62, `4${'ABCDEFG'[i]}`, 1, r * 8 + k + 1, { kind: 'BOX' });
      s.level = 1;
    }
  });
  // Desks along every row of tables in the west.
  const rowsAt = Map.groupBy(seats.filter((s) => s.zone === 'W' && ['1F', '1K', '5F', '5K', '1L', '8B'].includes(s.section)), (s) => `${s.section}${s.row}${s.section[0] === '5' ? s.line : s.section === '1K' && s.no > 27}`);
  for (const list of rowsAt.values()) {
    const ms = list.map((s) => s.m);
    const [{ tier, row, section }] = list;
    const [lo, hi] = [Math.min(...ms), Math.max(...ms)];
    desks.push({ side: 4, m: (lo + hi) / 2, off: tier.off + row * tier.tread + 0.24, y: floorOf(tier, row), long: hi - lo + (section[0] === '5' ? 0.46 : 0.5), kind: section === '1L' ? 'slab' : 'mint' });
  }

  // Names float over the middle of a section.
  for (const list of Map.groupBy(seats, (s) => s.zone + s.section).values()) {
    const { zone, section } = list[0];
    const [group, letter] = section;
    if (group === '4' || group === '6' || group === '5' || group === '8' || group === '9') continue;
    const rows = [...new Set(list.map((s) => s.row))].sort((a, b) => a - b);
    const row = rows[Math.floor(rows.length * 0.45)];
    const near = list.filter((s) => s.row === row);
    const middle = near.reduce((sum, s) => sum.add(p.set(s.x, s.y, s.z)), new THREE.Vector3()).divideScalar(near.length);
    labels.push({ text: group === '3' ? HANGUL[section] : group === '7' ? `W2${letter}` : zone + section, zone, section, at: middle.setY(middle.y + 2.2) });
  }
  return { seats, labels, aisles, gates, desks, floors };
}
