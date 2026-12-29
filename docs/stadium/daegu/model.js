// 대구iM뱅크PARK, built from numbers in metres and matched to seat charts, measured steps and
// photos. See ../shape.js for the axes, ring.js for the line of the stands and seats.js for
// where every seat lies.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { adverts, buildBoards, buildCorners, buildGoals, markings, ticket } from '../field.js';
import { lampHeads, poolOf } from '../lights.js';
import { concreteMap, crowd, dugouts, fineMap, instancedSeats, print, sectionLabels } from '../parts.js';
import { band, half, loop, sheets, spot, turnOf, X0 } from './ring.js';
import { buildWest } from './building.js';
import { buildOutside, FROM, TO } from './outside.js';
import { buildRoof } from './roof.js';
import { DECK, deckOff, endsOf, FANS, floorOf, HIGH, INNER, LOW, OUTER, seatList, TABLE, TERRACE, TINT, TUNNEL, WALK, WAYS, WEST } from './seats.js';
import { HOLE } from './town.js';

const { lerp } = THREE.MathUtils;
const FACE = '"IBM Plex Sans KR", sans-serif';
export const POOL = poolOf(70, 88);
const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i) => { const n = Math.sin(i * 12.9898) * 43758.5453; return n - Math.floor(n); };

const [FW, FH] = [2 * HOLE[0], 2 * HOLE[1]];
function groundTexture() {
  const S = 14;
  return canvas(FW * S, FH * S, (c) => {
    c.scale(S, S);
    c.translate(FW / 2, FH / 2);
    c.fillStyle = '#A3A29C';
    c.fillRect(-FW / 2, -FH / 2, FW, FH);
    // The blue track in front of the benches, and the grass.
    c.fillStyle = '#4A9A45';
    c.fillRect(-40.4, -60.3, 80.8, 120.6);
    c.fillStyle = '#3F6FA0';
    c.fillRect(-40.4, -52, 3.1, 104);
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? '#3E8A34' : '#57A544'; c.fillRect(-36.6, -52.5 + i * 5.25, 75.4, 5.3); }
    c.fillStyle = 'rgba(20,60,10,.05)';
    for (let i = 0; i < 9000; i++) c.fillRect(Math.random() * 75 - 36.6, Math.random() * 116 - 58, 0.35, 0.9);
    markings(c);
  });
}

// DAEGU in white seats over the upper east stand, a letter to a section. Seen from the west
// the first letter is in the north.
const LETTERS = (() => {
  const [L, R, T, B] = [(u) => u < 0.27, (u) => u > 0.73, (u, v) => v > 0.77, (u, v) => v < 0.23];
  const M = (u, v) => Math.abs(v - 0.5) < 0.12;
  const G = {
    D: (u, v) => L(u) || (R(u) && v > 0.12 && v < 0.88) || ((T(u, v) || B(u, v)) && u < 0.9),
    A: (u, v) => L(u) || R(u) || T(u, v) || M(u, v),
    E: (u, v) => L(u) || T(u, v) || B(u, v) || M(u, v),
    G: (u, v) => L(u) || T(u, v) || B(u, v) || (R(u) && v < 0.5) || (M(u, v) && u > 0.5),
    U: (u, v) => L(u) || R(u) || B(u, v),
  };
  // `m` grows to the right as seen from the pitch's far side, so the letter runs with it.
  const wide = 9.2;
  return (s) => {
    const n = Number(String(s.section)[0]);
    if (s.zone !== 'E' || s.tier !== HIGH.E || n < 3 || n > 7 || s.row < 4) return false;
    const u = 0.5 - (s.m - (5 - n) * 17.66) / wide;
    return u > 0 && u < 1 && G['UGEAD'[n - 3]](u, (s.row + 0.5 - 4) / 9);
  };
})();

function seatColor(s, i, color) {
  const r = 0.92 + chance(i) * 0.16;
  if (s.kind === 'SKY') return color.set('#2B3A63').multiplyScalar(r);
  if (s.table) return color.set(s.zone === 'W' ? '#5DAFE0' : '#27376E').multiplyScalar(r);
  if (LETTERS(s)) return color.set('#F3F5F7').multiplyScalar(r);
  const navy = s.level && (s.side % 2 || s.side === 0 || s.row >= 7);
  return color.set(navy ? '#24336C' : '#4DB0E6').multiplyScalar(r);
}

function scoreboards() {
  const group = new THREE.Group();
  const c = document.createElement('canvas');
  [c.width, c.height] = [1024, 460];
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const face = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const dark = lambert('#1B1E22');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // The large one stands on the back rows of the south-east corner, the small one on a white
  // pole beside the visitors' end.
  const boards = [[21.4, 9.6, spot(1, -0.4, 16.6, 14.7), 1], [9.4, 4.25, V(-46.5, 13.4, -70.5), 5]].map(([w, h, at, side]) => {
    const one = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.9), dark);
    box.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), face);
    screen.position.z = 0.47;
    one.add(box, screen);
    if (side === 1) {
      one.add(tubes([-9, -4.5, 0, 4.5, 9].flatMap((x) => [[V(x, -5.4, -1.6), V(x, 5, -1.6)], [V(x, -5.4, -3.4), V(x, 3, -0.6)]]), 0.16, dark));
      // A clock on top.
      const clock = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 0.5).translate(0, h / 2 + 0.8, 0), dark);
      const digits = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.8), new THREE.MeshBasicMaterial({ toneMapped: false, map: print(256, 76, (x) => { x.fillStyle = '#0A0506'; x.fillRect(0, 0, 256, 76); x.fillStyle = '#FF5A4A'; x.font = `700 66px ${FACE}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('19:00', 128, 42); }) }));
      digits.position.set(0, h / 2 + 0.8, 0.27);
      one.add(clock, digits);
    } else {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, at.y, 18).translate(0, -at.y / 2, -0.9), lambert('#E9EBEC'));
      pole.castShadow = true;
      one.add(pole);
    }
    one.position.copy(at);
    one.rotation.y = side === 1 ? turnOf(1) : Math.atan2(-at.x, -at.z);
    group.add(one);
    return one;
  });
  const show = () => {
    const x = c.getContext('2d');
    x.fillStyle = '#0B6FB0';
    x.fillRect(0, 0, 1024, 460);
    x.fillStyle = '#2FA8E4';
    x.beginPath(); x.moveTo(0, 460); x.lineTo(420, 0); x.lineTo(700, 0); x.lineTo(280, 460); x.fill();
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    x.fillStyle = '#FFFFFF';
    x.font = `700 118px ${FACE}`;
    x.fillText('대구iM뱅크PARK', 512, 238, 900);
    map.needsUpdate = true;
  };
  return { group, show, boards, face };
}

// Windows in dark frames, `n` to a picture, with panes of a wall between them; by night most
// are lit.
function windows(n, share, wall, night) {
  const map = canvas(1024, 128, (c) => {
    c.fillStyle = night ? '#000000' : wall;
    c.fillRect(0, 0, 1024, 128);
    const w = 1024 / n;
    for (let i = 0; i < n; i++) {
      const [x, wide] = [i * w + (w * (1 - share)) / 2, w * share];
      if (night && chance(i + n) < 0.3) continue;
      c.fillStyle = night ? ['#F2D9A8', '#CFAE76', '#A98452'][i % 3] : '#39444C';
      c.fillRect(x, 4, wide, 120);
      for (let k = 0; k < 3; k++) { c.fillStyle = night ? 'rgba(255,240,210,.35)' : ['#5C7888', '#6B8797', '#527080'][(i + k) % 3]; c.fillRect(x + 3 + (k * wide) / 3, 8, wide / 3 - 5, 112); }
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  return map;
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
  const treads = lambert('#B9BCBE', { map: concreteMap(), vertexColors: true, ...both });
  const concrete = lambert('#B4B3AC', both);
  const beige = lambert('#D3CCBC', both);
  const shade = lambert('#6B7074', { emissive: '#101315', ...both });
  const deep = new THREE.MeshBasicMaterial({ color: '#0E1215', ...both });
  const dusk = lambert('#CDC4AF', both);

  const floor = new THREE.PlaneGeometry(FW, FH);
  const fine = fineMap();
  const turf = lambert('#FFFFFF', { map: groundTexture() });
  turf.onBeforeCompile = (shader) => {
    shader.uniforms.fine = { value: fine };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D fine;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.55 + 0.9 * texture2D(fine, vMapUv * vec2(37.0, 49.0)).r;');
  };
  add(floor.rotateX(-Math.PI / 2), turf).position.y = 0.01;

  const { seats, labels, desks } = seatList();
  const [bars, stairs, slabs, walls, parapets] = [[], [], [], [], []];
  const stout = [];
  const rail = (side, m0, m1, off, y, tall = 0.95, lines = [0.32, 0.64], list = bars) => {
    const n = Math.max(1, Math.round(Math.abs(m1 - m0) / 2.2));
    for (let i = 0; i <= n; i++) list.push([spot(side, lerp(m0, m1, i / n), off, y), spot(side, lerp(m0, m1, i / n), off, y + tall)]);
    for (const h of [...lines, tall]) list.push([spot(side, m0, off, y + h), spot(side, m1, off, y + h)]);
  };
  // Rows of one stand between two ends, which may be functions of the distance; `cuts` are
  // holes [m0, m1, rows].
  const rows = (side, tier, m0, m1, cuts = [], from = 0) => {
    const [a, b] = [m0, m1].map((m) => (typeof m === 'function' ? m : () => m));
    for (let r = from; r < tier.rows; r++) {
      const [off, y] = [tier.off + r * tier.tread, floorOf(tier, r)];
      const profile = [[off, y - tier.rise - (r ? 0 : 0.2)], [off, y, 0.62], [off + tier.tread, y, 0.98]];
      const edge = [a, ...cuts.filter(([, , n]) => r < n).sort((p, q) => p[0] - q[0]).flatMap(([p, q]) => [() => p, () => q]), b];
      for (let i = 0; i < edge.length; i += 2) slabs.push(...band(side, profile, edge[i], edge[i + 1]));
    }
  };
  // Steps in an aisle, half as high as a row, with a rail beside them.
  const aisle = (side, tier, m, from = 0, to = tier.rows, wide = 1) => {
    for (let r = from; r < to; r++) {
      if (r < tier.rows - 1) for (const k of tier.rise > 0.7 ? [1, 2, 3] : [1]) { const n = tier.rise > 0.7 ? 4 : 2; stairs.push([side, m, tier.off + (r + 1) * tier.tread - 0.17 - (n - 1 - k) * 0.33, floorOf(tier, r) + (tier.rise * k) / n / 2, (tier.rise * k) / n, wide]); }
      if ((r - from) % 4 !== 1 || r + 2 >= to) continue;
      const [p, q] = [r, r + 2].map((k) => spot(side, m, tier.off + (k + 0.4) * tier.tread, floorOf(tier, k)));
      const [t, s] = [p, q].map((v) => v.clone().setY(v.y + 0.9));
      bars.push([p, t], [t, s], [s, q]);
    }
  };
  // A wall at the end of a stand that climbs with its rows.
  const flank = (side, m, tier, by, lift, foot = 0) => {
    const at = typeof m === 'function' ? m : () => m;
    for (let r = 0; r < tier.rows; r++) {
      const [o0, o1] = [tier.off + r * tier.tread, tier.off + (r + 1) * tier.tread];
      const [y0, y1] = [floorOf(tier, r) + lift, floorOf(tier, r) + tier.rise + lift];
      const low = foot === null ? [y0 - lift - 1.3, y1 - lift - 1.3] : [foot, foot];
      const q = (o, y, d) => spot(side, at(o) + d, o, y);
      parapets.push([q(o0, low[0], 0), q(o1, low[1], 0), q(o1, y1, 0), q(o0, y0, 0)], [q(o0, low[0], by), q(o1, low[1], by), q(o1, y1, by), q(o0, y0, by)], [q(o0, y0, 0), q(o1, y1, 0), q(o1, y1, by), q(o0, y0, by)]);
    }
  };

  // Lower stands. Behind the south goal the supporters stand.
  const ENDS = { 0: [-50.4, 50.4], 2: [-32.9, 36.2], 6: [-36.4, 33.9] };
  const PEN = 8.83;
  rows(0, LOW.E, ...ENDS[0]);
  rows(6, LOW.N, ...ENDS[6]);
  rows(2, LOW.S, ENDS[2][0], -PEN);
  rows(2, LOW.S, PEN, ENDS[2][1]);
  rows(2, TERRACE, -PEN, PEN);
  for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) aisle(0, LOW.E, k * 17.66, 0, 8, 1.3);
  for (const side of [2, 6]) for (const m of [-PEN, PEN, -23.55, 23.55]) aisle(side, side === 2 ? LOW.S : LOW.N, m);
  aisle(6, LOW.N, 0, 0, 10, 0.9);
  for (const [side, tier] of [[0, LOW.E], [2, LOW.S], [6, LOW.N]]) { flank(side, ENDS[side][0], tier, -0.25, 0.95); flank(side, ENDS[side][1], tier, 0.25, 0.95); }

  // The beige wall round the pitch with its steel rail. From the first row the top bar runs
  // just over the eyes (https://myseatcheck.com/대구-dgb대구은행파크/, E2); in the west it is open for the players.
  const FOUR = [0.1, 0.42, 0.75];
  const FRONT = (y) => [[-0.05, 0], [-0.05, y], [0.14, y], [0.14, y - 0.3]];
  for (const side of [0, 2, 6]) { parapets.push(...band(side, FRONT(1.28), ...ENDS[side])); rail(side, ...ENDS[side], 0, 1.28, 1.07, FOUR, stout); }
  for (const s of [-1, 1]) { const [a, b] = [s * TUNNEL, s * (OUTER + 0.3)].sort((p, q) => p - q); parapets.push(...band(4, FRONT(1.5), a, b)); rail(4, a, b, 0, 1.5, 1.05, FOUR, stout); }

  // The west: rows on both sides, tables beside the way out for the players.
  for (const s of [-1, 1]) {
    const [a, b] = [s * (INNER + 0.55), s * (OUTER + 0.3)].sort((p, q) => p - q);
    rows(4, LOW.W, a, b);
    flank(4, s * (OUTER + 0.3), LOW.W, s * 0.25, 0.95);
    flank(4, s * (INNER + 0.55), LOW.W, -s * 0.12, 0.35, null);
    const [c, d] = [s * TUNNEL, s * (INNER + 0.5)].sort((p, q) => p - q);
    rows(4, TABLE, c, d);
    flank(4, s * TUNNEL, TABLE, s * 0.16, 0.9);
    for (let i = 1; i < 3; i++) aisle(4, LOW.W, s * (INNER + 0.55 + i * 13.35));
    aisle(4, LOW.W, s * (INNER + 0.65), 0, 10, 0.8);
    aisle(4, TABLE, s * (INNER - 9.5 * 0.53), 3, 6, 0.9);
  }
  // Way out: a green tent over the path, a dark door at its end.
  add(sheets(band(4, [[10.6, 0], [10.6, 4]], -TUNNEL, TUNNEL)), deep);
  add(sheets(band(4, [[9.6, 2.9], [9.6, 6.6]], -TUNNEL, TUNNEL)), beige);
  const hood = [];
  const arch = (o, d) => [[-1.75 + d, 0], [-1.75 + d, 1.9], [-1.1 + d, 2.6 - d], [1.1 - d, 2.6 - d], [1.75 - d, 1.9], [1.75 - d, 0]].map(([m, y]) => spot(4, m, o, y));
  for (let k = 0; k < 22; k++) { const [a, b] = [arch(9.6 - k * 0.5, (k % 2) * 0.08), arch(9.1 - k * 0.5, ((k + 1) % 2) * 0.08)]; for (let i = 1; i < a.length; i++) hood.push([a[i - 1], b[i - 1], b[i], a[i], k % 2 ? 1.15 : 0.85]); }
  add(sheets(hood), lambert('#3E8C6A', { vertexColors: true, ...both }), true);

  // The walkway between the stands, and the upper stands with their ways in.
  const cutsOf = (side) => WAYS.filter((w) => w.side === side).map((w) => [w.m0, w.m1, w.deep]);
  for (const side of [0, 1, 2, 6, 7]) {
    const tier = side === 1 ? HIGH.E : side === 7 ? { ...FANS, rows: 6 } : side === 0 ? HIGH.E : side === 2 ? HIGH.S : HIGH.N;
    const [e0, e1] = endsOf(side);
    const y = WALK[side];
    const back = side % 2 ? 6 : side ? 7.9 : 6.3;
    const front = side === 7 ? 8.9 : tier.off;
    slabs.push(...band(side, [[back, y - 0.5], [back, y, 0.7], [front, y, 0.95]], e0, e1));
    const cuts = cutsOf(side);
    if (side === 7) { rows(7, { ...HIGH.E, rows: 1 }, e0, e1, cuts); rows(7, FANS, e0, e1, cuts.map(([a, b]) => [a, b, 3])); } else rows(side, tier, e0, e1, cuts);
    if (side === 6) rows(6, { ...HIGH.N, rows: 17 }, () => -WEST[6], () => -23.5, [], 15);
    // The wall under the front row, with a parapet in the east.
    const lip = side % 2 || !side ? 0.45 : 0.05;
    const edge = [e0, ...cuts.sort((a, b) => a[0] - b[0]).flatMap(([a, b]) => [() => a, () => b]), e1];
    for (let i = 0; i < edge.length; i += 2) {
      parapets.push(...band(side, [[front - 0.16, y], [front - 0.16, 5.5 + lip], [front, 5.5 + lip], [front, 5.2]], edge[i], edge[i + 1]));
      // Upstairs too in the east; behind the goals the first row sits high over the walkway, with nothing in front.
      if (side === 0) rail(0, edge[i](front), edge[i + 1](front), front - 0.12, 5.5 + lip, 1.26 - lip, [0.12, 0.4], stout);
      else if (side % 2) rail(side, edge[i](front), edge[i + 1](front), front - 0.08, 5.5 + lip, 0.95 - lip, [0.3]);
    }
    // Its underside, and the wall that holds the walkway behind the last row.
    const last = side === 7 ? 5.5 + 13 * 0.56 : floorOf(tier, tier.rows);
    add(sheets(band(side, [[back, y - 0.5], [front, y - 0.5], [deckOff(side), last - 1.3]], e0, e1)), shade);
    walls.push(...band(side, [[deckOff(side), last - 1], [deckOff(side), DECK], [deckOff(side) + 6.6 - (side === 2 || side === 6 ? 2.5 : 0), DECK]], e0, e1));
    const [r0, r1] = [e0(deckOff(side)), e1(deckOff(side))];
    if (side === 6) { rail(6, -23.2, r1, deckOff(6) + 0.1, DECK, 0.85); rail(6, r0, -23.2, deckOff(6) + 1.7, 14.46, 1); } else rail(side, r0, r1, deckOff(side) + 0.1, DECK, 0.85);
  }
  // The open ends of the upper stands beside the main building.
  for (const [side, s] of [[2, 1], [6, -1]]) {
    const m = s * WEST[side];
    flank(side, m, HIGH.S, s * 0.35, 0.95, null);
    const q = (o, y) => spot(side, m + s * 0.02, o, y);
    walls.push([q(deckOff(side), 0), q(25.3, 0), q(25.3, 14.5), q(deckOff(side), 14.5)], [q(9.6, 0), q(21.6, 0), q(21.6, 12.3), q(9.6, 4)]);
  }
  // The walkway goes round behind the stands, out to the outer wall.
  const round = [];
  for (let u = FROM; u < TO; u++) round.push([loop(u, 20.5, DECK - 0.06), loop(u + 1, 20.5, DECK - 0.06), loop(u + 1, 25.4, DECK - 0.06), loop(u, 25.4, DECK - 0.06)]);
  add(sheets(round), concrete);
  // Low walls where a stand meets a corner.
  for (const [side, s] of [[0, 1], [0, -1], [2, -1], [6, 1]]) flank(side, (o) => s * (half(side, o) - 0.08), side ? HIGH.S : HIGH.E, s * 0.16, 0.62, null);

  const stands = [add(sheets(slabs), treads)];

  // Ways in: a box of beige walls, a dark door and a sky-blue sign over it.
  const [wells, doors] = [[], []];
  const plate = (words, side, m, off, y, w, h, paper = '#3FA9E0', ink = '#FFFFFF') => {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lambert('#FFFFFF', { map: print(256, Math.round((256 * h) / w), (c) => { const t = Math.round((256 * h) / w); c.fillStyle = paper; c.fillRect(0, 0, 256, t); c.fillStyle = ink; c.font = `700 ${t * 0.72}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(words, 128, t * 0.54, 240); }) }));
    sign.position.copy(spot(side, m, off, y));
    sign.rotation.y = turnOf(side);
    root.add(sign);
  };
  const nameOf = (side, m) => {
    const near = (n) => labels.filter((l) => String(l.section).endsWith('U') && l.zone === (side === 0 ? 'E' : side === 2 ? 'S' : 'N')).sort((a, b) => a.at.distanceTo(spot(side, m, 14, 9)) - b.at.distanceTo(spot(side, m, 14, 9)))[n].text;
    return [near(0), near(1)].sort().join(' ');
  };
  for (const w of WAYS) {
    const { side, m0, m1, lo, hi, deep: n } = w;
    const tier = side === 2 ? HIGH.S : side === 6 ? HIGH.N : HIGH.E;
    const [o0, o1] = [side === 7 ? 8.9 : tier.off, side === 7 ? FANS.off + 3 * FANS.tread : tier.off + n * tier.tread];
    const low = WALK[side];
    const high = side === 7 ? floorOf(FANS, 3) : floorOf(tier, n);
    const q = (m, o, y) => spot(side, m, o, y);
    stands.push(add(sheets([[q(m0, o0, low), q(m1, o0, low), q(m1, o1, low), q(m0, o1, low)]]), concrete));
    for (const [m, s] of [[m0, -1], [m1, 1]]) {
      const top = [6.45, high + 0.75];
      for (const d of [0, s * 0.18]) wells.push([q(m + d, o0 - 0.16, low), q(m + d, o1, low), q(m + d, o1, top[1]), q(m + d, o0 - 0.16, top[0])]);
      wells.push([q(m, o0 - 0.16, top[0]), q(m + s * 0.18, o0 - 0.16, top[0]), q(m + s * 0.18, o1, top[1]), q(m, o1, top[1])], [q(m, o0 - 0.16, low), q(m + s * 0.18, o0 - 0.16, low), q(m + s * 0.18, o0 - 0.16, top[0]), q(m, o0 - 0.16, top[0])]);
    }
    wells.push([q(m0, o1, low), q(m1, o1, low), q(m1, o1, high + 0.75), q(m0, o1, high + 0.75)], [q(m0, o1 + 0.18, high - 0.3), q(m1, o1 + 0.18, high - 0.3), q(m1, o1 + 0.18, high + 0.75), q(m0, o1 + 0.18, high + 0.75)], [q(m0, o1, high + 0.75), q(m1, o1, high + 0.75), q(m1, o1 + 0.18, high + 0.75), q(m0, o1 + 0.18, high + 0.75)]);
    doors.push([q(m0 + 0.35, o1 - 0.04, low), q(m1 - 0.35, o1 - 0.04, low), q(m1 - 0.35, o1 - 0.04, high - 0.55), q(m0 + 0.35, o1 - 0.04, high - 0.55)]);
    plate(side === 1 ? 'E1' : side === 7 ? 'E9' : nameOf(side, (m0 + m1) / 2), side, (m0 + m1) / 2, o1 - 0.05, high + 0.1, m1 - m0 - 0.1, 0.95);
    // Steps beside it, and the aisle above.
    if (side % 2) continue;
    for (const [a, b] of [[lo, m0 - 0.2], [m1 + 0.2, hi]]) if (b - a > 0.6) aisle(side, tier, (a + b) / 2, 0, n, Math.min(1, b - a - 0.05));
    aisle(side, tier, side ? Math.sign(m0 + m1) * (Math.abs(m0 + m1) > 34 ? 23.55 : PEN) : (lo + hi) / 2, n, tier.rows);
  }
  aisle(1, HIGH.E, (29.25 - 31.6) * 0.482, 6, 9);
  for (const m of [-1.6, 1.6]) aisle(7, FANS, m, 3, 6);
  add(sheets(wells), beige);
  add(sheets(doors), deep);
  add(sheets(walls), beige);
  add(sheets(parapets), beige);

  // Under the corners in the east the ground is open for cars, with a sky-blue cloth over it.
  const gate = [];
  for (const side of [1, 7]) {
    const q = (m, o, y) => spot(side, m, o, y);
    for (const s of [-1, 1]) gate.push([q(s * 5.6, 5.8, 0), q(s * 5.6, 24, 0), q(s * 5.6, 24, 4), q(s * 5.6, 5.8, 4)], [q(s * 5.6, 5.8, 0), q(s * 9.4, 5.8, 0), q(s * 9.4, 5.8, 4), q(s * 5.6, 5.8, 4)]);
    add(sheets(band(side, [[5.95, 3.4], [24, 3.4]], -5.6, 5.6)), shade);
    add(sheets(band(side, [[23, 0], [23, 3.4]], -5.6, 5.6)), deep);
  }
  add(sheets(gate), beige);
  const banner = (w, h, words, more = both) => lambert('#FFFFFF', { ...more, map: print(w, h, (c) => {
    c.fillStyle = kit;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#FFFFFF';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    words(c);
  }) });
  const flat = (side, m, off, y, w, h, tip, material) => {
    const mesh = add(new THREE.PlaneGeometry(w, h).rotateX(tip), material, true);
    mesh.position.copy(spot(side, m, off, y));
    mesh.rotation.y = turnOf(side);
  };
  const drape = banner(1024, 180, (c) => { ticket(c, 330, 90, 96, '#FFFFFF', kit); c.fillStyle = '#FFFFFF'; c.font = `700 104px ${FACE}`; c.fillText('또직관', 590, 96); });
  for (const side of [1, 7]) flat(side, 0, 5.7, 4.15, 14.6, 1.75, 0, drape);
  const words = (n, list) => banner(4096, 100, (c) => { c.font = `700 66px ${FACE}`; for (let i = 0; i < n; i++) c.fillText(list[i % list.length], (4096 / n) * (i + 0.5), 53); });
  const strips = [words(6, ['DAEGU', '또직관']), words(5, ['또직관', 'DAEGU'])];
  flat(2, 1.65, -0.1, 0.68, 60, 1.05, 0, strips[0]);
  flat(6, -1.2, -0.1, 0.68, 60, 1.05, 0, strips[1]);

  const glazed = buildWest(root, { outer: OUTER, rail });
  // The windows on its other side, toward the ball park.
  const wide = lambert('#FFFFFF', { map: windows(16, 0.94, '#5A5048', false), emissive: '#FFFFFF', emissiveMap: windows(16, 0.94, '#5A5048', true), emissiveIntensity: 0, ...both });
  const back = sheets(band(4, [[25.55, 6], [25.55, 8.7]], -24, 24));
  [[-24, 0], [24, 0], [24, 1], [-24, 1]].forEach(([m, v], k) => back.attributes.uv.setXY(k, m / 43, v));
  add(back, wide);
  rail(4, -OUTER, OUTER, 8.15, 5.5, 0.95);

  // The standing places: a dark steel frame to every row, its posts in line from the first to the last.
  const frames = [];
  for (let r = 0; r < TERRACE.rows; r++) for (const [a, b] of r < 2 ? [[-8.3, -4.4], [4.4, 8.3]] : [[-8.3, 8.3]]) {
    const [off, y] = [TERRACE.off + (r + 0.93) * TERRACE.tread, floorOf(TERRACE, r)];
    for (let k = -7; k <= 7; k++) { const m = k * (8.3 / 7); if (m > a - 0.01 && m < b + 0.01) frames.push([spot(2, m, off, y), spot(2, m, off, y + 1.05)]); }
    for (const h of [0.55, 1.05]) frames.push([spot(2, a, off, y + h), spot(2, b, off, y + h)]);
  }

  const m4 = new THREE.Matrix4();
  const place = (mesh, i, side, m, off, y, size) => { const p = spot(side, m, off); mesh.setMatrixAt(i, m4.makeRotationY(turnOf(side)).scale(size).setPosition(p.x, y, p.z)); };
  const stair = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.34), lambert('#C9CBCB'), stairs.length);
  stairs.forEach(([side, m, off, y, h, w], i) => place(stair, i, side, m, off, y, new THREE.Vector3(w, h, 1)));
  stair.receiveShadow = true;
  root.add(stair, tubes(bars, 0.026, lambert('#9FB4C2')), tubes(stout, 0.034, lambert('#A9B9C4')), tubes(frames, 0.032, lambert('#2A2E35')));

  // Tables with a blue frame.
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  for (const [kind, top, frame] of [['grey', '#D5D8DB', '#4C7FB5'], ['navy', '#D5D8DB', '#2A3F7E']]) {
    const those = desks.filter((d) => d.kind === kind);
    for (const [g, tone] of [[box(1, 0.05, 0.34, 0, 0.73, 0.38), top], [box(1, 0.3, 0.03, 0, 0.55, 0.53), frame], [box(0.03, 0.72, 0.3, -0.46, 0.36, 0.38), frame], [box(0.03, 0.72, 0.3, 0.46, 0.36, 0.38), frame]]) {
      const mesh = new THREE.InstancedMesh(g, lambert(tone), those.length);
      those.forEach((d, i) => place(mesh, i, d.side, d.m, d.off + (d.tier.rows === 1 ? 0.1 : -0.35) + 0.35, floorOf(d.tier, d.row), new THREE.Vector3(d.long, 1, 1)));
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  }

  // Standing places have no seat to sit on: a small folded one at the frame.
  const sitting = seats.filter((s) => !s.bare);
  const standing = seats.filter((s) => s.bare);
  const made0 = instancedSeats(sitting, root, { seatColor, tint: TINT });
  const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.3, 0.07).translate(0, 0.2, -0.36), lambert('#FFFFFF'), standing.length);
  const tone = new THREE.Color();
  const padColor = (chosen, dark) => { standing.forEach((s, i) => { tone.set(chosen?.has(s) ? TINT.S : '#8B9197'); if (chosen && !chosen.has(s)) tone.multiplyScalar(0.72 * (1 - 0.7 * dark)); pads.setColorAt(i, tone); }); pads.instanceColor.needsUpdate = true; };
  standing.forEach((s, i) => pads.setMatrixAt(i, m4.makeRotationY(s.ry).setPosition(s.x, s.y, s.z)));
  padColor(null, 0);
  root.add(pads);
  let marked = -1;
  let before = null;
  const mark = (seat) => {
    const i = seat?.bare ? standing.indexOf(seat) : -1;
    made0.mark(seat?.bare ? null : seat);
    if (i === marked) return;
    if (marked >= 0) pads.setColorAt(marked, before);
    marked = i;
    if (i >= 0) { before ??= new THREE.Color(); pads.getColorAt(i, before); pads.setColorAt(i, tone.set('#FFFFFF')); }
    pads.instanceColor.needsUpdate = true;
  };
  const spotlight = (chosen, dark = 1) => { marked = -1; made0.spotlight(chosen, dark); padColor(chosen, dark); };

  const names = sectionLabels(labels, TINT);
  names.children.forEach((s) => { s.userData.back = false; });
  root.add(names);

  const map = adverts();
  const led = lambert('#FFFFFF', { map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0 });
  root.add(buildBoards([
    { x: 38.9, z: 0, ry: -Math.PI / 2, long: 98, repeat: 4 },
    ...[-1, 1].map((s) => ({ x: 0, z: s * 58.6, ry: s > 0 ? Math.PI : 0, long: 60, repeat: 2.5 })),
  ], led, '#1B1D21'));

  const corners = buildCorners();
  root.add(buildGoals(), corners.group);
  const benches = dugouts(root, { x: -X0 + 0.6, table: 4.4, rows: [
    { z: -20.5, long: 11, seat: '#2E6FA8', bib: '#27406B', sign: 'DAEGU' },
    { z: 20.5, long: 11, seat: '#3A3F48', bib: '#C9E265', sign: 'AWAY' },
  ] });
  const board = scoreboards();
  root.add(board.group);

  // Roof. The first child is what the page asks when it looks for things in the way.
  const roof = new THREE.Group();
  const made = buildRoof();
  roof.add(...made.covers, ...made.frame);
  const { bulbs, glow } = lampHeads(made.lamps);
  roof.add(bulbs, glow);
  root.add(roof);

  const fans = crowd(seats, people, {
    pool: POOL,
    light: true,
    queues: [[(s) => s.home, 0.97, 0.26], [(s) => s.away, 0.85, 0.05], [(s) => !s.home && !s.away, 0.97, 0.69]],
    side: (s) => (s.away ? -1 : s.home ? 1 : 0),
    first: (s) => (s.level * 0.5 + Math.abs(s.zone === 'N' || s.zone === 'S' ? s.x : s.z) / 90) * 0.9,
    loyal: [0.88, 0.45, 0.95],
  });
  fans.meshes.forEach((m) => root.add(m));
  const shell = new THREE.Group();
  root.add(shell);
  const outside = buildOutside(shell, { rough, kit });
  const skin = new Set([...made.skin, dusk]);
  shell.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => { if (!outside.own.includes(m)) skin.add(m); }); });
  return { root, covers: made.covers, stands, seats, roof, glow, bulbs, lamps: made.lamps, led, glazed, board, fans, flags: [], outside: outside.group, detail: (eye) => { made0.detail(eye); benches(eye); }, spotlight, mark, names, skin: [...skin, ...outside.own, wide], lit: outside.lit, corners, night: (dark) => { wide.emissiveIntensity = 0.7 * dark; outside.night(dark); } };
}
