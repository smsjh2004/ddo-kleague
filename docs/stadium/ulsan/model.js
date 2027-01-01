// 문수축구경기장, built from numbers in metres and matched to photos of every side, to the map and to
// what the club and the city have told about its seats. See ../shape.js for the axes and ring.js
// for the line of the stands.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { adverts, buildBoards, buildCorners, buildGoals, markings, ticket } from '../field.js';
import { lampHeads, poolOf } from '../lights.js';
import { concreteMap, crowd, dugouts, fineMap, instancedSeats, print, sectionLabels } from '../parts.js';
import { boxes, buildRooms } from './glass.js';
import { buildOutside } from './outside.js';
import { FOOT, GROUND, RING, sheets, X0 } from './ring.js';
import { buildRoof } from './roof.js';
import { buildScreens } from './screens.js';
import { AISLE, DRIVE, DRIVES, floorOf, GATE, LOW, MID, seatColor, seatList, SECTIONS, SIGN, STANDING, TINT, TOP } from './seats.js';

const { lerp } = THREE.MathUtils;
const FONT = '"IBM Plex Sans KR", sans-serif';
export const POOL = poolOf(82, 101);
const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const ALL = [-5, 59];

const [FW, FH] = [100, 138];
function groundTexture() {
  const S = 14;
  return canvas(FW * S, FH * S, (c) => {
    c.scale(S, S);
    c.translate(FW / 2, FH / 2);
    // The strip round the grass is turquoise, a little of the floor before the stands is grey.
    c.fillStyle = '#8A8A84';
    c.fillRect(-FW / 2, -FH / 2, FW, FH);
    c.fillStyle = '#4FB3AE';
    c.beginPath(); c.roundRect(-44.6, -63.6, 89.2, 127.2, 9); c.fill();
    c.save();
    c.beginPath(); c.roundRect(-39.5, -58, 79, 116, 6); c.clip();
    for (let i = 0; i < 24; i++) for (let k = 0; k < 2; k++) { c.fillStyle = i % 2 ? '#39792A' : '#4E9438'; c.fillRect(-40 + i * 3.4 - 0.8, -58, 3.45, 116); }
    c.fillStyle = 'rgba(20,60,10,.05)';
    for (let i = 0; i < 9000; i++) c.fillRect(Math.random() * 80 - 40, Math.random() * 118 - 59, 0.35, 0.9);
    c.restore();
    markings(c);
  });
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
  const treads = lambert('#BAB6AB', { map: concreteMap(), vertexColors: true, ...both });
  const concrete = lambert('#B9B5AA', { vertexColors: true, ...both });
  const shade = lambert('#6A6B6C', { emissive: '#101114', vertexColors: true, ...both });
  const deep = new THREE.MeshBasicMaterial({ color: '#12161D', ...both });
  const paper = (w, h, draw) => lambert('#FFFFFF', { ...both, map: print(w, h, draw) });

  // ---- The ground. ----
  const floor = new THREE.PlaneGeometry(FW, FH);
  const fine = fineMap();
  const turf = lambert('#FFFFFF', { map: groundTexture() });
  turf.onBeforeCompile = (shader) => {
    shader.uniforms.fine = { value: fine };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D fine;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.55 + 0.9 * texture2D(fine, vMapUv * vec2(33.0, 46.0)).r;');
  };
  add(floor.rotateX(-Math.PI / 2), turf).position.y = 0.01;

  const { seats, labels } = seatList();
  const [bars, stairs] = [[], []];
  const rail = (line, a, b, off, y, tall = 1, lines = [0.35, 0.68], into = bars) => {
    const long = line.metres(b, off) - line.metres(a, off);
    const n = Math.max(1, Math.round(long / 2));
    const at = (i) => line.spot(lerp(a, b, i / n), off, y);
    for (let i = 0; i <= n; i++) into.push([at(i), at(i).setY(y + tall)]);
    for (const h of [...lines, tall]) for (let i = 0; i < n; i++) into.push([at(i).setY(y + h), at(i + 1).setY(y + h)]);
  };

  // ---- Steps. The lower stand is cut by the four ways for cars, the upper one by its gates. ----
  const slabs = [];
  // Metres beside a bay, as a function of the distance behind the line.
  const beside = (line, u, by) => (off) => line.shift(u, off, by);
  for (let r = 0; r < LOW.rows; r++) {
    const [off, y] = [r * LOW.tread, floorOf(LOW, r)];
    const profile = [[off, y - LOW.rise - (r ? 0 : 1.1)], [off, y, 0.62], [off + LOW.tread, y, 0.97]];
    if (r >= DRIVE.rows) { slabs.push(...FOOT.band(profile, ...ALL)); continue; }
    DRIVES.forEach((u, i) => slabs.push(...FOOT.band(profile, beside(FOOT, u, DRIVE.half), beside(FOOT, DRIVES[i + 1] ?? DRIVES[0] + 64, -DRIVE.half))));
  }
  for (let r = 0; r < MID.rows; r++) {
    const [off, y] = [MID.off + r * MID.tread, floorOf(MID, r)];
    slabs.push(...RING.band([[off, y - MID.rise - (r ? 0 : 0.3)], [off, y, 0.62], [off + MID.tread, y, 0.97]], ...ALL));
  }
  const gates = SECTIONS.UPPER.map(([zone, , a, b, no]) => ({ zone, no, u: (a + b) / 2 }));
  const wells = [...gates].sort((p, q) => p.u - q.u);
  for (let r = 0; r < TOP.rows; r++) {
    const [off, y] = [TOP.off + r * TOP.tread, floorOf(TOP, r)];
    const profile = [[off, y - TOP.rise - (r ? 0 : 0.2)], [off, y, 0.62], [off + TOP.tread, y, 0.97]];
    if (r >= GATE.rows) slabs.push(...RING.band(profile, ...ALL));
    else wells.forEach(({ u }, i) => slabs.push(...RING.band(profile, beside(RING, u, GATE.wide / 2), beside(RING, wells[i + 1]?.u ?? wells[0].u + 64, -GATE.wide / 2))));
  }
  const stands = [add(sheets(slabs), treads)];

  // Steps in the aisles, half as high as a row.
  const aisle = (tier, u, from, to, wide = AISLE - 0.15) => {
    for (let r = from; r < to; r++) stairs.push([tier.line, u, tier.off + (r + 1) * tier.tread - 0.16, floorOf(tier, r) + tier.rise / 4, tier.rise / 2, wide]);
    for (let r = from + 1; r + 3 < to; r += 4) {
      const [p, q] = [r, r + 3].map((k) => tier.line.spot(u, tier.off + (k + 0.4) * tier.tread, floorOf(tier, k)));
      const [a, b] = [p, q].map((v) => v.clone().setY(v.y + 0.9));
      bars.push([p, a], [a, b], [b, q]);
    }
  };
  const edges = (list, skip = []) => [...new Set(list.flatMap(([, , a, b]) => [a, b]).map((u) => +((((u + 5) % 64) + 64) % 64 - 5).toFixed(4)))].filter((u) => !skip.includes(u));
  for (const u of edges(SECTIONS.LOWER, DRIVES)) aisle(LOW, u, 0, LOW.rows - 1);
  for (const u of edges(SECTIONS.MIDDLE)) aisle(MID, u, 0, MID.rows - 1);
  for (const [, , a, b] of SECTIONS.MIDDLE) if (b - a === 2) aisle(MID, (a + b) / 2, 8, MID.rows - 1, 0.85);
  for (const u of edges(SECTIONS.UPPER)) aisle(TOP, u, 0, TOP.rows - 1);

  // ---- The low wall before the first row, with a white rail; the corners are open. ----
  const walls = [];
  DRIVES.forEach((u, i) => {
    const [from, to] = [beside(FOOT, u, DRIVE.half), beside(FOOT, DRIVES[i + 1] ?? DRIVES[0] + 64, -DRIVE.half)];
    walls.push(...FOOT.band([[-1.15, 0], [-1.15, 1.25, 0.85], [-0.95, 1.25], [-0.95, 1.1], [0, 1.1, 0.9]], from, to));
    rail(FOOT, from(-1.05), to(-1.05), -1.05, 1.25, 0.72, [0.36]);
  });

  // ---- Names of the sections on both front walls, and the joints between their plates. ----
  const tags = [];
  const joints = [];
  const plate = (line, zone, name, u, off, y) => {
    const n = line.turnOf(u);
    const p = line.spot(u, off, y);
    const side = new THREE.Vector3(Math.cos(n), 0, -Math.sin(n)).multiplyScalar(0.62);
    const lower = [p.clone().sub(side), p.clone().add(side)];
    tags.push([zone, name, [...lower, ...[lower[1], lower[0]].map((v) => v.clone().setY(y + 0.46))]]);
  };
  for (const [zone, section, a, b] of SECTIONS.LOWER) plate(FOOT, zone, zone + section, (a + b) / 2, -1.18, 0.62);
  for (const [zone, section, a, b] of SECTIONS.MIDDLE) plate(RING, zone, zone + section, (a + b) / 2, MID.off - 0.5, MID.y + 0.27);
  for (let u = -5; u < 59; u += 0.5) {
    const [p, q] = [FOOT.spot(u, -1.16), RING.spot(u, MID.off - 0.56)];
    if (!DRIVES.some((d) => Math.abs(FOOT.metres(u, 0) - FOOT.metres(d, 0)) < DRIVE.half + 0.1)) joints.push([p.x, 0.62, p.z, FOOT.turnOf(u), 0.03, 1.2, 0.02]);
    joints.push([q.x, MID.y - 0.45, q.z, RING.turnOf(u), 0.03, 1.36, 0.02]);
  }
  root.add(boxes(joints, lambert('#8B877C'), false));
  const named = sheets(tags.map(([, , q]) => q));
  tags.forEach((_, i) => { const [x, y] = [(i % 8) / 8, 1 - Math.floor(i / 8) / 16]; [[0, 1], [1, 1], [1, 0], [0, 0]].forEach(([s, t], k) => named.attributes.uv.setXY(i * 4 + k, x + s / 8, y - t / 16)); });
  add(named, paper(1536, 1152, (c) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 50px ${FONT}`;
    tags.forEach(([zone, name], i) => {
      const [x, y] = [(i % 8) * 192, Math.floor(i / 8) * 72];
      c.fillStyle = '#F4F6F8';
      c.fillRect(x, y, 192, 72);
      c.fillStyle = SIGN[zone];
      c.fillRect(x, y, 20, 72);
      c.fillStyle = '#1B2230';
      c.fillText(name, x + 106, y + 39);
    });
  }));

  // ---- The walkway behind the lower stand and the one over it. ----
  const deck = LOW.rows * LOW.tread;
  walls.push(...FOOT.band([[deck, GROUND - 0.15], [deck + 1, GROUND, 0.85]], ...ALL));
  // The two lines part in the corners, so the floor starts from the lower stand's own.
  add(sheets([...FOOT.band([[deck + 0.9, GROUND - 0.03], [20.5, GROUND - 0.03]], ...ALL), ...RING.band([[19, GROUND - 0.02], [44, GROUND - 0.02]], ...ALL)]), concrete);
  const inner = MID.off - 0.55;
  const lip = MID.y + 0.25;
  walls.push(...RING.band([[inner, MID.y - 1.15], [inner, lip], [inner + 0.18, lip, 0.95], [inner + 0.18, MID.y], [MID.off + 0.01, MID.y, 0.95]], ...ALL));
  const SOFFIT = 9.5;
  add(sheets(RING.band([[inner, MID.y - 1.15], [inner + 1.6, SOFFIT, 0.9], [22.6, SOFFIT + 2, 0.75]], ...ALL)), shade);
  rail(RING, ...ALL, inner + 0.08, lip, 0.72, [0.24, 0.48]);
  // Strip lights under it.
  const tubesOf = [];
  for (let u = -4.75; u < 59; u += 0.5) { const p = RING.spot(u, 15.2); tubesOf.push([p.x, SOFFIT + 0.16, p.z, RING.turnOf(u), 1.5, 0.07, 0.2]); }
  const strips = lambert('#F4F6F8', { emissive: '#FFF1D6', emissiveIntensity: 0 });
  root.add(boxes(tubesOf, strips, false));
  // Broad pillars stand in the walkway at every other mast.
  const pillars = [];
  for (let u = -5; u < 59; u += 2) {
    const n = RING.turnOf(u);
    const side = new THREE.Vector3(Math.cos(n), 0, -Math.sin(n));
    const at = (off, y, s) => RING.spot(u, off, y).addScaledVector(side, s * 0.9);
    for (const s of [-1, 1]) pillars.push([at(17.6, GROUND, s), at(18.8, GROUND, s), at(18.8, SOFFIT + 1.3, s), at(17.6, SOFFIT + 1.1, s), 0.9]);
    for (const off of [17.6, 18.8]) pillars.push([at(off, GROUND, -1), at(off, GROUND, 1), at(off, SOFFIT + 1.2, 1), at(off, SOFFIT + 1.2, -1), 0.95]);
  }
  add(sheets(pillars), concrete, true);

  // ---- The kerb between the middle and the upper stand, and the gates in it. ----
  const kerb = MID.off + MID.rows * MID.tread;
  wells.forEach(({ u }, i) => {
    const [from, to] = [beside(RING, u, GATE.wide / 2), beside(RING, wells[i + 1]?.u ?? wells[0].u + 64, -GATE.wide / 2)];
    walls.push(...RING.band([[kerb + 0.1, GATE.floor - 0.6], [kerb + 0.1, TOP.y + 0.15], [kerb + 0.3, TOP.y + 0.15], [kerb + 0.3, TOP.y], [TOP.off + 0.02, TOP.y, 0.95]], from, to));
    rail(RING, from(kerb + 0.2), to(kerb + 0.2), kerb + 0.2, TOP.y + 0.15, 0.72, [0.36]);
  });
  const end = TOP.off + GATE.rows * TOP.tread;
  const high = floorOf(TOP, GATE.rows);
  const cheeks = { E: [], N: [], W: [], S: [] };
  const plates = new Map();
  for (const { u, zone, no } of gates) {
    const w = GATE.wide / 2;
    const q = (by, off, y) => RING.spot(RING.shift(u, off, by), off, y);
    walls.push([q(-w, kerb - 0.1, GATE.floor), q(w, kerb - 0.1, GATE.floor), q(w, 32, GATE.floor), q(-w, 32, GATE.floor), 0.85]);
    // Coloured cheeks climb with the rows; over the way in lies a plate with the number.
    for (const s of [-1, 1]) {
      for (const d of [0, 0.16]) cheeks[zone].push([q(s * (w - d), kerb + 0.1, GATE.floor), q(s * (w - d), end, GATE.floor), q(s * (w - d), end, high + 1.05), q(s * (w - d), kerb + 0.1, TOP.y + 0.95)]);
      cheeks[zone].push([q(s * w, kerb + 0.1, TOP.y + 0.95), q(s * (w - 0.16), kerb + 0.1, TOP.y + 0.95), q(s * (w - 0.16), end, high + 1.05), q(s * w, end, high + 1.05)], [q(s * w, kerb + 0.1, GATE.floor), q(s * (w - 0.16), kerb + 0.1, GATE.floor), q(s * (w - 0.16), kerb + 0.1, TOP.y + 0.95), q(s * w, kerb + 0.1, TOP.y + 0.95)]);
    }
    // Below the rows the cheeks are bare concrete on the side of the walkway.
    for (const s of [-1, 1]) walls.push([q(s * (w + 0.04), kerb + 0.1, GATE.floor), q(s * (w + 0.04), end + 0.2, GATE.floor), q(s * (w + 0.04), end + 0.2, high - 0.2), q(s * (w + 0.04), kerb + 0.1, TOP.y - 0.2), 0.9]);
    const top = high + 1.05;
    cheeks[zone].push([q(-w, end, top), q(w, end, top), q(w, end + 0.2, top), q(-w, end + 0.2, top)], [q(w, end + 0.2, high - 0.1), q(-w, end + 0.2, high - 0.1), q(-w, end + 0.2, top), q(w, end + 0.2, top)]);
    // Seen from the pitch the left end is the one with fewer bays.
    plates.set(no, [q(-w, end - 0.02, high - 0.2), q(w, end - 0.02, high - 0.2), q(w, end - 0.02, top), q(-w, end - 0.02, top)]);
  }
  for (const [zone, list] of Object.entries(cheeks)) add(sheets(list), lambert(SIGN[zone], both));
  // All number plates share one picture.
  const signs = sheets([...plates.values()]);
  [...plates.keys()].forEach((no, i) => { const [x, y] = [((no - 1) % 4) / 4, 1 - Math.floor((no - 1) / 4) / 8]; [[0, 1], [1, 1], [1, 0], [0, 0]].forEach(([u, v], k) => signs.attributes.uv.setXY(i * 4 + k, x + u / 4, y - v / 8)); });
  const zoneOf = Object.fromEntries(gates.map((g) => [g.no, g.zone]));
  add(signs, paper(1408, 896, (c) => {
    c.textBaseline = 'middle';
    for (let no = 1; no <= 32; no++) {
      const [x, y] = [((no - 1) % 4) * 352, Math.floor((no - 1) / 4) * 112];
      c.fillStyle = SIGN[zoneOf[no]];
      c.fillRect(x, y, 352, 112);
      c.fillStyle = zoneOf[no] === 'W' ? '#1B1B1B' : '#FFFFFF';
      c.textAlign = 'left';
      c.font = `700 84px ${FONT}`;
      c.fillText(String(no), x + 36, y + 62);
      c.textAlign = 'right';
      c.font = `700 26px ${FONT}`;
      c.fillText(`${zoneOf[no]}석`, x + 322, y + 44);
      c.fillText('나가는 곳', x + 322, y + 78);
    }
  }));

  // ---- The top of the stand. ----
  const last = TOP.off + TOP.rows * TOP.tread;
  walls.push(...RING.band([[last, 28.2], [last, 28.65, 0.9], [39.1, 28.65, 0.95], [39.1, 27.6]], ...ALL));
  add(sheets(walls), concrete, true);

  // ---- Ways for cars in the corners: walls that climb with the rows, and cloth over the rear. ----
  const cheek = [];
  const over = DRIVE.rows * LOW.tread;
  const head = floorOf(LOW, DRIVE.rows);
  DRIVES.forEach((u, i) => {
    const q = (by, off, y) => FOOT.spot(FOOT.shift(u, off, by), off, y);
    for (const s of [-1, 1]) {
      for (let r = 0; r < DRIVE.rows; r += 2) {
        const [a, b] = [r ? r * LOW.tread : -1.15, (r + 2) * LOW.tread];
        const y = (off) => 1.1 + (Math.max(0, off) / LOW.tread) * LOW.rise + 0.75;
        cheek.push([q(s * DRIVE.half, a, 0), q(s * DRIVE.half, b, 0), q(s * DRIVE.half, b, y(b)), q(s * DRIVE.half, a, y(a)), 0.85], [q(s * DRIVE.half, a, y(a)), q(s * DRIVE.half, b, y(b)), q(s * (DRIVE.half + 0.22), b, y(b)), q(s * (DRIVE.half + 0.22), a, y(a)), 1], [q(s * (DRIVE.half + 0.22), a, 0.6), q(s * (DRIVE.half + 0.22), b, y(b) - 1), q(s * (DRIVE.half + 0.22), b, y(b)), q(s * (DRIVE.half + 0.22), a, y(a)), 0.9]);
      }
      cheek.push([q(s * DRIVE.half, over, 0), q(s * DRIVE.half, 20, 0), q(s * DRIVE.half, 20, head), q(s * DRIVE.half, over, head), 0.7]);
    }
    const [l, r] = [beside(FOOT, u, -DRIVE.half), beside(FOOT, u, DRIVE.half)];
    cheek.push(...FOOT.band([[over, head - 0.9], [over, head + 0.7, 0.95], [over + 0.2, head + 0.7], [over + 0.2, head]], l, r), ...FOOT.band([[over, head - 0.9], [20, head - 0.9, 0.6]], l, r));
    add(sheets(FOOT.band([[-1.15, 0.03], [20, 0.03]], l, r)), lambert('#8F8D88', both));
    add(sheets(FOOT.band([[19, 0], [19, head]], l, r)), deep);
    // In the north-east the way is open to the sky; printed cloth lies over the other three.
    if (i === 3) return;
    const cloth = new THREE.PlaneGeometry(1, 1, 1, 10);
    const [v, uv] = [cloth.attributes.position, cloth.attributes.uv];
    for (let k = 0; k < v.count; k++) { const off = lerp(5, over + 0.1, uv.getY(k)); const p = q((uv.getX(k) * 2 - 1) * (DRIVE.half + 0.15), off, 1.1 + (off / LOW.tread) * LOW.rise + 0.8 - 0.15 * Math.sin(uv.getY(k) * Math.PI)); v.setXYZ(k, p.x, p.y, p.z); }
    cloth.computeVertexNormals();
    add(cloth, paper(512, 512, (c) => { c.fillStyle = '#F2F5F8'; c.fillRect(0, 0, 512, 512); ticket(c, 256, 190, 170, kit, '#FFFFFF'); c.fillStyle = kit; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 120px ${FONT}`; c.fillText('또직관', 256, 385); }), true);
  });
  add(sheets(cheek), concrete, true);

  // ---- Standing: white frames in the four middle sections of the south, one to three rows. ----
  const white = [];
  const thin = [];
  for (const [zone, section, a, b] of SECTIONS.LOWER) {
    if (zone !== 'S' || !STANDING.includes(section)) continue;
    for (let r = 0; r < LOW.rows; r += 3) {
      const off = (r + 0.05) * LOW.tread;
      const y = floorOf(LOW, r);
      const [m0, m1] = [FOOT.metres(a, off) + AISLE / 2 + 0.05, FOOT.metres(b, off) - AISLE / 2 - 0.05];
      const at = (m, h) => FOOT.spot(FOOT.bayAt(m, off), off, y + h);
      const n = 6;
      for (let i = 0; i <= n; i++) { const m = lerp(m0, m1, i / n); white.push([at(m, 0), at(m, 1.12)]); }
      for (const h of [0.62, 1.12]) white.push([at(m0, h), at(m1, h)]);
      for (let i = 0; i < n * 4; i++) if (i % 4) thin.push([at(lerp(m0, m1, i / (n * 4)), 0.62), at(lerp(m0, m1, i / (n * 4)), 1.12)]);
    }
  }
  // Shorter bars like these stand in the section beside the south-western corner too.
  for (const [zone, section, a, b] of SECTIONS.LOWER) if (zone === 'W' && (section === 2 || section === 3)) for (let r = 3; r < LOW.rows; r += 5) for (const [p, q] of [[0.08, 0.44], [0.56, 0.92]]) {
    const off = r * LOW.tread;
    rail(FOOT, lerp(a, b, p), lerp(a, b, q), off, floorOf(LOW, r), 1, [], white);
  }
  root.add(tubes(white, 0.035, lambert('#F1F4F7')), tubes(thin, 0.018, lambert('#E2E7EC')));

  // ---- Tables, sofas, the bare steps in the north-east. ----
  const m4 = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const pairs = (kind, per) => { const out = []; for (const list of Map.groupBy(seats.filter((s) => s.kind === kind), (s) => `${s.zone}${s.section}-${s.row}`).values()) for (let i = 0; i + per <= list.length; i += per) out.push(list.slice(i, i + per)); return out; };
  const furnish = (list, parts) => parts.forEach(([g, color]) => {
    const mesh = new THREE.InstancedMesh(g, lambert(color), list.length);
    list.forEach((group, i) => {
      const u = (group[0].u + group.at(-1).u) / 2;
      const s = group[0];
      const p = s.tier.line.spot(u, s.off, s.y);
      mesh.setMatrixAt(i, m4.makeRotationY(s.tier.line.turnOf(u)).scale(scale.set(1, 1, 1)).setPosition(p.x, p.y, p.z));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  });
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  // Cushions have round edges.
  const soft = (w, h, d, x, y, z) => {
    const r = Math.min(w, h, d) * 0.3;
    const s = new THREE.Shape();
    const [a, b] = [w / 2 - r, h / 2 - r];
    s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b);
    return new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, steps: 1 }).translate(x, y, z - d / 2 + r);
  };
  furnish(pairs('TABLE', 2), [[box(1.36, 0.05, 0.42, 0, 0.72, 0.62), '#F3F4F6'], [box(0.05, 0.72, 0.36, -0.62, 0.36, 0.62), '#E4E7EB'], [box(0.05, 0.72, 0.36, 0.62, 0.36, 0.62), '#E4E7EB']]);
  furnish(pairs('LOUNGE', 2), [[box(1.4, 0.05, 0.44, 0, 0.72, 0.62), '#C7B08C'], [box(1.4, 0.44, 0.04, 0, 0.47, 0.82), '#2B3E6E'], [box(0.05, 0.7, 0.34, -0.66, 0.35, 0.62), '#39424F'], [box(0.05, 0.7, 0.34, 0.66, 0.35, 0.62), '#39424F']]);
  furnish(pairs('SOFA', 2), [[box(1.8, 0.22, 0.78, 0, 0.19, 0), '#CFCDD6'], ...[-0.45, 0.45].flatMap((x) => [[soft(0.87, 0.17, 0.72, x, 0.385, 0.05), '#F1F0F4'], [soft(0.86, 0.42, 0.2, x, 0.66, -0.3), '#F7F6F9']]), ...[-1, 1].map((s) => [soft(0.2, 0.52, 0.84, s * 1.01, 0.34, 0), '#E4E2EA']), [box(1.8, 0.62, 0.1, 0, 0.5, -0.43), '#DAD8E1'], ...[-0.85, 0.85].flatMap((x) => [-0.3, 0.3].map((z) => [box(0.06, 0.08, 0.06, x, 0.04, z), '#3A3430'])), [box(0.56, 0.05, 0.4, 0, 0.42, 0.72), '#8A5A40'], [box(0.44, 0.4, 0.3, 0, 0.2, 0.72), '#5F3B2A']]);
  const planks = [];
  const east = SECTIONS.LOWER[0][2];
  for (let r = 1; r < LOW.rows; r += 3) { const y = floorOf(LOW, r); planks.push(...FOOT.band([[r * LOW.tread, y], [r * LOW.tread, y + 0.42, 0.8], [(r + 0.9) * LOW.tread, y + 0.42, 1]], beside(FOOT, -9, DRIVE.half + 0.5), beside(FOOT, east, -AISLE))); }
  add(sheets(planks), lambert('#8A6F58', { vertexColors: true, ...both }), true);

  // ---- Glass rooms behind the lower stand in the west, a yellow strip under them, and the way
  // of the players between the benches. ----
  const glazed = buildRooms(root, SOFFIT);
  add(sheets(FOOT.band([[deck - 0.1, 6.6], [deck - 0.1, 7.5], [deck + 0.1, 7.5]], 28, 36)), lambert('#E8A51C', both));
  add(sheets(FOOT.band([[-1.16, 0.02], [-1.16, 2.2]], 31.8, 32.2)), deep);
  const hood = [];
  for (let k = 0; k < 8; k++) { const [a, b] = [-4.6 + k * 0.45, -4.15 + k * 0.45]; const ring = (off) => [[-1.9, 0], [-1.9, 1.9], [-1.3, 2.5], [1.3, 2.5], [1.9, 1.9], [1.9, 0]].map(([m, y]) => FOOT.spot(32 + m / 11.36, off, y)); const [p, q] = [ring(a), ring(b)]; for (let i = 1; i < 6; i++) hood.push([p[i - 1], q[i - 1], q[i], p[i], k % 2 ? 1.1 : 0.85]); }
  add(sheets(hood), lambert(kit, { vertexColors: true, ...both }), true);

  const stair = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.32), lambert('#D0C8B2'), stairs.length);
  stairs.forEach(([line, u, off, y, h, w], i) => { const p = line.spot(u, off); stair.setMatrixAt(i, m4.makeRotationY(line.turnOf(u)).scale(scale.set(w, h, 1)).setPosition(p.x, y, p.z)); });
  stair.receiveShadow = true;
  root.add(stair, tubes(bars, 0.024, lambert('#AEB6BD')));

  // ---- Seats. Standing places have a small folded one. ----
  const sitting = seats.filter((s) => !s.bare && s.kind !== 'SOFA');
  const standing = seats.filter((s) => s.bare);
  const made = instancedSeats(sitting, root, { seatColor, tint: TINT });
  const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.09).translate(0, 0.52, -0.24), lambert('#FFFFFF'), standing.length);
  const tone = new THREE.Color();
  const padColor = (chosen, dark) => { standing.forEach((s, i) => { if (chosen?.has(s)) tone.set(TINT.S); else seatColor(s, i, tone); if (chosen && !chosen.has(s)) tone.multiplyScalar(0.72 * (1 - 0.7 * dark)); pads.setColorAt(i, tone); }); pads.instanceColor.needsUpdate = true; };
  standing.forEach((s, i) => pads.setMatrixAt(i, m4.makeRotationY(s.ry).setPosition(s.x, s.y, s.z)));
  padColor(null, 0);
  root.add(pads);
  let marked = -1;
  let before = null;
  const mark = (seat) => {
    const i = seat?.bare ? standing.indexOf(seat) : -1;
    made.mark(seat?.bare || seat?.kind === 'SOFA' ? null : seat);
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

  // ---- On the pitch and along the stands. ----
  const map = adverts();
  const led = lambert('#FFFFFF', { map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0 });
  root.add(buildBoards([
    { x: 40.6, z: 0, ry: -Math.PI / 2, long: 98, repeat: 4 },
    ...[-1, 1].map((s) => ({ x: 0, z: s * 59.2, ry: s > 0 ? Math.PI : 0, long: 64, repeat: 2.6 })),
  ], led, '#1B1D21'));
  // The electronic strip round the front of the middle stand, on all sides but the west.
  const strip = sheets(RING.band([[inner - 0.06, MID.y - 1.05], [inner - 0.06, MID.y - 0.1]], -5, 5));
  const ends = [[13, 19], [45, 51]].map(([a, b]) => sheets(RING.band([[inner - 0.06, MID.y - 1.05], [inner - 0.06, MID.y - 0.1]], a, b)));
  for (const [g, n] of [[strip, 4], [ends[0], 2.6], [ends[1], 2.6]]) { [[0, 0], [n, 0], [n, 1], [0, 1]].forEach(([x, y], i) => g.attributes.uv.setXY(i, x, y)); root.add(new THREE.Mesh(g, led)); }
  const corners = buildCorners();
  root.add(buildGoals(), corners.group);
  const benches = dugouts(root, { x: -X0 + 2.6, table: 4.6, rows: [
    { z: 13.5, long: 12, seat: '#1B3F9C', bib: '#FFD400', sign: 'ULSAN' },
    { z: -13.5, long: 12, seat: '#3A3F48', bib: '#C9E265', sign: 'AWAY' },
  ] });
  const board = buildScreens();
  root.add(board.group);

  // Roof. The first child is what the page asks when it looks for things in the way.
  const roof = new THREE.Group();
  const roofing = buildRoof();
  roof.add(...roofing.covers, ...roofing.frame);
  const { bulbs, glow } = lampHeads(roofing.lamps);
  roof.add(bulbs, glow);
  root.add(roof);

  const fans = crowd(seats, people, {
    pool: POOL,
    light: true,
    queues: [[(s) => s.home, 0.95, 0.22], [(s) => s.away, 0.85, 0.07], [(s) => !s.home && !s.away, 0.97, 0.71]],
    side: (s) => (s.away ? -1 : s.home ? 1 : 0),
    first: (s) => (s.home || s.away ? Math.abs(s.x) / 60 : s.level * 0.5 + Math.abs(s.zone === 'N' || s.zone === 'S' ? s.x : s.z) / 90 + (s.zone === 'N' ? 0.35 : 0)) * 0.9,
    loyal: [0.88, 0.4, 0.95],
  });
  fans.meshes.forEach((m) => root.add(m));
  const shell = new THREE.Group();
  root.add(shell);
  const outside = buildOutside(shell, { rough, kit });
  const skin = new Set(roofing.skin);
  for (const part of [shell, outside.group]) part.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => skin.add(m)); });
  return { root, covers: roofing.covers, stands, seats, roof, glow, bulbs, lamps: roofing.lamps, led, glazed, board, fans, flags: [], outside: outside.group, detail: (eye) => { made.detail(eye); benches(eye); }, spotlight, mark, names, skin: [...skin], lit: [...outside.lit, strips], corners, night: roofing.night };
}
