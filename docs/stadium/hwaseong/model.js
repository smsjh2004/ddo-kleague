// 화성종합경기타운, built from numbers in metres and matched to the club's seating
// map and to photos. See ../shape.js for the axes.
import * as THREE from '../three.js';
import { DEG, canvas, tubes, typeface } from '../shape.js';
import { adverts, buildBoards, buildCorners, buildGoals, markings, ticket } from '../field.js';
import { lampHeads, poolOf } from '../lights.js';
import { concreteMap, coverCloth, crowd, dugouts, fineMap, gateBoxes, handrail as railing, instancedSeats, seatGeometry, sectionLabels } from '../parts.js';
import { A, B, at, facing, roofAt, sweep } from './ring.js';
import { buildTunnel } from './tunnel.js';
import { buildRoof, buildOutside, facade } from './outside.js';

const { lerp, clamp } = THREE.MathUtils;
// Rows were counted on photos: 8 in front of the walkway, 8 behind it on the long
// sides, 19 behind the goals. The upper stand is on the long sides only: highest in the
// middle and lower toward both ends, see `rowsAt`. Its rows were counted on photos of
// both sides. (The club speaks of 35,270 seats; this comes to a little less.)
const INNER = { rows: 8, off: 0, y: 1.7, tread: 0.8, rise: 0.36 };
const OUTER = { rows: 19, off: 8, y: 5.4, tread: 0.8, rise: 0.42 };
const UPPER = { rows: 25, off: 15, y: 12, tread: 0.8, rise: 0.52 };
const SIDE_ROWS = 8;
const CURB = 0.2;
const handrail = (...rest) => railing({ at }, ...rest);
const PITCH = 0.45;
const WALK = INNER.y + INNER.rows * INNER.rise;
const topOf = (tier, rows = tier.rows) => [tier.off + rows * tier.tread, tier.y + rows * tier.rise];
const [SIDE_OFF, SIDE_Y] = topOf(OUTER, SIDE_ROWS);
const [END_OFF, END_Y] = topOf(OUTER);

// Zones, section numbers and prices follow the club's 2026 ticket guide:
// https://www.hwaseongfc.com/ticket/ticket.php
// Section widths were measured on its seating map, along each stand from its
// middle: [sections, edges]. East runs north to south, south runs east to west,
// west runs south to north.
const MAP = {
  E: {
    outer: [[2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26], [-215, -181, -121.5, -100, -67, -34.5, -14, 11.5, 35.5, 67.5, 99.5, 121, 181, 215]],
    inner: [[1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25], [-190, -172, -139, -98.5, -66.5, -33.5, -12, 11.5, 35.5, 67, 98, 139, 171, 190]],
    gates: [[4, 9], [8, 10], [14, 11], [20, 12], [24, 13]],
  },
  S: {
    outer: [[2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 21], [-215, -181, -151, -104, -73, -25, 25, 73, 101, 149, 177, 215]],
    inner: [[1, 3, 5, 7, 9, 11, 13, 15, 17, 19], [-188, -175, -151, -103, -73, -25, 25, 73, 102, 148, 168]],
    gates: [[2, 14], [6, 15], [10, 16], [14, 17], [18, 18], [21, 19]],
  },
  W: {
    // 0 is the players' tunnel, with the guests' balcony above it.
    outer: [[2, 4, 6, 8, 10, 12, 0, 15, 17, 19, 21, 23, 25], [-215, -181, -122, -99, -62, -38, -16, 17.5, 40, 64, 101, 122, 181, 215]],
    inner: [[1, 3, 5, 7, 9, 11, 0, 14, 16, 18, 20, 22, 24], [-190, -171, -139, -98, -67, -38, -16, 17.5, 38, 67, 100, 139, 171, 190]],
    gates: [[4, 20], [8, 21], [19, 1], [23, 2]],
  },
};
const flipped = ([names, edges]) => [names.map(() => 0), edges.map((e) => -e).reverse()];
MAP.N = { outer: flipped(MAP.S.outer), inner: flipped(MAP.S.inner), gates: [[0, 3], [2, 4], [4, 5], [6, 6], [8, 7], [10, 8]] };
const HALF = 215;

// Angle against walked distance on the line of the walkway.
const WALKED = (() => {
  const N = 7200;
  const list = [0];
  const a = at(0, OUTER.off);
  const b = new THREE.Vector3();
  for (let i = 1; i <= N; i++) {
    at((i / N) * 2 * Math.PI, OUTER.off, 0, b);
    list.push(list[i - 1] + a.distanceTo(b));
    a.copy(b);
  }
  return list;
})();
// The four stands are equally long on the map, so each takes a quarter of the ring.
const QUARTER = WALKED[WALKED.length - 1] / 4;
function angle(zone, mark) {
  const turns = { E: 0, S: 1, W: 2, N: 3 }[zone];
  const total = QUARTER * 4;
  const raw = turns * QUARTER + (mark / HALF) * (QUARTER / 2);
  const want = (raw + total) % total;
  let lo = 0;
  let hi = WALKED.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (WALKED[m] <= want) lo = m; else hi = m; }
  const t = ((lo + (want - WALKED[lo]) / (WALKED[hi] - WALKED[lo])) / (WALKED.length - 1)) * 2 * Math.PI;
  return raw < 0 ? t - 2 * Math.PI : t;
}
const SIDES = ['W', 'E'];
// Where an upper stand ends: its end wall runs back at a slant, and the
// triangular corner sections fill the ground outside it.
const slant = (zone, sign) => {
  const near = angle(zone, sign * 181);
  const far = angle(zone, sign * 215);
  return (off) => lerp(near, far, clamp((off - SIDE_OFF) / (END_OFF - SIDE_OFF), 0, 1));
};
const sideRange = (zone) => [slant(zone, -1), slant(zone, 1)];
// Rows of an upper stand at a point between its ends, whole or not, where k is 0 at one end
// and 1 at the other. Counted on a photo of the east stand at nine places (24 beside the
// broadcast box, 21 halfway, 16 at three quarters, 14 at the end); the west one agrees.
const rowsAt = (k) => 14 + (UPPER.rows - 14) * (1 - Math.min(Math.abs(2 * k - 1), 1) ** 1.5);
const LAST = rowsAt(1);
// How far along the stand an angle is, `off` metres out.
const along = (zone, t, off) => { const [a, z] = sideRange(zone).map((edge) => edge(off)); return (t - a) / (z - a); };
// The top edge above any angle around the ground; past its ends an upper stand stays as low as there.
const crest = (t) => {
  const zone = Math.cos(t) > 0 ? 'E' : 'W';
  const k = clamp(along(zone, zone === 'E' ? Math.atan2(Math.sin(t), Math.cos(t)) : ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), 99), 0, 1);
  return topOf(UPPER, rowsAt(k));
};

// Treads are darker toward the riser behind them, where seats keep the light out.
const steps = (tier, from = 0, to = tier.rows) => () => {
  const pts = [[tier.off + from * tier.tread, tier.y + from * tier.rise, 0.95]];
  for (let r = from; r < to; r++) {
    pts.push([tier.off + (r + 1) * tier.tread, tier.y + r * tier.rise, 0.5]);
    pts.push([tier.off + (r + 1) * tier.tread, tier.y + (r + 1) * tier.rise, 0.95]);
  }
  return pts;
};
// The same for an upper stand: rows end where they meet its sloping top edge.
const upperSteps = (zone) => (t) => {
  const n = rowsAt(along(zone, t, 0));
  const pts = [[UPPER.off, UPPER.y, 0.95]];
  for (let r = 0; r < UPPER.rows; r++) {
    const end = UPPER.off + Math.min(r + 1, n) * UPPER.tread;
    pts.push([end, UPPER.y + Math.min(r, n) * UPPER.rise, 0.5], [end, UPPER.y + Math.min(r + 1, n) * UPPER.rise, 0.95]);
  }
  return pts;
};

// The slanted wall between an upper stand and the corner section beside it.
function endWall(edge) {
  const bank = (off) => (off <= END_OFF ? OUTER.y + ((off - OUTER.off) / OUTER.tread) * OUTER.rise : END_Y) - 0.2;
  const deck = (off) => UPPER.y + (Math.max(0, off - UPPER.off) / UPPER.tread) * UPPER.rise + 1.1;
  const [endOff, endY] = topOf(UPPER, LAST);
  const tri = [];
  let last = null;
  for (let off = SIDE_OFF; off <= endOff + 1.6; off += 0.8) {
    const t = edge(off);
    const next = [at(t, off, bank(off)), at(t, off, Math.min(deck(off), endY + 1.1))];
    if (last) tri.push(last[0], last[1], next[0], last[1], next[1], next[0]);
    last = next;
  }
  const g = new THREE.BufferGeometry().setFromPoints(tri);
  g.computeVertexNormals();
  return g;
}

// Grass, running track and apron, painted at 14 px per metre.
function groundTexture() {
  const S = 14;
  const W = 130;
  const H = 210;
  return canvas(W * S, H * S, (c, w, h) => {
    c.scale(S, S);
    c.translate(W / 2, H / 2);
    c.fillStyle = '#3F7F70';
    c.fillRect(-W / 2, -H / 2, W, H);
    const oval = (r) => {
      c.beginPath();
      c.arc(0, 42.2, r, 0, Math.PI);
      c.arc(0, -42.2, r, Math.PI, 2 * Math.PI);
      c.closePath();
    };
    c.fillStyle = '#A9524A';
    oval(46.6);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)';
    c.lineWidth = 0.09;
    for (let i = 0; i <= 8; i++) { oval(36.6 + i * 1.22); c.stroke(); }
    // The half circles behind the goals are track surface too; grass fills the middle.
    c.fillStyle = '#B35B51';
    oval(36.4);
    c.fill();
    c.save();
    oval(36.4);
    c.clip();
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 ? '#33702A' : '#457F35';
      c.fillRect(-36.5, -57 + i * 9.5, 73, 9.6);
    }
    for (let i = 0; i < 8; i += 2) { c.fillStyle = 'rgba(190,230,120,.07)'; c.fillRect(-34 + i * 8.5, -57, 8.5, 114); }
    c.fillStyle = 'rgba(20,60,10,.05)';
    for (let i = 0; i < 9000; i++) c.fillRect(Math.random() * 73 - 36.5, Math.random() * 114 - 57, 0.35, 0.9);
    // Worn grass in the goal mouths and round the centre spot.
    for (const [x, z, r] of [[0, -50, 5], [0, 50, 5], [0, -41.5, 2], [0, 41.5, 2], [0, 0, 3]]) {
      const g = c.createRadialGradient(x, z, 0, x, z, r);
      g.addColorStop(0, 'rgba(150,140,70,.3)');
      g.addColorStop(1, 'rgba(150,140,70,0)');
      c.fillStyle = g;
      c.fillRect(x - r, z - r, 2 * r, 2 * r);
    }
    c.restore();
    markings(c);
  });
}

// Under floodlight the pitch is the brightest place, and the back rows the darkest.
export const POOL = poolOf(A, B);
export const ZONES = { W: 'W석', E: 'E석', R: 'R석(서포터즈석)', S: 'S석(원정석)' };
export const TINT = { W: '#D9480F', E: '#23833F', R: '#F2C200', S: '#0B86D0' };
export const priceOf = (s) => (s.zone !== 'W' ? 12000 : [10, 12, 15, 17].includes(s.section) ? 20000 : 15000);
// The supporters' own stand on the track, behind the north goal: eight blocks of
// ten seats, painted with one letter each.
const TERRACE = { rows: 7, z: -58.5, y: 1.5, tread: 0.85, rise: 0.38, half: 21 };
const LETTERS = {
  H: ['11000011', '11000011', '11111111', '11000011', '11000011'], W: ['11000011', '11011011', '11011011', '11111111', '01100110'],
  A: ['00111100', '01100110', '11111111', '11000011', '11000011'], S: ['01111111', '11000000', '01111110', '00000011', '11111110'],
  E: ['11111111', '11000000', '11111100', '11000000', '11111111'], O: ['01111110', '11000011', '11000011', '11000011', '01111110'],
  N: ['11100011', '11110011', '11011011', '11001111', '11000111'], G: ['01111111', '11000000', '11001111', '11000011', '01111111'],
};

// Places along an upper stand, from 0 in its middle to 1 at its ends, read off the photos:
// the gates, the aisles, and the edges of the blocks in the middle (three red ones in the
// west, a brown one in the east).
const DOORS = [0.122, 0.352, 0.67, 0.945];
const AISLES = { W: [0.105, 0.255, 0.53, 0.82, 1], E: [0.105, 0.31, 0.53, 0.82, 1] };
const both = (zone, list) => [...list.map((u) => -u).reverse(), ...list].map((u) => angle(zone, u * 181));
const RED = both('W', [0.044, 0.105]);
const BESIDE = both('W', [0.091]);
const MIDDLE = Math.sin(angle('E', 0.105 * 181));
// The broadcast box over the back rows of the east stand: it stands straight, 90 m east.
const BOX = { x: A + UPPER.off + 17.4, half: 20.5, y: UPPER.y + 21 * UPPER.rise, base: 1.1, tall: 5.4, deep: 5.2 };

function seatList() {
  const seats = [];
  const gates = [];
  const labels = [];
  const p = new THREE.Vector3();
  // One row between two angles, with half an aisle left free at each end.
  const fill = (tier, row, t0, t1, tag, gate) => {
    const off = tier.off + (row + 0.45) * tier.tread;
    const y = tier.y + row * tier.rise;
    const length = at(t0, off).distanceTo(at(t1, off));
    const n = Math.floor((length - 1.1) / PITCH);
    for (let k = 0; k < n; k++) {
      const t = lerp(t0, t1, 0.5 + ((k - (n - 1) / 2) * PITCH) / length);
      at(t, off, y, p);
      if (gate && row < 5 && Math.abs((t - gate.t) * (length / (t1 - t0))) < 1.9) continue;
      seats.push({ x: p.x, y, z: p.z, t, ry: facing(t), row, ...tag });
    }
  };
  for (const [zone, { outer, inner, gates: doors }] of Object.entries(MAP)) {
    const open = zone !== 'N';
    const side = SIDES.includes(zone);
    for (const [tier, [names, edges]] of [[INNER, inner], [OUTER, outer]]) {
      const back = tier === OUTER;
      names.forEach((section, i) => {
        if (zone === 'W' && !section) return;
        const [t0, t1] = [angle(zone, edges[i]), angle(zone, edges[i + 1])];
        const door = back && doors.find(([name]) => name === (zone === 'N' ? i : section));
        let gate = null;
        if (door) {
          const t = lerp(t0, t1, 0.5);
          gate = { t, tier, row: 0, number: door[1], zone };
          gates.push(gate);
        }
        const corner = side && back && (i === 0 || i === names.length - 1);
        const rows = !back ? INNER.rows : side && !corner ? SIDE_ROWS : OUTER.rows;
        const edge = corner && slant(zone, i ? 1 : -1);
        const away = zone === 'S' && Math.abs(edges[i] + edges[i + 1]) < 110;
        for (let row = 0; row < rows; row++) {
          const line = row + 1;
          const tag = { zone, section, level: 0, line, open, away, back };
          const cutAt = corner && row >= SIDE_ROWS ? edge(tier.off + (row + 0.5) * tier.tread) : null;
          if (cutAt === null) fill(tier, row, t0, t1, tag, gate);
          else fill(tier, row, i ? cutAt : t0, i ? t1 : cutAt, tag, null);
        }
        if (open) {
          const mid = lerp(t0, t1, corner ? (i ? 0.62 : 0.38) : 0.5);
          const row = !back ? 4 : side ? 5 : 9;
          labels.push({ text: `${zone}${section}`, zone, section, at: at(mid, tier.off + row * tier.tread, tier.y + row * tier.rise + 2.3) });
        }
      });
    }
  }
  for (const zone of SIDES) {
    const [from, to] = sideRange(zone);
    const edges = both(zone, AISLES[zone]);
    both(zone, DOORS).forEach((t, i) => gates.push({ t, tier: UPPER, row: 2, number: (zone === 'W' ? 22 : 30) + i, zone }));
    if (zone === 'W') edges.splice(5, 0, ...RED.slice(1, 3));
    for (let row = 0; row < UPPER.rows; row++) {
      const off = UPPER.off + (row + 0.45) * UPPER.tread;
      const all = [from(off), ...edges, to(off)];
      for (let b = 0; b < all.length - 1; b++) {
        const before = seats.length;
        fill(UPPER, row, all[b], all[b + 1], { zone, section: 0, level: 1, line: row + 1, open: false, away: false, back: true });
        for (let k = seats.length - 1; k >= before; k--) if (row + 1 > rowsAt(along(zone, seats[k].t, off)) || (Math.abs(seats[k].z) < BOX.half + 0.3 && seats[k].x > BOX.x - 0.4)) seats.splice(k, 1);
        if (row < 2 || row > 6) continue;
        const near = gates.filter((g) => g.tier === UPPER && g.zone === zone).map((g) => at(g.t, off));
        for (let k = seats.length - 1; k >= before; k--) if (near.some((v) => Math.hypot(v.x - seats[k].x, v.z - seats[k].z) < 1.8)) seats.splice(k, 1);
      }
    }
  }
  for (let row = 0; row < TERRACE.rows; row++) {
    for (let k = 0; k < 80; k++) {
      const block = Math.floor(k / 10);
      const x = (block - 3.5) * (TERRACE.half / 4) + ((k % 10) - 4.5) * PITCH;
      const line = LETTERS['HWASEONG'[block]][TERRACE.rows - 1 - row];
      seats.push({ x, y: TERRACE.y + row * TERRACE.rise, z: TERRACE.z - (row + 0.45) * TERRACE.tread, t: 1.5 * Math.PI, ry: 0, level: 0, row, zone: 'R', patch: 'R', home: true, section: Math.floor(k / 20) + 1, line: row + 1, open: true, away: false, back: false, lit: line?.[(k % 10) - 1] === '1' });
    }
  }
  for (let i = 0; i < 4; i++) labels.push({ text: `R${i + 1}`, zone: 'R', section: i + 1, at: new THREE.Vector3((i - 1.5) * (TERRACE.half / 2), 6.3, TERRACE.z - 3) });
  return { seats, gates, labels };
}

// Grey seats with loose mustard and cream patches, and a red block in the middle
// of the upper west stand, as in the photos.
function seatColor(s, i, color) {
  const n = Math.sin(i * 12.9898) * 43758.5453;
  const r = n - Math.floor(n);
  if (s.zone === 'R') return color.set(s.lit ? '#F0702A' : '#1F3F7A');
  if (s.level === 1 && Math.abs(Math.sin(s.t)) < MIDDLE) return color.set(s.zone === 'W' ? (s.row > 17 ? '#2C3B63' : '#A23B34') : '#97807B');
  const patch = Math.sin(s.t * 23 + s.row * 0.35) * Math.sin(s.t * 9 - s.row * 0.5 + 2);
  if (patch > 0.52 && r > 0.3) color.set(r > 0.75 ? '#E6CDB0' : '#C99A4C');
  else color.set(r > 0.82 ? '#9FA5AE' : r > 0.3 ? '#C6CAD0' : '#B4B9C1');
  // Back rows sit in the shade of the roof or the deck above.
  const depth = s.level ? s.row / UPPER.rows : s.back ? s.row / OUTER.rows : 0;
  return color.multiplyScalar(1 - 0.34 * depth);
}

// Seat covers: printed cloth laced over the closed seats in the middle of the upper west
// stand, a blazon in the middle of each block and strips above and below it.
function covers(group, kit) {
  // The outer blocks are narrower than the middle one, and so are their prints.
  const word = (metres, text, size) => {
    const wide = Math.round(metres * 123);
    const px = (size * wide) / 700;
    return coverCloth(wide, 516, kit, '#FFFFFF', (c, h) => { c.font = `700 ${px}px "IBM Plex Sans KR", sans-serif`; c.fillText(text, wide / 2, h / 2 + px * 0.05); });
  };
  const prints = [4, 5.6].map((metres) => {
    const wide = Math.round(metres * 123);
    const k = wide / 700;
    const name = word(metres, '또직관', 205);
    const site = word(metres, 'ddojik.com', 122);
    const blazon = coverCloth(wide, 1200, kit, '#FFFFFF', (c, h) => {
      ticket(c, wide / 2, h * 0.42, 235 * k, '#FFFFFF', kit);
      c.fillStyle = '#FFFFFF';
      c.font = `700 ${195 * k}px "IBM Plex Sans KR", sans-serif`;
      c.fillText('또직관', wide / 2, h * (0.42 + 0.32 * k));
    });
    // [first row, last row, print]
    return [[0.1, 4.5, metres < 5 ? word(2.9, 'ddojik.com', 122) : site], [4.8, 14.8, blazon], [15.1, 19.3, name], [19.6, 23.8, site]];
  });
  const gap = 0.5 / (A + UPPER.off);
  for (let side = 0; side < 3; side++) {
    const [t0, t1] = [RED[side] + gap / 2, RED[side + 1] - gap / 2];
    for (const [from, to, material] of prints[side % 2]) {
      // The lowest one beside a gate is narrower, or the gate would hide its words.
      const [a, b] = from > 1 ? [t0, t1] : [Math.max(t0, BESIDE[0]), Math.min(t1, BESIDE[1])];
      const g = new THREE.PlaneGeometry(1, 1, 16, 40);
      const [v, uv, p] = [g.attributes.position, g.attributes.uv, new THREE.Vector3()];
      for (let i = 0; i < v.count; i++) {
        const [x, y] = [uv.getX(i), uv.getY(i)];
        const row = lerp(from, to, y);
        // It rests on the backs of the seats and hangs a little between them.
        const sag = 0.05 * (1 - Math.cos(row * 2 * Math.PI)) * 0.5 + 0.03 * Math.sin(x * 9 + row) * Math.sin(x * Math.PI);
        at(lerp(a, b, x), UPPER.off + (row + 0.5) * UPPER.tread, UPPER.y + row * UPPER.rise + 1.02 - sag, p);
        v.setXYZ(i, p.x, p.y, p.z);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, material);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
  }
}
function boards(group) {
  const map = adverts();
  const material = new THREE.MeshLambertMaterial({ map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0 });
  // Pitch-side boards: the far touchline from the west stand, and both ends.
  group.add(buildBoards([
    { x: 37.6, z: 0, ry: -Math.PI / 2, long: 96, repeat: 4 },
    ...[-1, 1].flatMap((s) => [-20, 20].map((x) => ({ x, z: s * 56, ry: s > 0 ? Math.PI : 0, long: 24, repeat: 1 }))),
  ], material));
  // Banners behind the supporters and along the front of their stand.
  const words = (w, h, size, back, list) => {
    const m = canvas(w, h, (c) => {
      c.fillStyle = back;
      c.fillRect(0, 0, w, h);
      // Folds where the cloth is tied to its frame.
      for (let x = 0; x < w; x += w / 26) { c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(x, 0, 5, h); c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(x + 7, 0, 8, h); }
      c.fillStyle = '#fff';
      c.font = `700 ${size}px "IBM Plex Sans KR", sans-serif`;
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      list.forEach((t, i) => c.fillText(t, ((i + 0.5) * w) / list.length, h * 0.54));
    });
    return new THREE.MeshLambertMaterial({ map: m, side: THREE.DoubleSide });
  };
  const deep = TERRACE.rows * TERRACE.tread;
  const height = TERRACE.y + TERRACE.rows * TERRACE.rise;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2 * TERRACE.half, 1.9), words(4096, 186, 104, '#DE4A2C', [CLUB, '또직관', CLUB, '또직관']));
  cloth.position.set(0, height + 1.75, TERRACE.z - deep - 0.1);
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(2 * TERRACE.half + 3, 1.1), words(4096, 100, 62, '#E0622B', [CLUB, CLUB, CLUB, CLUB]));
  skirt.position.set(0, 1.35, TERRACE.z + 1.25);
  group.add(cloth, skirt);
  return material;
}

// The screen along the front of both upper stands, as on the photo: a long red panel in the
// middle, then white and red ones by turns, six to each side.
const CLUB = 'HWASEONG FOOTBALL CLUB';
function ribbon(group) {
  const [w, h] = [4096, 64];
  const RED_ONE = ['#E2452B', '#FFFFFF', CLUB];
  const parts = [];
  for (let i = -6; i <= 6; i++) parts.push(i % 2 ? [['#E9EEF2', '#12305E', Math.abs(i) === 3 ? 'ddojik.com' : '또직관'], 0.122] : [RED_ONE, i ? 0.158 : 0.322]);
  const whole = parts.reduce((sum, [, wide]) => sum + wide, 0);
  const draw = (c) => {
    let x = 0;
    for (const [[back, ink, text], part] of parts) {
      const wide = (part / whole) * w;
      c.fillStyle = back;
      c.fillRect(x, 0, wide + 1, h);
      c.fillStyle = ink;
      c.font = `700 ${text === CLUB ? 32 : 44}px "IBM Plex Sans KR", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, x + wide / 2, h * 0.54, wide * 0.9);
      x += wide;
    }
    // Joints between its cabinets.
    c.fillStyle = 'rgba(0,0,0,.16)';
    for (let k = 0; k < w; k += 32) c.fillRect(k, 0, 1, h);
  };
  const map = canvas(w, h, draw);
  map.anisotropy = 16;
  typeface(`${CLUB} 또직관 ddojik.com`).then(() => { draw(map.image.getContext('2d')); map.needsUpdate = true; }, () => {});
  const screen = new THREE.MeshLambertMaterial({ color: '#8A8A8A', map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0.4, side: THREE.DoubleSide });
  const frame = new THREE.MeshLambertMaterial({ color: '#1B1F25', side: THREE.DoubleSide });
  const [low, high, face] = [UPPER.y - 1, UPPER.y + 0.55, UPPER.off - 0.62];
  for (const zone of SIDES) {
    const range = sideRange(zone);
    group.add(new THREE.Mesh(sweep(() => [[face, low], [face, high]], ...range, 90), screen));
    const [a, b, back] = [low - 0.08, high + 0.08, UPPER.off - 0.4];
    group.add(new THREE.Mesh(sweep(() => [[back, a], [face + 0.02, a], [face + 0.02, b], [back, b]], ...range, 90), frame));
  }
  return screen;
}

function scoreboard() {
  const group = new THREE.Group();
  const outline = new THREE.Shape();
  const W = 15.5;
  const H = 7.6;
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    const e = 2 / 3.6;
    const x = W * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e;
    const y = H * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e;
    if (i) outline.lineTo(x, y); else outline.moveTo(x, y);
  }
  // Pale panels with small dark windows, like the real pebble-shaped frame.
  const skin = canvas(512, 512, (c) => {
    c.fillStyle = '#E6E5DF';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 16; j++) {
        c.strokeStyle = 'rgba(90,90,80,.35)';
        c.strokeRect(i * 32, j * 32, 32, 32);
        if (i > 2 && i < 13 && j > 2 && j < 13 && Math.random() < 0.5) { c.fillStyle = '#6F716E'; c.fillRect(i * 32 + 8, j * 32 + 9, 15, 13); }
      }
    }
  });
  skin.wrapS = THREE.RepeatWrapping;
  skin.wrapT = THREE.RepeatWrapping;
  skin.repeat.set(1 / 11, 1 / 11);
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 2.4, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 4, curveSegments: 8 }), new THREE.MeshLambertMaterial({ map: skin }));
  shell.position.z = -2.4;
  shell.castShadow = true;
  group.add(shell);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 460;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(23.5, 10.55), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  screen.position.z = 0.78;
  group.add(screen);
  const base = new THREE.Mesh(new THREE.BoxGeometry(15, 2.3, 1.2), new THREE.MeshLambertMaterial({ color: '#8C8F91' }));
  base.position.set(0, -9.3, -0.4);
  group.add(base);
  // The back carries the name of the ground in blue letters.
  const back = new THREE.Mesh(new THREE.PlaneGeometry(21, 4), new THREE.MeshLambertMaterial({ transparent: true, map: canvas(1050, 200, (x) => {
    x.fillStyle = '#27458C';
    x.font = '700 128px "IBM Plex Sans KR", sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('화성종합경기타운', 525, 108);
  }) }));
  back.position.set(0, 1, -3.16);
  back.rotation.y = Math.PI;
  group.add(back);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 1.4), new THREE.MeshLambertMaterial({ color: '#8F9294' }));
  legs.position.set(0, -10, -1.7);
  group.add(legs);
  // On the long axis, behind the last row of the open south end.
  const t = Math.PI / 2 + 0.03;
  at(t, END_OFF + 2.2, END_Y + 10.6, group.position);
  group.rotation.y = facing(t);

  const show = () => {
    const x = c.getContext('2d');
    x.fillStyle = '#0A0E16';
    x.fillRect(0, 0, 1024, 460);
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    x.fillStyle = '#FFFFFF';
    x.font = '700 122px "IBM Plex Sans KR", sans-serif';
    x.fillText('화성종합경기타운', 512, 238, 940);
    map.needsUpdate = true;
  };
  return { group, show, screen };
}

export function buildStadium({ people, rough, kit }) {
  const root = new THREE.Group();
  const treads = new THREE.MeshLambertMaterial({ color: '#B4B4B0', map: concreteMap(), vertexColors: true, side: THREE.DoubleSide });
  const concrete = new THREE.MeshLambertMaterial({ color: '#A9ABAC', side: THREE.DoubleSide });
  const pale = new THREE.MeshLambertMaterial({ color: '#D9DADA', side: THREE.DoubleSide });
  const shade = new THREE.MeshLambertMaterial({ color: '#4B5057', emissive: '#15181D', side: THREE.DoubleSide });
  const shell = pale.clone();
  const add = (g, material, { cast = false, receive = true } = {}) => {
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    root.add(mesh);
    return mesh;
  };

  // The floor stops at the front wall; its picture is 130 by 210 metres.
  const floor = new THREE.CircleGeometry(1, 128).scale(A + 0.1, B + 0.1, 1);
  for (let i = 0; i < floor.attributes.uv.count; i++) {
    floor.attributes.uv.setXY(i, floor.attributes.position.getX(i) / 130 + 0.5, floor.attributes.position.getY(i) / 210 + 0.5);
  }
  const fine = fineMap();
  const turf = new THREE.MeshLambertMaterial({ map: groundTexture() });
  turf.onBeforeCompile = (shader) => {
    shader.uniforms.fine = { value: fine };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D fine;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.55 + 0.9 * texture2D(fine, vMapUv * vec2(43.0, 70.0)).r;');
  };
  const ground = add(floor.rotateX(-Math.PI / 2), turf);
  ground.position.y = 0.01;

  const FULL = [0, 2 * Math.PI];
  const [lowOff, lowY] = [END_OFF, END_Y];
  const [backOff] = topOf(INNER);
  const stands = [];
  const deep = new THREE.MeshBasicMaterial({ color: '#12151B', side: THREE.DoubleSide });
  const M = { metres: true };
  const bars = [];
  for (const zone of ['E', 'S', 'W', 'N']) {
    const { inner } = MAP[zone];
    const [a, z] = [angle(zone, inner[1][0]), angle(zone, inner[1].at(-1))];
    // Front wall and front rows; the west has its tunnel in the middle.
    const parts = zone === 'W' ? [[a, angle('W', -16)], [angle('W', 17.5), z]] : [[a, z]];
    for (const part of parts) {
      add(sweep(() => [[-0.05, 0], [-0.05, INNER.y + CURB], [0.15, INNER.y + CURB], [0.15, INNER.y]], ...part, 60, M), concrete);
      stands.push(add(sweep(steps(INNER), ...part, 60, M), treads));
      // As high as the eyes of the first row.
      handrail(bars, ...part, INNER.y + CURB, 1.05);
    }
  }
  // Wide openings onto the track at the four corners, lettered clockwise like the gates
  // (photos show B and D). The walkway runs over them as a bridge.
  const [cave, HEAD] = [12, WALK - 1.1];
  for (const [zone, next, letter] of [['E', 'S', 'C'], ['S', 'W', 'D'], ['W', 'N', 'A'], ['N', 'E', 'B']]) {
    const t0 = angle(zone, MAP[zone].inner[1].at(-1));
    const t1 = angle(next, MAP[next].inner[1][0]) + (next === 'E' ? 2 * Math.PI : 0);
    add(sweep(() => [[-0.05, HEAD], [-0.05, WALK + CURB], [0.15, WALK + CURB], [0.15, WALK], [backOff, WALK]], t0, t1, 20, M), concrete);
    add(sweep(() => [[-0.05, HEAD], [cave, HEAD]], t0, t1, 20), shade);
    add(sweep(() => [[-0.1, 0], [cave, 0]], t0, t1, 20), shade);
    add(sweep(() => [[cave, 0], [cave, HEAD]], t0, t1, 20), deep);
    handrail(bars, t0, t1, WALK + CURB);
    // Side walls, up to the bridge, and a post in the mouth.
    for (const t of [t0, t1]) {
      const wall = [at(t, -0.05, 0), at(t, cave, 0), at(t, cave, HEAD), at(t, backOff, WALK), at(t, -0.05, WALK + CURB)];
      const g = new THREE.BufferGeometry().setFromPoints([0, 1, 2, 0, 2, 3, 0, 3, 4].map((k) => wall[k]));
      g.computeVertexNormals();
      add(g, concrete);
    }
    const post = add(new THREE.BoxGeometry(0.8, HEAD, 0.8).translate(0, HEAD / 2, 0), concrete);
    at(lerp(t0, t1, 0.42), 1, 0, post.position);
    post.rotation.y = facing(lerp(t0, t1, 0.42));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({
      transparent: true,
      map: canvas(128, 128, (c) => {
        c.fillStyle = '#2B3036';
        c.font = '500 120px "IBM Plex Sans KR", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(letter, 64, 70);
      }),
    }));
    at(lerp(t0, t1, 0.42), -0.09, HEAD + 0.62, sign.position);
    sign.rotation.y = facing(lerp(t0, t1, 0.42));
    root.add(sign);
  }
  root.add(tubes(bars, 0.03, new THREE.MeshLambertMaterial({ color: '#8E9296' })));
  add(sweep(() => [[backOff, WALK], [OUTER.off, WALK], [OUTER.off, OUTER.y]], ...FULL, 240, M), concrete);
  stands.push(add(sweep(steps(OUTER, 0, SIDE_ROWS), ...FULL, 240, M), treads));
  // Behind the goals the same rows run on up to the concourse.
  const round = slant('E', -1);
  for (const [t0, t1] of [[slant('E', 1), slant('W', -1)], [slant('W', 1), (off) => round(off) + 2 * Math.PI]]) {
    stands.push(add(sweep(steps(OUTER, SIDE_ROWS, OUTER.rows), t0, t1, 110, M), treads));
    add(sweep(() => [[lowOff, lowY], [lowOff, lowY + 1], [lowOff + 0.2, lowY + 1], [lowOff + 0.2, lowY], [25, lowY]], t0(99), t1(99), 110, M), concrete);
  }
  const rooms = canvas(1024, 128, (c) => {
    c.fillStyle = '#8D9092';
    c.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = ['#5F7F78', '#39505A', '#6F9086', '#2F4149'][i % 4];
      c.fillRect(i * 128 + 6, 22, i % 3 === 2 ? 60 : 116, 92);
      c.fillStyle = 'rgba(255,240,200,.35)';
      if (i % 3 === 0) c.fillRect(i * 128 + 14, 28, 100, 12);
    }
  });
  rooms.wrapS = THREE.RepeatWrapping;
  rooms.repeat.set(5, 1);
  const glazed = new THREE.MeshLambertMaterial({ map: rooms, side: THREE.DoubleSide, emissive: '#FFDFA8', emissiveMap: rooms, emissiveIntensity: 0 });
  for (const zone of SIDES) {
    const range = sideRange(zone);
    stands.push(add(sweep(upperSteps(zone), ...range, 90, M), treads));
    // Glazed rooms under the upper stand, its front rail and its back wall.
    add(sweep(() => [[SIDE_OFF, SIDE_Y], [UPPER.off + 1.6, SIDE_Y]], ...range, 60), concrete);
    add(sweep(() => [[UPPER.off + 1.6, SIDE_Y], [UPPER.off + 1.6, UPPER.y - 1.1]], ...range, 60), glazed);
    add(sweep(() => [[UPPER.off + 1.6, UPPER.y - 1.1], [UPPER.off - 0.4, UPPER.y - 1.1]], ...range, 60), shade);
    add(sweep(() => [[UPPER.off - 0.4, UPPER.y - 1.1], [UPPER.off - 0.4, UPPER.y + 0.9], [UPPER.off - 0.2, UPPER.y + 0.9], [UPPER.off - 0.2, UPPER.y]], ...range, 80), pale);
    add(sweep((t) => { const [off, y] = topOf(UPPER, rowsAt(along(zone, t, 0))); return [[off, y], [off + 1.4, y], [off + 1.4, y + 1.1]]; }, ...range, 90), concrete);
    range.forEach((edge) => add(endWall(edge), concrete, { cast: true }));
  }

  const shellGroup = new THREE.Group();
  root.add(shellGroup);
  facade(shellGroup, { top: (t) => { const [off, y] = crest(t); return [off + 1.4, y + 1]; }, endOff: 25, endY: lowY, shell });

  // Roof
  const roof = new THREE.Group();
  const { top, under, silver, underAt } = buildRoof(rough);
  roof.add(top, under);
  const thick = [];
  const thin = [];
  const lamps = [];
  let before = null;
  for (let d = 131; d <= 411; d += 4) {
    const t = d * DEG;
    const { ri, ro, h } = roofAt(t);
    const w = ro - ri;
    const side = SIDES.some((s) => { const [a, z] = sideRange(s).map((edge) => edge(99)); return [0, 2 * Math.PI].some((turn) => t - turn > a && t - turn < z); });
    const [standOff, standY] = crest(t);
    const foot = side ? at(t, standOff + 0.7, standY) : at(t, Math.min(24.4, ro - 4), lowY);
    // Over the broadcast box they stand on its roof.
    if (Math.cos(t) > 0 && Math.abs(foot.z) < BOX.half) foot.set(BOX.x + 1, BOX.y + BOX.base + BOX.tall, foot.z);
    const inner = at(t, ri + w * 0.32, h - 0.9);
    const outer = at(t, ri + w * 0.72, h - 1.8);
    if (h > 15) thick.push([foot, inner], [foot, outer]);
    for (let k = 0; k < 6; k++) {
      const a = 0.04 + k * 0.13;
      const low = at(t, ri + w * (a + 0.065), h - 3);
      thin.push([at(t, ri + w * a, h - 1), low], [low, at(t, ri + w * (a + 0.13), h - 0.6)]);
    }
    // Two chords tie the ribs together along the rim.
    const now = [at(t, ri + w * 0.105, h - 3), at(t, ri + w * 0.755, h - 3.2)];
    before?.forEach((p, i) => thin.push([p, now[i]]));
    before = now;
  }
  for (let d = 150; d <= 400; d += 1.1) {
    if (d > 212 && d < 330) continue;
    if (Math.floor(d / 5.5) % 4 === 3) continue;
    const t = d * DEG;
    const { ri, h } = roofAt(t);
    const position = at(t, ri + 1.6, h - 1.7);
    lamps.push({ position, t, bank: (position.x > 0 ? 2 : 0) + (position.z > 0 ? 1 : 0) });
  }
  const steel = new THREE.MeshLambertMaterial({ color: '#D3D6D9' });
  roof.add(tubes(thick, 0.28, steel), tubes(thin, 0.09, steel));
  const { bulbs, glow } = lampHeads(lamps);
  roof.add(bulbs, glow);
  root.add(roof);

  // The broadcast box over the back of the east stand: grey panels, one long band of
  // greenish windows, and a plain wall below, where it meets the last row.
  const panes = canvas(1024, 80, (c, w, h) => {
    c.fillStyle = '#22312F';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      c.fillStyle = ['#4E7268', '#3B5650', '#2F403E', '#5C7F74', '#33483F'][(i * 7) % 5];
      c.fillRect((i * w) / 30 + 2, 3, w / 30 - 4, 16);
      c.fillRect((i * w) / 30 + 2, 23, w / 30 - 4, h - 26);
    }
  });
  const windows = new THREE.MeshLambertMaterial({ map: panes, emissive: '#C9D8C8', emissiveMap: panes, emissiveIntensity: 0 });
  const cladding = canvas(1024, 160, (c, w, h) => {
    c.fillStyle = '#A9A8A3';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(40,42,44,.28)';
    for (let i = 0; i < 40; i++) c.fillRect((i * w) / 40, 0, 1.5, h);
  });
  const box = new THREE.Group();
  const { base: lift, tall, deep: thickness } = BOX;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2 * BOX.half, tall, thickness).translate(0, lift + tall / 2, -thickness / 2), new THREE.MeshLambertMaterial({ map: cladding }));
  cabin.castShadow = true;
  const band = new THREE.Mesh(new THREE.PlaneGeometry(2 * BOX.half - 2.4, 2.6).translate(0, lift + tall * 0.5, 0.03), windows);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2 * BOX.half - 0.8, 2, thickness - 0.4).translate(0, 0.2, -thickness / 2), concrete);
  box.add(cabin, band, base);
  box.position.set(BOX.x, BOX.y, 0);
  box.rotation.y = facing(0);
  root.add(box);

  const { seats, gates, labels } = seatList();
  const { detail: fit, spotlight, mark } = instancedSeats(seats, root, { seatColor, tint: TINT });
  const names = sectionLabels(labels, TINT, 'R');
  root.add(names);
  // Numbers run clockwise from the west tunnel. Photos show 3 to 6, 16, 20 to 34;
  // the others are counted on from those.
  // The upper ones in the east are dark red, the lower ones coral.
  const [low, high] = [gates.filter((g) => g.tier !== UPPER), gates.filter((g) => g.tier === UPPER)];
  gateBoxes(low, root, { at, facing }, { N: '#3F9A5F', S: '#E07A25', W: '#2F86BE', E: '#DE7468' });
  gateBoxes(high, root, { at, facing }, { W: '#2F86BE', E: '#6B2036' });
  const white = new THREE.MeshLambertMaterial({ color: '#FFFFFF' });
  const corners = buildCorners();
  root.add(buildGoals(), corners.group);
  covers(root, kit);
  const led = boards(root);
  const screens = ribbon(root);
  const benches = dugouts(root, { x: -40.4, table: 4.5, rows: [
    { z: -16, long: 13, seat: '#D9431E', bib: '#F26522', sign: 'HWASEONG' },
    { z: 16, long: 13, seat: '#2A62C8', bib: '#C9E265', sign: 'AWAY' },
    { z: 1.5, long: 2, seat: '#2A62C8', bib: '#20242C', sign: '' },
  ] });
  const board = scoreboard();
  root.add(board.group);
  // Supporters' stand on the track.
  {
    const { rows, z, y, tread, rise, half } = TERRACE;
    const pts = [[0, 0], [0, y]];
    for (let r = 0; r < rows; r++) pts.push([-(r + 1) * tread, y + r * rise], [-(r + 1) * tread, y + (r + 1) * rise]);
    pts.push([-rows * tread, 0]);
    const shape = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 2 * half, bevelEnabled: false }).rotateY(-Math.PI / 2);
    g.translate(half, 0, 0).rotateY(0);
    g.computeBoundingBox();
    const terrace = add(g, new THREE.MeshStandardMaterial({ color: '#C3C8CD', metalness: 0.35, roughness: 0.5 }), { cast: true });
    terrace.position.z = z;
    stands.push(terrace);
    // A walkway in front, steps between the letters, and hooped rails.
    const metal = new THREE.MeshLambertMaterial({ color: '#AEB4BA' });
    const walk = add(new THREE.BoxGeometry(2 * half + 1, 0.12, 1.2), metal);
    walk.position.set(0, y - 0.06, z + 0.6);
    const rails = [];
    const v = (a, b, c) => new THREE.Vector3(a, b, c);
    for (let i = 0; i <= 8; i++) {
      const x = -half + (i * half) / 4;
      for (let r = 0; r < rows; r++) {
        const step = add(new THREE.BoxGeometry(0.62, rise / 2, tread / 2), metal);
        step.position.set(x, y + r * rise + rise / 4, z - (r + 0.75) * tread);
      }
      if (i % 2) continue;
      for (const r of [0, 2, 4]) {
        const [f, b, low] = [z - r * tread - 0.1, z - (r + 1) * tread - 0.4, y + r * rise];
        const top = low + 1.15;
        rails.push([v(x, low, f), v(x, top, f)], [v(x, top, f), v(x, top + rise, b)], [v(x, top + rise, b), v(x, low + rise, b)], [v(x, low + 0.6, f), v(x, low + 0.6 + rise, b)]);
      }
    }
    for (const h of [0.5, 1.05]) rails.push([v(-half - 0.4, y + h, z + 1.15), v(half + 0.4, y + h, z + 1.15)]);
    for (let x = -half; x <= half; x += 2.1) rails.push([v(x, y, z + 1.15), v(x, y + 1.05, z + 1.15)]);
    const back = z - rows * tread - 0.15;
    for (let x = -half; x <= half; x += 3) rails.push([v(x, 0, back), v(x, y + rows * rise + 2.8, back)]);
    root.add(tubes(rails, 0.03, metal));
  }
  // Players' tunnel in the middle of the west stand.
  const tunnel = buildTunnel({
    walk: WALK, ceiling: UPPER.y - 1.1, chair: seatGeometry(false),
    row: (n) => [OUTER.off + n * OUTER.tread, OUTER.y + n * OUTER.rise],
  });
  at(Math.PI, 0, 0, tunnel.group.position);
  tunnel.group.rotation.y = facing(Math.PI);
  root.add(tunnel.group);
  const plain = new THREE.MeshLambertMaterial({ color: '#A9ACAB', side: THREE.DoubleSide });
  // The front rows end in a wall on each side; plain wall fills what the stairs leave open.
  for (const mark of [-16, 17.5]) {
    const t = angle('W', mark);
    const cap = [];
    for (let r = 0; r < INNER.rows; r++) {
      const [a, b, y] = [r * INNER.tread, (r + 1) * INNER.tread, INNER.y + r * INNER.rise + (r ? 0 : 0.02)];
      const [p, q, u, v] = [at(t, a), at(t, b), at(t, b, y), at(t, a, y)];
      cap.push(p, q, u, p, u, v);
    }
    const g = new THREE.BufferGeometry().setFromPoints(cap);
    g.computeVertexNormals();
    add(g, plain);
    const s = Math.sign(mark);
    const reach = Math.abs(at(t, 0).z);
    if (reach > tunnel.edge + 0.05) {
      const w = reach - tunnel.edge + 0.25;
      const fill = add(new THREE.BoxGeometry(6.4, INNER.y + CURB, w), plain);
      fill.position.set(at(Math.PI, 3.1).x, (INNER.y + CURB) / 2, -s * (tunnel.edge + w / 2));
    }
  }
  const poles = [0.19, 0.225, 0.26].map((d) => at(Math.PI / 2 - d, lowOff + 1.4, lowY));
  root.add(tubes(poles.map((p) => [p, p.clone().setY(lowY + 11)]), 0.08, white));
  const flags = poles.map((p, i) => {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7, 8, 1).translate(1.3, 0, 0), new THREE.MeshLambertMaterial({ color: ['#FFFFFF', '#F26B21', '#0B1F45'][i], side: THREE.DoubleSide }));
    flag.position.copy(p).setY(lowY + 10);
    root.add(flag);
    return flag;
  });

  const fans = crowd(seats, people, {
    pool: POOL,
    // Of each hundred people some 8 sit behind the goal and 12 with the away side, as long as there is room.
    queues: [[(s) => s.zone === 'R', 0.9, 0.08], [(s) => s.away, 0.9, 0.12], [(s) => s.open && s.zone !== 'R' && !s.away, 1, 0.8]],
    side: (s) => (s.zone === 'S' ? -1 : s.zone === 'R' ? 1 : 0),
    first: (s) => (s.away ? Math.abs(s.x) / 70 : Math.abs(s.z) / 90) * 0.9,
    loyal: [0.86, 0.3, 0.93],
  });
  fans.meshes.forEach((m) => root.add(m));
  const outside = buildOutside(shellGroup, { rough, underAt });
  const skin = new Set([silver]);
  shellGroup.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => skin.add(m)); });
  return { root, covers: [top, under], stands, seats, roof, glow, bulbs, lamps, led, glazed, board, fans, flags: [...flags, ...outside.flags], outside: outside.group, detail: (eye) => { fit(eye); benches(eye); }, spotlight, mark, names, skin: [...skin], lit: [...outside.lit, screens, windows], corners };
}
