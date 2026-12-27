// 전주월드컵경기장, built from numbers in metres and matched to the club's seating map, view
// photos of the seats and photos of the building. See ../shape.js for the axes and ring.js for
// the line of the stands.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { adverts, buildBoards, buildCorners, buildGoals, markings, ticket } from '../field.js';
import { lampHeads, poolOf } from '../lights.js';
import { concreteMap, crowd, dugouts, fineMap, instancedSeats, print, sectionLabels } from '../parts.js';
import { band, GROUND, half, round, sheets, SIDE, spot, turnOf, X0 } from './ring.js';
import { buildOutside } from './outside.js';
import { buildRoof } from './roof.js';
import { BOX, CENTRE, CORNER, COUNTER, DESK, DRIVE, floorOf, HIGH, HIGHN, HIGHW, LIP, LOW, MIDDLE, PORCH, seatList, TERRACE, TINT, TUNNEL, WING } from './seats.js';

const { lerp } = THREE.MathUtils;
const MINT = '#35B58B';
const FACE = '"IBM Plex Sans KR", sans-serif';
export const POOL = poolOf(78, 96);
const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i) => { const n = Math.sin(i * 12.9898) * 43758.5453; return n - Math.floor(n); };

const [FW, FH] = [90, 126];
function groundTexture() {
  const S = 15;
  return canvas(FW * S, FH * S, (c) => {
    c.scale(S, S);
    c.translate(FW / 2, FH / 2);
    c.fillStyle = '#4E9C95';
    c.fillRect(-FW / 2, -FH / 2, FW, FH);
    // Dark artificial turf with cut corners, and the grass on it.
    const cut = (x, z, k) => { c.beginPath(); [[-x + k, -z], [x - k, -z], [x, -z + k], [x, z - k], [x - k, z], [-x + k, z], [-x, z - k], [-x, -z + k]].forEach(([a, b]) => c.lineTo(a, b)); c.closePath(); };
    cut(41.6, 59.2, 10);
    c.fillStyle = '#2F6B31';
    c.fill();
    c.save();
    cut(37.6, 56.2, 5);
    c.clip();
    for (let i = 0; i < 22; i++) { c.fillStyle = i % 2 ? '#3B7F2B' : '#51983A'; c.fillRect(-38, -57.75 + i * 5.25, 76, 5.3); }
    c.fillStyle = 'rgba(20,60,10,.05)';
    for (let i = 0; i < 9000; i++) c.fillRect(Math.random() * 76 - 38, Math.random() * 114 - 57, 0.35, 0.9);
    c.restore();
    markings(c);
  });
}

// JEONBUK in white seats over the upper east stand, from the second to the seventh of its nine
// blocks.
const WORD = (() => {
  // Across a letter u runs from left to right, and v from its foot to its head.
  const [L, R, T, B, M] = [(u) => u < 0.25, (u) => u > 0.75, (u, v) => v > 0.8, (u, v) => v < 0.2, (u, v) => Math.abs(v - 0.5) < 0.1];
  const G = {
    J: (u, v) => (u > 0.5 && u < 0.76) || (T(u, v) && u > 0.28) || (u < 0.76 && B(u, v)) || (L(u) && v < 0.36),
    E: (u, v) => L(u) || T(u, v) || B(u, v) || (M(u, v) && u < 0.88),
    O: (u, v) => L(u) || R(u) || T(u, v) || B(u, v),
    N: (u, v) => L(u) || R(u) || Math.abs(u - 0.875 + v * 0.75) < 0.15,
    B: (u, v) => L(u) || (u < 0.86 && (T(u, v) || B(u, v) || M(u, v))) || (u > 0.72 && !M(u, v) && v > 0.05 && v < 0.95),
    U: (u, v) => L(u) || R(u) || B(u, v),
    K: (u, v) => L(u) || Math.abs(u - 0.24 - Math.abs(v - 0.5) * 1.3) < 0.17,
  };
  const [from, to, wide, gap] = [8, 24, 6.3, 3.3];
  const long = 7 * wide + 6 * gap;
  const hit = (x, row) => {
    const u = x + long / 2;
    if (row < from || row >= to || u < 0) return false;
    const i = Math.floor(u / (wide + gap));
    const k = u - i * (wide + gap);
    return i < 7 && k < wide && G['JEONBUK'[i]](k / wide, (row + 0.5 - from) / (to - from));
  };
  // x grows to the right as seen from the pitch.
  return hit;
})();

function seatColor(s, i, color) {
  const r = chance(i);
  if (s.table || s.kind === 'BOX') return color.set(s.kind === 'CT' || s.kind === 'WF' ? '#0F6B4C' : s.kind === 'BOX' ? '#1F9468' : '#23292B').multiplyScalar(0.9 + r * 0.2);
  if (s.zone === 'E' && s.tier === HIGH) {
    if (WORD(s.m, s.row)) return color.set('#F4F5F1').multiplyScalar(1.05 + r * 0.1);
  }
  if (s.level) color.set(r > 0.75 ? '#229F7C' : r > 0.35 ? '#178A69' : '#107A5C');
  else if (s.zone === 'W') color.set(r > 0.6 ? '#1B4A40' : '#143C35');
  else color.set(r > 0.7 ? '#2A7566' : r > 0.3 ? '#1C5F54' : '#174F49');
  return color;
}

function scoreboards() {
  const group = new THREE.Group();
  const [W, H] = [16.6, 8.2];
  const c = document.createElement('canvas');
  [c.width, c.height] = [1024, 506];
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const face = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const dark = lambert('#1A1D20');
  const boards = [SIDE.S, SIDE.N].map((side) => {
    const one = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, H + 1.9, 1.3), dark);
    box.position.y = -0.6;
    box.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), face);
    screen.position.z = 0.67;
    // It stands on two legs and hangs from the roof.
    const legs = tubes([-6.4, 6.4].flatMap((x) => [[new THREE.Vector3(x, -9, -0.9), new THREE.Vector3(x, 9.5, -0.9)], [new THREE.Vector3(x, -6, -0.9), new THREE.Vector3(x + (x > 0 ? 2 : -2), 9.5, -0.9)]]), 0.16, dark);
    one.add(box, screen, legs);
    one.position.copy(spot(side, 0, HIGHN.off + 10.6 * HIGHN.tread, 26.1));
    one.rotation.set(0.04, turnOf(side), 0, 'YXZ');
    group.add(one);
    return one;
  });
  const show = () => {
    const x = c.getContext('2d');
    x.fillStyle = '#07140F';
    x.fillRect(0, 0, 1024, 506);
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    x.fillStyle = '#FFFFFF';
    x.font = `700 112px ${FACE}`;
    x.fillText('전주월드컵경기장', 512, 258, 920);
    map.needsUpdate = true;
  };
  return { group, show, boards };
}

// Joins spans that are close together; `gap` is how far apart they may be.
function join(spans, gap) {
  const out = [];
  for (const [a, b] of [...spans].sort((p, q) => p[0] - q[0])) {
    if (out.length && a - out.at(-1)[1] <= gap) out.at(-1)[1] = Math.max(out.at(-1)[1], b);
    else out.push([a, b]);
  }
  return out;
}

// Windows in pale frames, `n` to a picture; by night some are lit.
export function windows(n, night, dark = ['#4F6C78', '#5D7C88', '#42606C']) {
  const map = canvas(1024, 128, (c) => {
    c.fillStyle = night ? '#000000' : '#C9CDCB';
    c.fillRect(0, 0, 1024, 128);
    const w = 1024 / n;
    for (let i = 0; i < n; i++) {
      if (night && chance(i + n) < 0.35) continue;
      c.fillStyle = night ? ['#E9C88E', '#C79F63', '#8F6C3E'][i % 3] : dark[(i * 5) % dark.length];
      c.fillRect(i * w + 3, 6, w - 6, 116);
      if (night) continue;
      c.fillStyle = 'rgba(235,245,248,.2)';
      c.beginPath(); c.moveTo(i * w + w * 0.3, 6); c.lineTo(i * w + w * 0.6, 6); c.lineTo(i * w + w * 0.3, 122); c.lineTo(i * w + 3, 122); c.fill();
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
  const treads = lambert('#B3B1A8', { map: concreteMap(), vertexColors: true, ...both });
  const concrete = lambert('#AEADA6', both);
  const pale = lambert('#D9D8D2', both);
  const shade = lambert('#5B605F', { emissive: '#121516', ...both });
  const deep = new THREE.MeshBasicMaterial({ color: '#0E1312', ...both });
  const green = lambert('#17624C', both);
  const black = lambert('#1B1F20', both);

  const outline = [];
  for (let side = 0; side < 8; side++) { const p = spot(side, half(side, 0), 0); outline.push(new THREE.Vector2(p.x, -p.z)); }
  const floor = new THREE.ShapeGeometry(new THREE.Shape(outline.reverse()));
  const [fv, fuv] = [floor.attributes.position, floor.attributes.uv];
  for (let i = 0; i < fv.count; i++) fuv.setXY(i, fv.getX(i) / FW + 0.5, fv.getY(i) / FH + 0.5);
  const fine = fineMap();
  const turf = lambert('#FFFFFF', { map: groundTexture() });
  turf.onBeforeCompile = (shader) => {
    shader.uniforms.fine = { value: fine };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D fine;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.55 + 0.9 * texture2D(fine, vMapUv * vec2(30.0, 42.0)).r;');
  };
  add(floor.rotateX(-Math.PI / 2), turf).position.y = 0.01;

  const { seats, labels, aisles, gates, desks, floors } = seatList();
  const [bars, stairs] = [[], []];
  const rail = (side, m0, m1, off, y, tall = 0.95, lines = [0.32, 0.64]) => {
    const n = Math.max(1, Math.round(Math.abs(m1 - m0) / 2.2));
    for (let i = 0; i <= n; i++) bars.push([spot(side, lerp(m0, m1, i / n), off, y), spot(side, lerp(m0, m1, i / n), off, y + tall)]);
    for (const h of [...lines, tall]) bars.push([spot(side, m0, off, y + h), spot(side, m1, off, y + h)]);
  };

  // Every row is a slab as long as its seats, so the upper stands get their curved top edge
  // and leave room where people come in.
  const slabs = [];
  const walls = [];
  const under = [];
  for (const { side, tier, rows } of floors) {
    const upper = tier.y > 10;
    const lines = rows.map((spans, r) => join(spans, upper && r >= 4 && r < 29 ? 8.5 : upper ? 2.3 : tier === DESK ? 0.5 : 1.75).map((span) => (tier === CENTRE ? span.map((m) => [-12.7, -4.52, 4.52, 13.15].reduce((p, q) => (Math.abs(q - m) < Math.abs(p - m) ? q : p))) : span)));
    lines.forEach((spans, r) => {
      const [off, y] = [tier.off + r * tier.tread, floorOf(tier, r)];
      const back = off + tier.tread;
      for (const [m0, m1] of spans) {
        slabs.push(...band(side, [[off, y - tier.rise - (r ? 0 : 0.2)], [off, y, 0.6], [back, y, 0.96]], m0, m1));
        if (!upper) continue;
        under.push(...band(side, [[off, y - 1], [back, y + tier.rise - 1, 0.8]], m0, m1));
        // Where the row behind is shorter, a wall closes the back.
        let from = m0;
        const next = r + 1 < lines.length ? lines[r + 1].filter(([a, b]) => b > m0 && a < m1) : [];
        for (const [a, b] of [...next, [m1, m1]]) {
          if (a - from > 0.1) {
            walls.push(...band(side, [[back, y - 1], [back, y + 0.55], [back + 0.18, y + 0.55], [back + 0.18, y - 1]], from, Math.min(a, m1)));
            rail(side, from, Math.min(a, m1), back + 0.09, y + 0.55, 0.75, [0.38]);
          }
          from = Math.max(from, b);
        }
        for (const [m, s] of [[m0, -1], [m1, 1]]) {
          // The slanted end walls of the stand; at the ways in the wells have walls of their own.
          if (r < 4 && Math.abs(m) < Math.max(...lines[4].flat().map(Math.abs)) - 0.5) continue;
          if (r >= 4 && Math.abs(m) < 20) continue;
          const [e, h] = [m + s * 0.3, y + 0.95];
          const q = (a, o, b) => spot(side, a, o, b);
          walls.push([q(m, off, y - 1.2), q(m, back, y + tier.rise - 1.2), q(m, back, h + tier.rise), q(m, off, h)], [q(e, off, y - 1.2), q(e, back, y + tier.rise - 1.2), q(e, back, h + tier.rise), q(e, off, h)], [q(m, off, h), q(e, off, h), q(e, back, h + tier.rise), q(m, back, h + tier.rise)]);
        }
      }
    });
    // Steps in the aisles, half as high as a row, and a rail in the middle of them.
    const wide = (m, r) => lines[r]?.some(([a, b]) => a < m && b > m);
    const deepRow = tier === DESK || tier === CENTRE;
    for (const { m } of aisles.filter((a) => a.side === side && a.tier === tier)) {
      for (let r = 0; r < tier.rows; r++) {
        if (!wide(m, r)) continue;
        const off = tier.off + (r + 1) * tier.tread - 0.17;
        if (wide(m, r + 1)) stairs.push([side, m, off, floorOf(tier, r) + tier.rise / 4, tier.rise / 2]);
        if (deepRow || r % 5 !== 2 || !wide(m, r + 2) || (upper && r < 4)) continue;
        const [p, q] = [r, r + 2].map((k) => spot(side, m, tier.off + (k + 0.4) * tier.tread, floorOf(tier, k)));
        const [a, b] = [p, q].map((v) => v.clone().setY(v.y + 0.9));
        bars.push([p, a], [a, b], [b, q]);
      }
    }
  }
  // Rows of side tables across the corners, cut open in the middle for the way in.
  for (const side of [1, 3, 5, 7]) for (let r = 0; r < CORNER.rows; r++) {
    const [off, y] = [CORNER.off + r * CORNER.tread, floorOf(CORNER, r)];
    const profile = [[off, y - CORNER.rise - (r ? 0 : 0.2)], [off, y, 0.6], [off + CORNER.tread, y, 0.96]];
    const end = (s) => (o) => s * half(side, o);
    if (r < DRIVE.rows) slabs.push(...band(side, profile, end(-1), -DRIVE.wide), ...band(side, profile, DRIVE.wide, end(1)));
    else slabs.push(...band(side, profile, end(-1), end(1)));
    for (const m of r < DRIVE.rows ? [-DRIVE.wide - 0.75, DRIVE.wide + 0.75] : [-0.9, 0.9]) if (r < CORNER.rows - 1) for (const k of [1, 2]) stairs.push([side, m, off + CORNER.tread - 0.17 - (2 - k) * 0.34, y + (k * CORNER.rise) / 6, (k * CORNER.rise) / 3]);
  }
  const stands = [add(sheets(slabs), treads)];
  add(sheets(under), shade);
  add(sheets(walls), pale, true);
  // The seam between a stand and the corner: a low wall that climbs with the rows.
  const seams = [];
  for (const side of [0, 2, 4, 6]) for (const s of [-1, 1]) {
    const at = (off, lift, by = 0) => spot(side, s * (half(side, off) + by), off, Math.min(1.2 + off * 0.375, GROUND) + lift);
    for (let k = 0; k < 6; k++) {
      const [a, b] = [k * 3.2, (k + 1) * 3.2];
      seams.push([at(a, -0.6), at(b, -0.6), at(b, 0.8), at(a, 0.8)], [at(a, 0.8), at(b, 0.8), at(b, 0.8, 0.14), at(a, 0.8, 0.14)], [at(a, -0.6, 0.14), at(b, -0.6, 0.14), at(b, 0.8, 0.14), at(a, 0.8, 0.14)]);
    }
  }
  add(sheets(seams), green);

  // The low black wall round the pitch, open at the corners and for the players.
  const FRONT = [[-0.04, 0], [-0.04, 1.35], [0.12, 1.35], [0.12, 1]];
  const front = [];
  for (const side of [0, 2, 6]) front.push(...band(side, FRONT, -half(side, 0), half(side, 0)));
  for (const s of [-1, 1]) front.push(...band(4, FRONT, s * TUNNEL, s * half(4, 0)));
  for (const side of [1, 3, 5, 7]) for (const s of [-1, 1]) front.push(...band(side, FRONT, s * DRIVE.wide, s * half(side, 0)));
  add(sheets(front), black);
  for (const side of [0, 2, 6]) rail(side, -half(side, 0), half(side, 0), 0.05, 1.35, 0.5, [0.25]);
  for (const s of [-1, 1]) rail(4, s * TUNNEL, s * half(4, 0), 0.05, 1.35, 0.6, [0.2, 0.4]);

  // The middle of the west. A walk behind the benches, stairs up to the walkway on the home side,
  // the tunnel for the players below, and side walls between the blocks.
  const walk = CENTRE.y;
  const mids = [...band(4, [[5.6, walk - 0.4], [5.6, walk, 0.8], [6.8, walk, 0.95]], -MIDDLE, MIDDLE)];
  // Ways in under the back rows of tables: a floor level with the walk, walls, and a dark door
  // with its number over it.
  const porch = { wall: [], door: [] };
  const plate = (words, side, m, off, y, w, h) => {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lambert('#FFFFFF', { map: print(256, Math.round((256 * h) / w), (c, _, tall = Math.round((256 * h) / w)) => { c.fillStyle = '#17241F'; c.fillRect(0, 0, 256, tall); c.fillStyle = '#EEF2EF'; c.font = `700 ${Math.min(60, tall * 0.7)}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(words, 128, tall * 0.54); }) }));
    sign.position.copy(spot(side, m, off, y));
    sign.rotation.y = turnOf(side);
    root.add(sign);
  };
  for (const s of [-1, 1]) {
    const [m0, m1] = [s * PORCH.from, s * PORCH.to];
    const [o0, o1] = [6.4, DESK.off + PORCH.row * DESK.tread];
    const top = floorOf(DESK, PORCH.row);
    const q = (m, o, y) => spot(4, m, o, y);
    mids.push([q(m0, o0, walk + 0.02), q(m1, o0, walk + 0.02), q(m1, o1, walk + 0.02), q(m0, o1, walk + 0.02), 0.8]);
    for (const m of [m0, m0 + s * 0.12, m1, m1 - s * 0.12]) porch.wall.push([q(m, o0, walk), q(m, o1, walk), q(m, o1, top + 0.9), q(m, o0, walk + 0.9)]);
    porch.wall.push(...band(4, [[o1, top - 1.35], [o1, top + 0.1]], Math.min(m0, m1), Math.max(m0, m1)), ...band(4, [[o1, walk], [o1, top]], Math.min(m0, m0 + s * 0.6), Math.max(m0, m0 + s * 0.6)));
    porch.door.push(...band(4, [[o1 + 0.05, walk], [o1 + 0.05, top - 1.3]], Math.min(m0, m1), Math.max(m0, m1)));
    plate(s > 0 ? 'W 13' : 'W 18', 4, (m0 + m1) / 2, o1 - 0.05, top - 0.65, 2.9, 0.95);
    // One more over it, where people come in between the boxes and the upper stand.
    const [a, b] = [Math.min(s * BOX.half, s * WING), Math.max(s * BOX.half, s * WING)];
    porch.wall.push(...band(4, [[LIP.off + 1.4, 10], [BOX.front - 0.35, 10], [BOX.front - 0.35, BOX.y + 0.75], [BOX.front - 0.15, BOX.y + 0.75], [BOX.front - 0.15, BOX.y], [25, BOX.y]], a, b), ...band(4, [[24, BOX.y], [24, TERRACE.y]], s > 0 ? a : (a + b) / 2, s > 0 ? (a + b) / 2 : b));
    porch.door.push(...band(4, [[24.9, BOX.y], [24.9, TERRACE.y]], a, b));
    plate(s > 0 ? 'W 12' : 'W 17', 4, (a + b) / 2, BOX.front - 0.42, BOX.y + 0.15, 2.7, 0.95);
  }
  add(sheets(porch.wall), pale);
  add(sheets(porch.door), deep);
  stands.push(add(sheets(mids), treads));
  // Partitions, seen from the side: [metre, tier].
  const partition = [];
  for (const m of [13.1, -12.4]) for (const s of [-0.07, 0.07]) partition.push([spot(4, m + s, 5.7, 1), spot(4, m + s, 19.2, 1), spot(4, m + s, 19.2, GROUND + 0.8), spot(4, m + s, 6.4, walk + 0.8)]);
  // Low kerbs where the deeper steps of the tables meet an aisle.
  for (const m of [-MIDDLE, -31.3, -25.95, 25.9]) for (const s of [-0.07, 0.07]) partition.push([spot(4, m + s, 6.4, 1), spot(4, m + s, 19.2, 1), spot(4, m + s, 19.2, GROUND + 0.4), spot(4, m + s, 6.4, walk + 0.4)]);
  for (const m of [-MIDDLE, -31.3, -25.95, 25.9]) partition.push([spot(4, m - 0.07, 6.4, walk + 0.4), spot(4, m + 0.07, 6.4, walk + 0.4), spot(4, m + 0.07, 19.2, GROUND + 0.4), spot(4, m - 0.07, 19.2, GROUND + 0.4)]);
  add(sheets(partition), concrete);
  for (const [a, b] of [[-MIDDLE, -31.4], [-25.9, 25.9], [31.4, MIDDLE]]) rail(4, a, b, 6.75, walk, 0.9);
  const tunnel = [];
  for (const s of [-1, 1]) {
    tunnel.push([spot(4, s * TUNNEL, -0.04, 0), spot(4, s * TUNNEL, 12, 0), spot(4, s * TUNNEL, 12, 3.6), spot(4, s * TUNNEL, 5.6, 3.6)], [spot(4, s * TUNNEL, -0.04, 0), spot(4, s * TUNNEL, 5.6, 0), spot(4, s * TUNNEL, 5.6, 3.6), spot(4, s * TUNNEL, -0.04, 1.9)]);
    rail(4, s * (TUNNEL + 0.05), s * (TUNNEL + 0.06), 0.1, 1.9, 0.1, []);
  }
  add(sheets(tunnel), green);
  add(sheets([...band(4, [[5.6, 2.6], [12, 2.6]], -TUNNEL, TUNNEL)]), shade);
  add(sheets(band(4, [[11.9, 0], [11.9, 3]], -TUNNEL, TUNNEL)), deep);
  add(sheets(band(4, [[-0.04, 0.02], [12, 0.02]], -TUNNEL, TUNNEL)), green);
  // A green tent over the way out, open to the pitch.
  const hood = [];
  const ring = (o, d) => [[-2.6 + d, 0], [-2.6 + d, 2], [-2 + d, 2.55 - d], [2 - d, 2.55 - d], [2.6 - d, 2], [2.6 - d, 0]].map(([m, y]) => spot(4, m, o, y));
  for (let k = 0; k < 18; k++) {
    const [a, b] = [ring(5.8 - k * 0.36, (k % 2) * 0.1), ring(5.8 - (k + 1) * 0.36, ((k + 1) % 2) * 0.1)];
    for (let i = 1; i < a.length; i++) hood.push([a[i - 1], b[i - 1], b[i], a[i], k % 2 ? 1.2 : 0.8]);
  }
  add(sheets(hood), lambert(kit, { vertexColors: true, ...both }), true);

  // Corners: the way in for cars, a green cloth over it and dark walls beside it.
  const over = CORNER.off + DRIVE.rows * CORNER.tread;
  const head = floorOf(CORNER, DRIVE.rows);
  const gateWalls = [];
  for (const side of [1, 3, 5, 7]) {
    for (const s of [-1, 1]) {
      const m = s * DRIVE.wide;
      const q = (o, y, by = 0) => spot(side, m + s * by, o, y);
      for (let r = 0; r < DRIVE.rows; r++) {
        const [a, b, y] = [CORNER.off + r * CORNER.tread, CORNER.off + (r + 1) * CORNER.tread, floorOf(CORNER, r) + 0.85];
        gateWalls.push([q(a, 0), q(b, 0), q(b, y), q(a, y)], [q(a, y), q(b, y), q(b, y, 0.14), q(a, y, 0.14)], [q(a, 0, 0.14), q(b, 0, 0.14), q(b, y, 0.14), q(a, y, 0.14)]);
      }
      gateWalls.push([q(over, 0), q(19, 0), q(19, head), q(over, head)]);
    }
    gateWalls.push(...band(side, [[over, head - 0.7], [over, head + 0.75], [over + 0.14, head + 0.75], [over + 0.14, head]], -DRIVE.wide, DRIVE.wide));
    add(sheets(band(side, [[over, head - 0.7], [19, head - 0.7]], -DRIVE.wide, DRIVE.wide)), shade);
    add(sheets(band(side, [[17.5, 0], [17.5, head]], -DRIVE.wide, DRIVE.wide)), deep);
    add(sheets(band(side, [[0, 0.02], [18, 0.02]], -DRIVE.wide, DRIVE.wide)), concrete);
  }
  add(sheets(gateWalls), green);
  const banner = (w, h, words) => lambert('#FFFFFF', { ...both, map: print(w, h, (c) => {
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
  const drape = banner(1024, 560, (c) => { ticket(c, 512, 200, 190, '#FFFFFF', kit); c.fillStyle = '#FFFFFF'; c.font = `700 170px ${FACE}`; c.fillText('또직관', 512, 440); });
  for (const side of [1, 3, 5, 7]) flat(side, 0, 6.3, 3.95, 2 * DRIVE.wide + 0.3, 6.4, -1.16, drape);

  // The walkway behind the lower stand, and what lies between the two stands: a hall of glass.
  add(sheets(round([[LOW.off + 19.2, GROUND], [31, GROUND]])), concrete);
  const hall = 30.6;
  const day = windows(24, false);
  const glazed = new THREE.MeshStandardMaterial({ map: day, roughness: 0.3, metalness: 0.05, emissive: '#FFFFFF', emissiveMap: windows(24, true), emissiveIntensity: 0, ...both });
  const inside = [];
  const long = { 0: 58, 2: 40, 4: 58, 6: 40 };
  const upright = (side, m0, m1, off, y0, y1, material, tile) => {
    const g = sheets(band(side, [[off, y0], [off, y1]], m0, m1));
    const uv = g.attributes.uv;
    [[m0, 0], [m1, 0], [m1, 1], [m0, 1]].forEach(([m, v], i) => uv.setXY(i, m / tile, v));
    return add(g, material);
  };
  for (const side of [0, 2, 4, 6]) {
    upright(side, -long[side], long[side], hall, GROUND + 0.6, GROUND + 3.6, glazed, 48);
    inside.push(...band(side, [[hall, GROUND], [hall, GROUND + 0.6]], -long[side], long[side]), ...band(side, [[hall, GROUND + 3.6], [hall, 18.4]], -long[side], long[side]));
    for (const s of [-1, 1]) inside.push([spot(side, s * long[side], hall, GROUND), spot(side, s * long[side], 44, GROUND), spot(side, s * long[side], 44, 24), spot(side, s * long[side], hall, 17)]);
  }
  add(sheets(inside), pale);

  // The front of the upper stands, the walkway in them and the counter seats.
  const fascia = [];
  const upperEdge = (side) => Math.max(...seats.filter((s) => s.side === side && s.level && s.off < 24).map((s) => Math.abs(s.m))) + 0.6;
  const extents = { 0: upperEdge(0), 2: upperEdge(2), 4: upperEdge(4), 6: upperEdge(6) };
  const tail = (side) => (side === 4 ? HIGHW : side ? HIGHN : HIGH);
  const lipBack = (side) => (side === 4 ? 19.6 + 9 * 0.8 : 19.6 + 5 * 0.8);
  const upperWalks = [];
  for (const side of [0, 2, 4, 6]) {
    const e = extents[side];
    const rows = side === 4 ? [[-e, -WING], [WING, e]] : [[-e, e]];
    const desk = side === 0 || side === 4;
    const lip = desk ? COUNTER.off - 0.1 : LIP.off - 0.2;
    const y = desk ? COUNTER.y : LIP.y;
    for (const [m0, m1] of rows) {
      fascia.push(...band(side, [[LIP.off + 1.4, 10], [lip, 10], [lip, y + 0.72], [lip + 0.14, y + 0.72], [lip + 0.14, y]], m0, m1));
      upperWalks.push(...band(side, [[lip + 0.1, y], [LIP.off + 0.02, y], [LIP.off + 0.02, LIP.y]], m0, m1));
      // The top bar runs just over the eyes of the first row (myseatcheck.com, 2D).
      rail(side, m0, m1, lip + 0.07, y + 0.72, 0.53, [0.2]);
      for (const [m, s] of [[m0, -1], [m1, 1]]) if (Math.abs(m) > WING + 1) {
        const q = (a, o, h) => spot(side, a, o, h);
        for (const d of [0, s * 0.3]) fascia.push([q(m + d, lip, 10), q(m + d, lipBack(side) + 2, 11.6), q(m + d, lipBack(side) + 2, 15.4), q(m + d, lip, y + 0.72)]);
      }
    }
    // The floor of the walkway lies as high as the last row in front of it.
    const back = tail(side);
    const low = LIP.y + ((side === 4 ? 9 : 5) - 1) * LIP.rise;
    const at = lipBack(side);
    const wide = Math.max(...seats.filter((s) => s.side === side && s.tier === back && s.row === 0).map((s) => Math.abs(s.m))) + 0.55;
    upperWalks.push(...band(side, [[at, low], [back.off, low]], -wide, wide));
    const cuts = [-wide, ...gates.filter((g) => g.side === side).sort((a, b) => a.m0 - b.m0).flatMap((g) => [g.m0, g.m1]), wide];
    for (let i = 0; i < cuts.length; i += 2) upperWalks.push(...band(side, [[back.off, low], [back.off, back.y]], cuts[i], cuts[i + 1]));
    under.length = 0;
    under.push(...band(side, [[LIP.off + 1.4, 10], [back.off, low - 0.6], [back.off + 0.8, back.y - 0.9]], -wide, wide));
    add(sheets(under), shade);
    if (side !== 4) rail(side, -extents[side], extents[side], at + 0.05, low, 0.75, [0.38]);
  }
  add(sheets(fascia), green);
  stands.push(add(sheets(upperWalks), treads));

  // Sky boxes under a terrace with tables. Seven rooms with a balcony each.
  const rooms = [];
  const { half: H } = BOX;
  rooms.push(...band(4, [[LIP.off + 1.4, 10], [BOX.front - 0.35, 10], [BOX.front - 0.35, BOX.y + 0.55], [BOX.front - 0.2, BOX.y + 0.55], [BOX.front - 0.2, BOX.y]], -H, H));
  add(sheets(rooms), pale);
  add(sheets([...band(4, [[BOX.front - 0.2, BOX.y], [BOX.front + 0.95, BOX.y], [BOX.front + 0.95, BOX.y + 0.25], [BOX.glass, BOX.y + 0.25]], -H, H), ...band(4, [[BOX.glass - 1.2, BOX.top], [BOX.glass - 1.2, TERRACE.y - 0.02], [TERRACE.off, TERRACE.y - 0.02]], -WING, WING), ...band(4, [[TERRACE.off + 2 * TERRACE.tread, TERRACE.y + TERRACE.rise], [HIGHW.off, TERRACE.y + TERRACE.rise + 0.1]], -WING, WING), ...[-1, 1].flatMap((s) => band(4, [[TERRACE.off, TERRACE.y], [TERRACE.off + 2 * TERRACE.tread, TERRACE.y]], Math.min(s * H, s * WING), Math.max(s * H, s * WING)))]), concrete);
  add(sheets(band(4, [[BOX.glass - 1.2, BOX.top], [25, BOX.top]], -WING, WING)), shade);
  upright(4, -H, H, BOX.glass, BOX.y + 0.25, BOX.top, glazed, 38);
  rail(4, -H, H, BOX.front - 0.27, BOX.y + 0.55, 0.4, []);
  rail(4, -WING, WING, BOX.glass - 1.05, TERRACE.y, 1, [0.33, 0.66]);
  const fins = [];
  for (let i = 0; i <= BOX.rooms; i++) for (const d of [-0.38, 0.38]) {
    const m = -H + (i * 2 * H) / BOX.rooms + d;
    fins.push([spot(4, m, BOX.front - 0.2, BOX.y), spot(4, m, BOX.glass, BOX.y), spot(4, m, BOX.glass, BOX.top), spot(4, m, BOX.front + 1, BOX.top)], [spot(4, m, BOX.front - 0.2, BOX.y), spot(4, m, BOX.front + 1, BOX.y), spot(4, m, BOX.front + 1, BOX.top), spot(4, m, BOX.front - 0.2, BOX.y + 1.3)]);
  }
  // Pillars stand where their walls meet the balcony.
  for (let i = 0; i <= BOX.rooms; i++) { const m = -H + (i * 2 * H) / BOX.rooms; fins.push(...band(4, [[BOX.front - 0.2, BOX.y + 1.3], [BOX.front + 1, BOX.top]], m - 0.38, m + 0.38)); }
  add(sheets(fins), pale);
  const terraceEnds = [];
  for (const m of [-WING, WING]) terraceEnds.push([spot(4, m, BOX.front, BOX.y - 0.6), spot(4, m, 27, 12), spot(4, m, 27, 15.9), spot(4, m, BOX.front, BOX.y + 1.2)]);
  add(sheets(terraceEnds), pale);

  // Press and control rooms over the middle of the west, where the rows end early.
  const [pressOff, pressY] = [HIGHW.off + 15 * HIGHW.tread, floorOf(HIGHW, 14) + 0.2];
  const press = new THREE.Group();
  // One long pale box with a curved top, a band of windows in it and a door on both sides.
  const [P, back, face] = [27.9, -7.4, -0.5];
  const crown = (x) => 6.2 - 1.8 * (x / P) ** 2;
  const [shape, rear] = [[], []];
  const at = (x, y, z) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < 16; i++) {
    const [a, b] = [i, i + 1].map((k) => -P + (k * P) / 8);
    for (const [z, list] of [[back, rear], [face, shape]]) list.push([at(a, -0.2, z), at(b, -0.2, z), at(b, crown(b), z), at(a, crown(a), z)]);
    shape.push([at(a, crown(a), back), at(b, crown(b), back), at(b, crown(b), face + 0.5), at(a, crown(a), face + 0.5)], [at(a, -0.2, back), at(b, -0.2, back), at(b, -0.2, face), at(a, -0.2, face)]);
  }
  for (const x of [-P, P]) shape.push([at(x, -0.2, back), at(x, -0.2, face), at(x, crown(x), face), at(x, crown(x), back)]);
  const hut = new THREE.Mesh(sheets(shape), pale);
  hut.castShadow = hut.receiveShadow = true;
  // What only the lights outside reach goes dark by night.
  const [dusk, pillar] = [lambert('#D9D8D2', both), lambert('#AEADA6', both)];
  press.add(new THREE.Mesh(sheets(rear), dusk));
  const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2, 2.4).translate(-22, 5.4, -3), pale);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(35.4, 0.5, 0.5).translate(-0.5, 0.75, -0.35), lambert('#EEF0EC'));
  const doors = new THREE.Mesh(sheets([-20.4, 18.8].map((x) => [at(x - 0.8, 0.1, face + 0.03), at(x + 0.8, 0.1, face + 0.03), at(x + 0.8, 2.2, face + 0.03), at(x - 0.8, 2.2, face + 0.03)])), deep);
  press.add(hut, tower, sill, doors);
  for (const [w, h, x, y, z, turn] of [[35, 2.1, -0.5, 2.05, face + 0.03, 0], [44, 1.5, 0, 2.2, back - 0.03, Math.PI]]) {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * w) / 34);
    const m = new THREE.Mesh(g.rotateY(turn), glazed);
    m.position.set(x, y, z);
    press.add(m);
  }
  press.position.copy(spot(4, 0, pressOff, pressY));
  press.rotation.y = turnOf(4);
  root.add(press);

  // Cloth over rows of seats, sagging a little from row to row. The picture on it stands
  // upright as seen from the pitch.
  const covers = (side, tier, m0, m1, from, to, material) => {
    const g = new THREE.PlaneGeometry(1, 1, 1, Math.ceil((to - from) * 6));
    const [v, uv, p] = [g.attributes.position, g.attributes.uv, new THREE.Vector3()];
    for (let i = 0; i < v.count; i++) {
      const row = lerp(from, to, uv.getY(i));
      spot(side, lerp(m0, m1, uv.getX(i)), tier.off + (row + 0.5) * tier.tread, tier.y + row * tier.rise + 0.9 - 0.04 * (1 - Math.cos(row * 2 * Math.PI)), p);
      v.setXYZ(i, p.x, p.y, p.z);
    }
    g.computeVertexNormals();
    add(g, material, true);
  };
  // The closed rows in the middle of the west are light green with white marks down the middle.
  const pastel = (n) => lambert('#FFFFFF', { ...both, map: print(256, 256, (c) => {
    c.fillStyle = MINT;
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) { c.fillStyle = 'rgba(8,60,44,.35)'; c.fillRect(0, (i * 256) / n, 256, 3); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(108, ((i + 0.35) * 256) / n, 40, 110 / n); }
  }) });
  // The south has cloth from the front row of 1C up to the screen.
  const reachOf = (section, most) => { const ms = seats.filter((s) => s.zone === 'S' && s.section === section).map((s) => s.m).sort((a, b) => b - a); return [Math.max(ms.at(-1), ms[0] - most) - 0.25, ms[0] + 0.25]; };
  const poster = (w, h, y, size) => banner(w, h, (c) => { ticket(c, w / 2, y, size, '#FFFFFF', kit); c.fillStyle = '#FFFFFF'; c.font = `700 ${size * 0.8}px ${FACE}`; c.fillText('또직관', w / 2, y + size * 1.15); });
  covers(SIDE.S, LOW, ...reachOf('9C', 99), -0.4, 23.5, poster(512, 1024, 420, 170));
  covers(SIDE.S, LIP, ...reachOf('9F', 99), -0.4, 4.5, banner(512, 256, (c) => { c.font = `700 90px ${FACE}`; c.fillText('JEONBUK', 256, 132); }));
  covers(SIDE.S, HIGHN, ...reachOf('9G', 4.6), -0.4, 9.6, banner(384, 640, (c) => { c.font = `700 105px ${FACE}`; c.fillText('또직관', 192, 470); }));
  const [centre, east] = [gates.find((g) => g.zone === 'W' && g.name === '2J'), gates.find((g) => g.zone === 'W' && g.name === '2L')];
  const [c1, c0] = [centre.m1 + 12.5 * 0.49, centre.m0 - 12.5 * 0.49];
  covers(4, HIGHW, c0 + 0.15, centre.m0 - 0.2, 0, 3.9, pastel(3));
  covers(4, HIGHW, centre.m1 + 0.2, c1 - 0.15, 0, 3.9, pastel(3));
  covers(4, HIGHW, c0 + 0.15, c1 - 0.15, 4.1, 14.5, pastel(7));
  covers(4, HIGHW, east.m1 + 0.2, east.m1 + 4.8, 0, 3.9, pastel(3));
  covers(4, HIGHW, east.m1 - 1.9, east.m1 + 4.8, 4.1, 7.8, pastel(3));

  // Ways into the upper stands: a well with low walls and a door, and a plate with the names
  // of the sections beside it.
  const wells = { floor: [], wall: [], door: [], sign: [] };
  for (const g of gates) {
    const { side, tier, m0, m1, deep: n } = g;
    const [o0, o1] = [tier.off, tier.off + n * tier.tread];
    const low = LIP.y + ((side === 4 ? 9 : 5) - 1) * LIP.rise;
    const high = floorOf(tier, n);
    const q = (m, o, y) => spot(side, m, o, y);
    wells.floor.push([q(m0, o0, low), q(m1, o0, low), q(m1, o1, low), q(m0, o1, low)]);
    for (const [m, s] of [[m0, 1], [m1, -1]]) for (const d of [0, s * 0.14]) wells.wall.push([q(m + d, o0, low), q(m + d, o1, low), q(m + d, o1, high + 0.8), q(m + d, o0, tier.y + 0.85)]);
    for (const [m, s] of [[m0, 1], [m1, -1]]) wells.wall.push([q(m, o0, tier.y + 0.85), q(m + s * 0.14, o0, tier.y + 0.85), q(m + s * 0.14, o1, high + 0.8), q(m, o1, high + 0.8)]);
    wells.wall.push([q(m0, o1, low), q(m1, o1, low), q(m1, o1, high + 0.85), q(m0, o1, high + 0.85)], [q(m0, o1 + 0.14, high), q(m1, o1 + 0.14, high), q(m1, o1 + 0.14, high + 0.85), q(m0, o1 + 0.14, high + 0.85)], [q(m0, o1, high + 0.85), q(m1, o1, high + 0.85), q(m1, o1 + 0.14, high + 0.85), q(m0, o1 + 0.14, high + 0.85)]);
    wells.door.push([q(m0 + 0.5, o1 - 0.04, low), q(m1 - 0.5, o1 - 0.04, low), q(m1 - 0.5, o1 - 0.04, high - 0.55), q(m0 + 0.5, o1 - 0.04, high - 0.55)]);
    // The ways in upstairs have the numbers 21 to 27.
    plate(`${g.zone} ${21 + 'CEGJLNQ'.indexOf(g.name[1])}`, side, (m0 + m1) / 2, o1 - 0.06, high + 0.4, 1.7, 0.62);
  }
  add(sheets(wells.floor), concrete);
  add(sheets(wells.wall), pale);
  add(sheets(wells.door), deep);

  // Columns and sloping beams carry the upper stands; they show at the open corners.
  const [columns, beams] = [[], []];
  for (const side of [0, 2, 4, 6]) {
    const tier = tail(side);
    const n = side % 4 ? 5 : 7;
    const lift = (off) => tier.y - 1.5 + ((off - tier.off) / tier.tread) * tier.rise;
    for (let i = -n; i <= n; i++) {
      let m = (i * (side % 4 ? 42 : 60)) / n;
      // Not where people come in.
      const way = gates.find((g) => g.side === side && m > g.m0 - 0.8 && m < g.m1 + 0.8);
      if (way) m = m > (way.m0 + way.m1) / 2 ? way.m1 + 0.9 : way.m0 - 0.9;
      // Behind the scoreboards the stand is lower.
      const top = side % 4 && Math.abs(m) < 10 ? 33 : Math.abs(i) === n ? 37 : 46;
      beams.push([spot(side, m, 21, 9.8), spot(side, m, tier.off, lift(tier.off))], [spot(side, m, tier.off, lift(tier.off)), spot(side, m, top, lift(top))]);
      columns.push([spot(side, m, 25, GROUND), spot(side, m, 25, 11.6)], [spot(side, m, Math.min(top, 36), GROUND), spot(side, m, Math.min(top, 36), lift(Math.min(top, 36)))]);
      if (top > 40) columns.push([spot(side, m, 46, GROUND), spot(side, m, 46, lift(46))]);
    }
  }
  const frame = tubes([...columns, ...beams], 0.55, pillar);
  frame.castShadow = true;
  root.add(frame);

  const m4 = new THREE.Matrix4();
  const stair = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.34), lambert('#D2C8AE'), stairs.length);
  stairs.forEach(([side, m, off, y, h], i) => { const p = spot(side, m, off); stair.setMatrixAt(i, m4.makeRotationY(turnOf(side)).scale(new THREE.Vector3(1, h, 1)).setPosition(p.x, y, p.z)); });
  stair.receiveShadow = true;
  root.add(stair, tubes(bars, 0.028, lambert('#8FA39B')));

  // Tables. In the corners they are dark green steel boxes with a black top and a raised edge
  // toward the pitch; elsewhere a black counter on thin legs.
  const furniture = (kind, list) => list.forEach(([g, material]) => {
    const those = desks.filter((d) => d.kind === kind);
    const mesh = new THREE.InstancedMesh(g, material, those.length);
    those.forEach((d, i) => { const p = spot(d.side, d.m, d.off); mesh.setMatrixAt(i, m4.makeRotationY(turnOf(d.side)).scale(new THREE.Vector3(d.long, 1, 1)).setPosition(p.x, d.y, p.z)); });
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  });
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const granite = new THREE.MeshStandardMaterial({ color: '#16181A', roughness: 0.25, metalness: 0.1 });
  furniture('slab', [[box(1, 0.05, 0.42, 0, 0.72, 0), granite], [box(1, 0.09, 0.04, 0, 0.76, 0.2), black], [box(1, 0.5, 0.03, 0, 0.42, 0.17), green]]);
  // Light green boards with a white edge hide the tables beside the middle.
  const mint = lambert(MINT);
  const paper = lambert('#EDF3EF');
  furniture('mint', [[box(1, 0.05, 0.42, 0, 0.72, 0), granite], [box(1, 0.74, 0.04, 0, 0.4, 0.21), mint], [box(1, 0.05, 0.05, 0, 0.8, 0.21), paper], [box(0.1, 0.22, 0.02, 0, 0.44, 0.24), paper]]);
  furniture('box', [[box(1, 0.05, 0.38, 0, 0.72, 0), granite], [box(1, 0.66, 0.05, 0, 0.36, 0.17), green], [box(1, 0.13, 0.03, 0, 0.8, 0.19), green], [box(0.03, 0.7, 0.36, -0.485, 0.36, 0), green], [box(0.03, 0.7, 0.36, 0.485, 0.36, 0), green], [box(1, 0.36, 0.42, 0, 0.18, -0.98), green]]);

  // A small electronic sign over the middle of the east stand.
  const small = new THREE.Mesh(new THREE.BoxGeometry(7, 1.5, 0.5), lambert('#23292A'));
  small.position.copy(spot(0, 0, 50.6, 31.2));
  small.rotation.y = turnOf(0);
  small.castShadow = true;
  root.add(small);

  const { detail: fit, spotlight, mark } = instancedSeats(seats, root, { seatColor, tint: TINT });
  const names = sectionLabels(labels, TINT);
  names.children.forEach((s) => { s.scale.multiplyScalar(1.1); s.userData.back = false; });
  root.add(names);

  const map = adverts();
  const led = lambert('#FFFFFF', { map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0 });
  root.add(buildBoards([
    { x: 40.2, z: 0, ry: -Math.PI / 2, long: 96, repeat: 4 },
    ...[-1, 1].map((s) => ({ x: 0, z: s * 58.2, ry: s > 0 ? Math.PI : 0, long: 62, repeat: 2.6 })),
  ], led, '#1B1D21'));
  // The electronic strip along the front of the long upper stands.
  for (const side of [SIDE.E, SIDE.W]) {
    const off = side === 4 ? BOX.front - 0.38 : COUNTER.off - 0.13;
    const e = side === 4 ? BOX.half : extents[side];
    const g = sheets(band(side, [[off, 10.1], [off, 11]], -e, e));
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => g.attributes.uv.setXY(i, (u * e) / 13, v));
    root.add(new THREE.Mesh(g, led));
  }
  // Banners along the front of the ends, and at the foot of the lower stands.
  const words = (n, list) => banner(4096, 100, (c) => { c.font = `700 66px ${FACE}`; for (let i = 0; i < n; i++) c.fillText(list[i % list.length], (4096 / n) * (i + 0.5), 53); });
  const strips = [words(8, ['또직관', 'JEONBUK']), words(6, ['JEONBUK', '전주성', '또직관']), words(5, ['또직관', 'JEONBUK'])];
  for (const side of [SIDE.N, SIDE.S]) flat(side, 0, LIP.off - 0.24, 11, 2 * extents[side], 1.7, 0, strips[0]);
  for (const m of [-20.5, 20.5]) flat(SIDE.N, m, -0.08, 0.72, 36, 1.15, 0, strips[1]);
  for (const s of [-1, 1]) flat(SIDE.W, (s * (WING + extents[4])) / 2, COUNTER.off - 0.14, 10.75, extents[4] - WING - 0.4, 1.05, 0, strips[2]);

  const corners = buildCorners();
  root.add(buildGoals(), corners.group);
  const benches = dugouts(root, { x: -X0 + 0.5, table: 5.2, rows: [
    { z: -14, long: 12, seat: '#0F6B4C', bib: '#17392F', sign: 'JEONBUK' },
    { z: 14, long: 12, seat: '#3A3F48', bib: '#C9E265', sign: 'AWAY' },
  ] });
  const board = scoreboards();
  root.add(board.group);

  // Roof. The first child is what the page asks when it looks for things in the way.
  const roof = new THREE.Group();
  const made = buildRoof(seats);
  roof.add(...made.covers, ...made.frame);
  const { bulbs, glow } = lampHeads(made.lamps);
  roof.add(bulbs, glow);
  root.add(roof);

  const fans = crowd(seats, people, {
    pool: POOL,
    light: true,
    queues: [[(s) => s.home, 0.96, 0.24], [(s) => s.away, 0.85, 0.07], [(s) => s.open && !s.home && !s.away, 0.97, 0.69]],
    side: (s) => (s.away ? -1 : s.home ? 1 : 0),
    first: (s) => (s.away || s.home ? Math.abs(s.x) / 60 + s.level * 0.9 : s.level * 0.95 + Math.abs(s.zone === 'N' || s.zone === 'S' ? s.x : s.z) / 90) * 0.9 + (s.home || s.away ? (s.off / 30) * 0.4 : 0),
    loyal: [0.88, 0.4, 0.95],
  });
  fans.meshes.forEach((m) => root.add(m));
  const shell = new THREE.Group();
  root.add(shell);
  const outside = buildOutside(shell, { rough, glazed });
  const skin = new Set([...made.skin, dusk, pillar]);
  shell.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => { if (m !== glazed) skin.add(m); }); });
  return { root, covers: made.covers, stands, seats, roof, glow, bulbs, lamps: made.lamps, led, glazed, board, fans, flags: [], outside: outside.group, detail: (eye) => { fit(eye); benches(eye); }, spotlight, mark, names, skin: [...skin], lit: outside.lit, corners, night: (dark) => { made.night(dark); outside.night(dark); } };
}
