// 서울월드컵경기장, built from numbers in metres and matched to the club's seating map, its
// seat views and photos. See ../shape.js for the axes and ring.js for the octagon.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { adverts, buildBoards, buildCorners, buildGoals, markings, ticket } from '../field.js';
import { lampHeads, poolOf } from '../lights.js';
import { concreteMap, coverCloth, crowd, dugouts, fineMap, instancedSeats, print, sectionLabels } from '../parts.js';
import { seoulEntrance } from '../entrance.js';
import { angleAt, at, EIGHTH, half, merge, sheet, spot, sweep, turnOf, X0 } from './ring.js';
import { buildOutside } from './outside.js';
import { buildRoof } from './roof.js';
import { BACK, BOX, DOOR, DRIVE, FRONT, LOFT, LOW, seatList, SIDE, slant, TABLE, TINT, topOf, UPPER, VIP } from './seats.js';

const { lerp } = THREE.MathUtils;
const FACE = '"IBM Plex Sans KR", sans-serif';
export const POOL = poolOf(74, 98);
const RED = '#C8102E';

const steps = (tier, from = 0, to = tier.rows) => () => {
  const pts = [[tier.off + from * tier.tread, tier.y + from * tier.rise, 0.95]];
  for (let r = from; r < to; r++) {
    pts.push([tier.off + (r + 1) * tier.tread, tier.y + r * tier.rise, 0.5]);
    pts.push([tier.off + (r + 1) * tier.tread, tier.y + (r + 1) * tier.rise, 0.95]);
  }
  return pts;
};

const [FW, FH] = [100, 146];
function groundTexture() {
  const S = 14;
  return canvas(FW * S, FH * S, (c) => {
    c.scale(S, S);
    c.translate(FW / 2, FH / 2);
    c.fillStyle = '#41594C';
    c.fillRect(-FW / 2, -FH / 2, FW, FH);
    // 117 by 78 metres of grass, mown in stripes across.
    c.save();
    c.beginPath();
    c.rect(-39, -58.5, 78, 117);
    c.clip();
    for (let i = 0; i < 24; i++) { c.fillStyle = i % 2 ? '#377A2B' : '#4C913A'; c.fillRect(-39, -63 + i * 5.25, 78, 5.3); }
    c.fillStyle = 'rgba(20,60,10,.05)';
    for (let i = 0; i < 9000; i++) c.fillRect(Math.random() * 78 - 39, Math.random() * 117 - 58.5, 0.35, 0.9);
    for (const [x, z, r] of [[0, -50, 5], [0, 50, 5], [0, -41.5, 2], [0, 41.5, 2], [0, 0, 3]]) {
      const g = c.createRadialGradient(x, z, 0, x, z, r);
      g.addColorStop(0, 'rgba(150,140,70,.22)');
      g.addColorStop(1, 'rgba(150,140,70,0)');
      c.fillStyle = g;
      c.fillRect(x - r, z - r, 2 * r, 2 * r);
    }
    c.restore();
    markings(c);
  });
}

function seatColor(s, i, color) {
  const n = Math.sin(i * 12.9898) * 43758.5453;
  const r = n - Math.floor(n);
  // The same warm grey all round, the tables included.
  color.set(r > 0.8 ? '#CFCBC3' : r > 0.3 ? '#E2DED6' : '#D9D5CD');
  return color.multiplyScalar(1 - 0.3 * (s.level ? s.row / 37 : s.row / 46));
}

// Cloth over the closed upper stand behind the away end, red and black between the aisles.
function covers(group, aisles, gates, kit) {
  const word = (text, size) => (c, h) => { c.font = `700 ${size}px ${FACE}`; c.fillText(text, 350, h / 2 + size * 0.05); };
  const make = (base, h) => [coverCloth(700, h, base, '#FFFFFF', () => {}), coverCloth(700, h, base, '#FFFFFF', h > 900 ? (c) => { ticket(c, 350, h * 0.38, 235, '#FFFFFF', base); c.fillStyle = '#FFFFFF'; word('또직관', 205)(c, h * 1.42); } : word('또직관', 205))];
  const cloth = { tall: [make(kit, 1060), make('#17181C', 1060)], low: [make(kit, 420), make('#17181C', 420)] };
  const lay = (m0, m1, tier, from, to, material) => {
    const g = new THREE.PlaneGeometry(1, 1, 8, 40);
    const [v, uv, p] = [g.attributes.position, g.attributes.uv, new THREE.Vector3()];
    for (let i = 0; i < v.count; i++) {
      const [x, y] = [uv.getX(i), uv.getY(i)];
      const row = lerp(from, to, y);
      const off = tier.off + (row + 0.5) * tier.tread;
      const sag = 0.05 * (1 - Math.cos(row * 2 * Math.PI)) * 0.5 + 0.03 * Math.sin(x * 9 + row) * Math.sin(x * Math.PI);
      spot(SIDE.S, lerp(m0(off) + 0.55, m1(off) - 0.55, x), off, tier.y + row * tier.rise + 1.02 - sag, p);
      v.setXYZ(i, p.x, p.y, p.z);
    }
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (const [tier, kind] of [[UPPER, 'tall'], [LOFT, 'low']]) {
    const cuts = aisles.filter((a) => a.side === SIDE.S && a.tier === tier).map((a) => a.m()).sort((a, b) => a - b);
    const lines = [(off) => -half(SIDE.S, off), ...cuts.map((m) => () => m), (off) => half(SIDE.S, off)];
    for (let i = 0; i < lines.length - 1; i++) {
      const mid = (lines[i](tier.off) + lines[i + 1](tier.off)) / 2;
      // Above the ways in the cloth starts higher; under the screen it ends lower.
      const door = tier === UPPER && gates.some((g) => g.side === SIDE.S && g.tier === UPPER && Math.abs(g.m() - mid) < 3);
      lay(lines[i], lines[i + 1], tier, door ? 4.4 : 0.1, tier === LOFT ? 5.6 : Math.abs(mid) < 14 ? 12.4 : 21.4, cloth[kind][i % 2][door || kind === 'low' ? 1 : 0]);
    }
  }
}

function scoreboards(lintel, teal) {
  const group = new THREE.Group();
  // The screens put up in 2018 measure 24.48 by 10.56 metres.
  const [W, H] = [24.48, 10.56];
  const c = document.createElement('canvas');
  [c.width, c.height] = [1024, 442];
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const face = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const boards = [SIDE.S, SIDE.N].map((side) => {
    const one = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, H + 0.5, 1.4), new THREE.MeshLambertMaterial({ color: '#1C1F24' }));
    box.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), face);
    screen.position.z = 0.72;
    one.add(box, screen);
    // A pale base where the last rows leave a gap, and a green band over the screen.
    for (const [w, h, y, paint] of [[W + 2.2, 7.6, -9.4, lintel], [W + 2.2, 2.6, 7, teal]]) {
      const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.5), paint);
      part.position.y = y;
      part.castShadow = part.receiveShadow = true;
      one.add(part);
    }
    one.position.copy(spot(side, 0, 53, 37.9));
    one.rotation.set(0.05, turnOf(side), 0, 'YXZ');
    group.add(one);
    return one;
  });
  const show = () => {
    const x = c.getContext('2d');
    x.fillStyle = '#0A0E16';
    x.fillRect(0, 0, 1024, 442);
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    x.fillStyle = '#FFFFFF';
    x.font = `700 116px ${FACE}`;
    x.fillText('서울월드컵경기장', 512, 226, 940);
    map.needsUpdate = true;
  };
  return { group, show, boards };
}

// Floor-to-ceiling glass, eight rooms or 40.4 metres to a picture: above, rooms with a door
// and two panes in dark frames, as in the photo the city shows of one; below, a long front.
function glassFront() {
  const [ROOM, TALL] = [512, 256];
  const make = (night) => {
    const map = print(ROOM * 8, TALL * 2, (c) => {
      c.fillStyle = night ? '#000000' : '#3E3B37';
      c.fillRect(0, 0, ROOM * 8, TALL * 2);
      const pane = (x, y, w, lit, seed) => {
        c.save();
        c.beginPath();
        c.rect(x, y + 12, w, TALL - 24);
        c.clip();
        const g = c.createLinearGradient(0, y, 0, y + TALL);
        if (night) {
          for (const [k, tone] of [[0, '#FFE3B0'], [0.18, '#D9AE72'], [0.7, '#8A6337'], [1, '#4A3419']]) g.addColorStop(k, tone);
          c.globalAlpha = lit;
        } else for (const [k, tone] of [[0, '#5E6E7A'], [0.16, '#74868F'], [0.62, '#93A8B3'], [1, '#B4C5CD']]) g.addColorStop(k, tone);
        c.fillStyle = g;
        c.fillRect(x, y, w, TALL);
        if (!night) {
          // The ceiling inside, then sky and stands mirrored in the glass.
          c.fillStyle = 'rgba(238,236,228,.34)';
          c.fillRect(x, y + 12, w, 26);
          c.fillStyle = 'rgba(38,48,56,.34)';
          c.fillRect(x, y + 118 + (seed % 3) * 9, w, 34);
          c.fillStyle = 'rgba(232,242,248,.30)';
          for (const [k, wide] of [[0.12, 46], [0.62, 22]]) {
            const at0 = x + ((k + seed * 0.37) % 1) * w;
            c.beginPath();
            c.moveTo(at0, y);
            c.lineTo(at0 + wide, y);
            c.lineTo(at0 + wide - 90, y + TALL);
            c.lineTo(at0 - 90, y + TALL);
            c.fill();
          }
        }
        c.restore();
      };
      for (let r = 0; r < 8; r++) {
        const x = r * ROOM;
        const lit = [0.95, 0.35, 0.85, 0.12, 0.9, 0.7, 0.2, 0.8][r];
        pane(x + 12, 0, 92, lit, r * 3);
        pane(x + 114, 0, 190, lit, r * 3 + 1);
        pane(x + 312, 0, 190, lit, r * 3 + 2);
        if (!night) { c.fillStyle = '#C9CCCE'; c.fillRect(x + 92, 120, 5, 34); }
        for (let k = 0; k < 3; k++) pane(x + k * 170.7 + 4, TALL, 163, 0.75, r * 3 + k);
      }
    });
    map.wrapS = THREE.RepeatWrapping;
    return map;
  };
  return { day: make(false), night: make(true) };
}

export function buildStadium({ people, rough, kit }) {
  const root = new THREE.Group();
  const both = THREE.DoubleSide;
  const treads = new THREE.MeshLambertMaterial({ color: '#B2B1AC', map: concreteMap(), vertexColors: true, side: both });
  const concrete = new THREE.MeshLambertMaterial({ color: '#A9A8A2', side: both });
  const pale = new THREE.MeshLambertMaterial({ color: '#D3D0C6', side: both });
  const shade = new THREE.MeshLambertMaterial({ color: '#4B5057', emissive: '#15181D', side: both });
  const deep = new THREE.MeshBasicMaterial({ color: '#12151B', side: both });
  const teal = new THREE.MeshLambertMaterial({ color: '#2C978A', side: both });
  const add = (g, material, { cast = false } = {}) => {
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const M = { metres: true };

  // The floor stops at the front wall; its picture is 100 by 146 metres.
  const outline = [];
  for (let i = 0; i < 8; i++) { const p = at((i + 0.5) * EIGHTH, LOW * FRONT.tread + 0.1); outline.push(new THREE.Vector2(p.x, -p.z)); }
  const floor = new THREE.ShapeGeometry(new THREE.Shape(outline.reverse()));
  const [fv, fuv] = [floor.attributes.position, floor.attributes.uv];
  for (let i = 0; i < fv.count; i++) fuv.setXY(i, fv.getX(i) / FW + 0.5, fv.getY(i) / FH + 0.5);
  const fine = fineMap();
  const turf = new THREE.MeshLambertMaterial({ map: groundTexture() });
  turf.onBeforeCompile = (shader) => {
    shader.uniforms.fine = { value: fine };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D fine;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.55 + 0.9 * texture2D(fine, vMapUv * vec2(33.0, 48.0)).r;');
  };
  add(floor.rotateX(-Math.PI / 2), turf).position.y = 0.01;

  const stands = [];
  const bars = [];
  const rail = (side, m0, m1, off, y) => {
    const n = Math.max(1, Math.round((m1 - m0) / 2.2));
    for (let i = 0; i <= n; i++) bars.push([spot(side, lerp(m0, m1, i / n), off, y), spot(side, lerp(m0, m1, i / n), off, y + 0.9)]);
    for (const h of [0.3, 0.6, 0.9]) bars.push([spot(side, m0, off, y + h), spot(side, m1, off, y + h)]);
  };
  const { seats, gates, labels, aisles, desks } = seatList();
  // The rows of a tier all the way round, open where people come up between them.
  const rows = (tier) => {
    const parts = [];
    for (let side = 0; side < 8; side++) {
      const ends = [(off) => -half(side, off), (off) => half(side, off)];
      const inner = tier === BACK && side === SIDE.W ? [[ends[0], () => -VIP, BACK], [() => -VIP, () => VIP, TABLE], [() => VIP, ends[1], BACK]] : [[...ends, tier]];
      for (const [from, to, kind] of inner) {
        const holes = gates.filter((g) => g.side === side && g.tier === kind && g.m() > from(kind.off) && g.m() < to(kind.off)).sort((a, b) => a.m() - b.m());
        const run = (a, b, r0, r1) => parts.push(sweep(steps(kind, r0, r1), (off) => angleAt(side, a(off), off), (off) => angleAt(side, b(off), off), 6, M));
        const deep = holes[0]?.deep ?? 0;
        run(from, to, deep, kind.rows);
        const cuts = [from, ...holes.flatMap((g) => [() => g.m() - g.wide / 2, () => g.m() + g.wide / 2]), to];
        if (deep) for (let i = 0; i < cuts.length; i += 2) run(cuts[i], cuts[i + 1], 0, deep);
      }
    }
    return merge(parts);
  };
  // Rows `from` to `to` of the front block between two lines, with the wall under them.
  const [walkOff, walkY] = topOf(FRONT);
  const block = (side, from, m0, m1, front) => {
    const off = FRONT.off + from * FRONT.tread;
    const y = FRONT.y + from * FRONT.rise;
    const ends = [m0, m1].map((m) => (o) => angleAt(side, m(o), o));
    add(sweep(() => [[off - 0.05, 0], [off - 0.05, y + 0.25], [off + 0.15, y + 0.25], [off + 0.15, y]], ...ends, 8, M), front);
    stands.push(add(sweep(steps(FRONT, from), ...ends, 8, M), treads));
    rail(side, m0(off), m1(off), off + 0.05, y + 0.25);
  };
  // The open end of the rows, with a low wall on top.
  const cheek = (side, m, from, to, front) => {
    const wall = [];
    for (let r = from; r < to; r++) {
      const [a, b] = [r, r + 1].map((k) => spot(side, m(k * FRONT.tread), k * FRONT.tread));
      const y = FRONT.y + (r + 1) * FRONT.rise + 0.7;
      wall.push(a, b, b.clone().setY(y), a, b.clone().setY(y), a.clone().setY(y));
    }
    const g = new THREE.BufferGeometry().setFromPoints(wall);
    g.computeVertexNormals();
    add(g, front);
  };
  const flat = (points, material, cast) => { const g = new THREE.BufferGeometry().setFromPoints(points.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])); g.computeVertexNormals(); return add(g, material, { cast }); };
  const RED_CLOTH = new THREE.MeshLambertMaterial({ color: RED, side: both });
  const canopy = (side, wide, a, b, y0, y1, up) => {
    const line = [[-wide, 0], [-wide * 0.55, 0.75 * up], [0, up], [wide * 0.55, 0.75 * up], [wide, 0]];
    flat(line.slice(1).map(([m1, h1], i) => { const [m0, h0] = line[i]; return [spot(side, m0, a, y0 + h0), spot(side, m1, a, y0 + h1), spot(side, m1, b, y1 + h1), spot(side, m0, b, y1 + h0)]; }), RED_CLOTH, true);
  };
  for (let side = 0; side < 8; side++) {
    if (side % 4 === 0) {
      const end = (sign) => (off) => sign * Math.min(slant(off), half(side, off));
      if (side === SIDE.E) block(side, 0, end(-1), end(1), teal);
      else {
        // Players come out in the middle, under the fifth row.
        const { wide, rows } = DOOR;
        block(side, 0, end(-1), () => -wide, teal);
        block(side, 0, () => wide, end(1), teal);
        block(side, rows, () => -wide, () => wide, teal);
        for (const s of [-1, 1]) cheek(side, () => s * wide, 0, rows, concrete);
        const off = rows * FRONT.tread - 0.08;
        flat([[spot(side, -2.6, off, 0), spot(side, 2.6, off, 0), spot(side, 2.6, off, 1.95), spot(side, -2.6, off, 1.95)]], deep);
        const gate = seoulEntrance(off - 0.02);
        gate.position.copy(spot(side, 0, 0));
        gate.rotation.y = turnOf(side);
        root.add(gate);
      }
      for (const s of [-1, 1]) cheek(side, end(s), 0, FRONT.rows, concrete);
      continue;
    }
    const low = LOW * FRONT.tread;
    if (side % 2 === 0) { block(side, LOW, (off) => -half(side, off), (off) => half(side, off), pale); continue; }
    const gap = DRIVE;
    block(side, LOW, (off) => -half(side, off), () => -gap, concrete);
    block(side, LOW, () => gap, (off) => half(side, off), concrete);
    for (const s of [-1, 1]) cheek(side, () => s * gap, LOW, FRONT.rows, concrete);
    // The way in runs under the walkway and the rows behind it.
    const mouth = [-gap, gap].map((m) => (off) => angleAt(side, m, off));
    const head = walkY - 0.9;
    add(sweep(() => [[walkOff, head], [walkOff, walkY + 0.2], [walkOff + 0.2, walkY + 0.2], [walkOff + 0.2, walkY]], ...mouth, 2, M), concrete);
    add(sweep(() => [[walkOff, head], [walkOff + 9, head]], ...mouth, 2), shade);
    add(sweep(() => [[walkOff + 7, 0], [walkOff + 7, head]], ...mouth, 2), deep);
    flat([-gap, gap].map((m) => [spot(side, m, walkOff, 0), spot(side, m, walkOff + 7, 0), spot(side, m, walkOff + 7, head), spot(side, m, walkOff, head)]), shade);
    add(sweep(() => [[low - 0.1, 0.02], [walkOff + 7, 0.02]], ...mouth, 2, M), concrete);
    rail(side, -gap, gap, walkOff + 0.1, walkY + 0.2);
    // Red cloth over the two ways in on the west side.
    if (side === 3 || side === 5) canopy(side, gap, low + 0.6, walkOff, 3, 3.3, 0.5);
  }
  // Walkway and the rows behind it, all the way round. K and L in the middle of the west
  // have deeper steps.
  add(sheet(() => [[walkOff, walkY], [BACK.off, walkY], [BACK.off, BACK.y]], 0, 2 * Math.PI, M), concrete);
  stands.push(add(rows(BACK), treads));
  const [lowOff, lowY] = topOf(BACK);
  // Between the tiers: a wall, a narrow terrace, glass from floor to ceiling, and the
  // rounded front of the upper stand above.
  const lip0 = LOFT.off - 0.65;
  const panes = glassFront();
  const glazed = new THREE.MeshStandardMaterial({ map: panes.day, roughness: 0.22, metalness: 0.1, emissive: '#FFFFFF', emissiveMap: panes.night, emissiveIntensity: 0 });
  add(sheet(() => [[lowOff - 0.1, lowY - 0.2], [lowOff + 0.15, lowY - 0.2], [lowOff + 0.15, BOX.y + 0.6], [lowOff + 0.31, BOX.y + 0.6], [lowOff + 0.31, BOX.y]], 0, 2 * Math.PI, M), pale);
  add(sheet(() => [[lowOff + 0.31, BOX.y], [BOX.glass, BOX.y]], 0, 2 * Math.PI, M), concrete);
  add(sheet(() => [[BOX.glass + 0.2, BOX.top], [lip0, BOX.top]]), shade);
  const [posts, fins] = [[], []];
  const rooms = { [SIDE.W]: BOX.rooms.W, [SIDE.E]: BOX.rooms.E, [SIDE.S]: BOX.rooms.S };
  for (let side = 0; side < 8; side++) {
    const long = half(side, BOX.glass);
    const g = new THREE.PlaneGeometry(2 * long, BOX.top - BOX.y);
    const uv = g.attributes.uv;
    // Rooms with a door each in the west, east and south; one long front elsewhere.
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ((uv.getX(i) - 0.5) * 2 * long) / (BOX.wide * 8), (uv.getY(i) + (rooms[side] ? 1 : 0)) / 2);
    const front = add(g, glazed);
    front.position.copy(spot(side, 0, BOX.glass, (BOX.y + BOX.top) / 2));
    front.rotation.y = turnOf(side);
    for (let k = -Math.floor(long / BOX.wide); k <= long / BOX.wide; k++) {
      if (k % 2 === 0) posts.push([side, k * BOX.wide]);
      if (rooms[side] && Math.abs(k) <= rooms[side] / 2) fins.push([side, k * BOX.wide]);
    }
  }
  const place = new THREE.Matrix4();
  for (const [list, shape, off, y, material] of [
    [posts, [0.34, BOX.top - BOX.y, 0.3], BOX.glass - 0.12, (BOX.y + BOX.top) / 2, pale],
    [fins, [0.07, 1.05, 1], BOX.glass - 0.55, BOX.y + 0.525, concrete],
  ]) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(...shape), material, list.length);
    list.forEach(([side, m], i) => { const p = spot(side, m, off); mesh.setMatrixAt(i, place.makeRotationY(turnOf(side)).setPosition(p.x, y, p.z)); });
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  // The kerb in front of row 41 comes up to the knee; a dark railing stands on it.
  const kerb = LOFT.y + 0.55;
  const lip = LOFT.off - 0.9;
  add(sheet(() => [[lip0, BOX.top], [lip, BOX.top + 0.4], [lip - 0.05, kerb - 0.5], [lip + 0.03, kerb], [lip + 0.4, kerb], [lip + 0.4, LOFT.y], [LOFT.off, LOFT.y]], 0, 2 * Math.PI, M), pale);
  // Row 47 ends in a passage in front of the ways in, a high step below row 48.
  const loftOff = LOFT.off + LOFT.rows * LOFT.tread;
  const loftY = LOFT.y + (LOFT.rows - 1) * LOFT.rise;
  stands.push(add(sheet(() => steps(LOFT)().slice(0, -1), 0, 2 * Math.PI, M), treads));
  add(sheet(() => [[loftOff, loftY], [UPPER.off, loftY], [UPPER.off, UPPER.y]], 0, 2 * Math.PI, M), concrete);
  stands.push(add(rows(UPPER), treads));
  const [topOff, topY] = topOf(UPPER);
  const back = topOff + 1.3;
  add(sheet(() => [[topOff, topY], [back, topY], [back, topY + 0.4]], 0, 2 * Math.PI, M), concrete);
  const [slim, fat, wires] = [[], [], []];
  for (let side = 0; side < 8; side++) {
    const wide = half(side, lip + 0.2);
    fat.push([spot(side, -wide, lip + 0.2, kerb + 0.87), spot(side, wide, lip + 0.2, kerb + 0.87)]);
    for (const h of [0.28, 0.57]) wires.push([spot(side, -wide, lip + 0.2, kerb + h), spot(side, wide, lip + 0.2, kerb + h)]);
    for (let i = 0, n = Math.round((2 * wide) / 3); i <= n; i++) { const m = lerp(-wide, wide, i / n); fat.push([spot(side, m, lip + 0.2, kerb), spot(side, m, lip + 0.2, kerb + 0.87)]); }
    // In front of the boxes a single low pipe on the wall, clear of the view from the seats.
    const over = half(side, lowOff + 0.23);
    bars.push([spot(side, -over, lowOff + 0.23, BOX.y + 0.78), spot(side, over, lowOff + 0.23, BOX.y + 0.78)]);
    for (let m = -over; m <= over; m += 2.4) bars.push([spot(side, m, lowOff + 0.23, BOX.y + 0.6), spot(side, m, lowOff + 0.23, BOX.y + 0.78)]);
    const last = back - 0.2;
    rail(side, -half(side, last), half(side, last), last, topY + 0.4);
    for (let i = 0, n = Math.round(half(side, last) / 2.4); i <= n; i++) { const m = lerp(-1, 1, i / n) * half(side, last); slim.push([spot(side, m, last, topY), spot(side, m, last, topY + 3)]); }
    // The name of the ground on the front of the upper stand at the corners.
    if (side % 2) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 0.99), new THREE.MeshLambertMaterial({ transparent: true, map: print(1600, 88, (c) => { c.clearRect(0, 0, 1600, 88); c.fillStyle = '#3A3D42'; c.font = `700 66px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SEOUL WORLD CUP STADIUM', 800, 47); }) }));
      sign.position.copy(spot(side, 0, lip - 0.09, 17.3));
      sign.rotation.y = turnOf(side);
      root.add(sign);
    }
  }
  const iron = new THREE.MeshLambertMaterial({ color: '#3C4148' });
  root.add(tubes(fat, 0.018, iron), tubes(wires, 0.008, iron));

  // Steps and rails in the aisles.
  const treadsAt = [];
  for (const { side, tier, m, from } of aisles) {
    for (let r = from; r < tier.rows; r++) {
      const off = tier.off + (r + 0.8) * tier.tread;
      treadsAt.push([side, m(off), off, tier.y + (r + 0.25) * tier.rise, tier.rise / 2]);
      if (r % 4 !== 1 || r > tier.rows - 3) continue;
      const [p, q] = [r, r + 2].map((k) => { const o = tier.off + (k + 0.4) * tier.tread; return spot(side, m(o), o, tier.y + k * tier.rise); });
      const [a, b] = [p, q].map((v) => v.clone().setY(v.y + 0.92));
      bars.push([p, a], [a, b], [b, q]);
    }
  }
  const m4 = new THREE.Matrix4();
  const stair = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.34), new THREE.MeshLambertMaterial({ color: '#D3CDB9' }), treadsAt.length);
  treadsAt.forEach(([side, m, off, y, h], i) => { const p = spot(side, m, off); stair.setMatrixAt(i, m4.makeRotationY(turnOf(side)).scale(new THREE.Vector3(1, h, 1)).setPosition(p.x, y, p.z)); });
  stair.receiveShadow = true;
  root.add(stair);
  root.add(tubes(bars, 0.026, new THREE.MeshLambertMaterial({ color: '#A7ACB1' })), tubes(slim, 0.05, concrete));
  // Desks behind tall red boards that reach down to the step in front.
  const slogan = print(512, 220, (c) => {
    c.fillStyle = '#C8203A';
    c.fillRect(0, 0, 512, 220);
    c.fillStyle = '#FFFFFF';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 92px ${FACE}`;
    c.fillText('FC서울', 256, 92);
    c.font = `600 27px ${FACE}`;
    c.fillText('FOOTBALL CLUB SEOUL', 256, 160);
  });
  // Grey sheet metal with rows of small holes.
  const holes = print(512, 128, (c) => {
    c.fillStyle = '#A3A8AD';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#4A4E53';
    for (let i = 0; i < 26; i++) for (let j = 0; j < 5; j++) { c.beginPath(); c.arc(16 + i * 19.2, 22 + j * 20, 3.6, 0, 7); c.fill(); }
  });
  // Pale tops everywhere. The long tables have a red stripe and a red front, the ones for
  // two a plain grey one.
  const [ours, plain] = [desks.filter((d) => !d[5]), desks.filter((d) => d[5])];
  const deskOf = [
    [desks, new THREE.BoxGeometry(1, 0.05, 0.42), new THREE.MeshLambertMaterial({ color: '#C6CACF' })],
    [ours, new THREE.BoxGeometry(1.002, 0.054, 0.09).translate(0, 0, 0.13), new THREE.MeshLambertMaterial({ color: '#C41F38' })],
    [ours, new THREE.BoxGeometry(1, 0.62, 0.04).translate(0, -0.33, 0.17), new THREE.MeshLambertMaterial({ map: holes })],
    [ours, new THREE.PlaneGeometry(1, 0.6).translate(0, -0.33, 0.195), new THREE.MeshLambertMaterial({ map: slogan })],
    [plain, new THREE.BoxGeometry(1, 0.8, 0.05).translate(0, -0.42, 0.17), new THREE.MeshLambertMaterial({ color: '#9FA6AF' })],
    ...[-0.485, 0.485].map((x) => [desks, new THREE.BoxGeometry(0.03, 0.66, 0.4).translate(x, -0.34, 0), new THREE.MeshLambertMaterial({ color: '#A9AEB5' })]),
  ];
  const tables = deskOf.map(([list, shape, paint]) => {
    const mesh = new THREE.InstancedMesh(shape, paint, list.length);
    list.forEach(([side, m, off, y, long], i) => { const p = spot(side, m, off); mesh.setMatrixAt(i, m4.makeRotationY(turnOf(side)).scale(new THREE.Vector3(long, 1, 1)).setPosition(p.x, y + 0.66, p.z)); });
    return mesh;
  });
  root.add(...tables);

  const { detail: fit, spotlight, mark } = instancedSeats(seats, root, { seatColor, tint: TINT });
  const names = sectionLabels(labels, TINT);
  names.children.forEach((s, i) => { s.scale.multiplyScalar(1.25); s.userData.back = labels[i].back; });
  root.add(names);
  // A way in is a well between the rows: a floor, two low walls that climb with the seats and
  // a painted wall with the door. A yellow plate has the letter of the section.
  const letters = new Map();
  const plate = (letter) => {
    if (!letters.has(letter)) letters.set(letter, new THREE.MeshLambertMaterial({ map: print(128, 64, (c) => { c.fillStyle = '#E9B72C'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#22252A'; c.font = `700 48px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letter, 64, 35); }) }));
    return letters.get(letter);
  };
  const paints = Object.fromEntries(Object.entries({ N: '#B5242E', S: '#B5242E', W: '#D5D5D0', E: '#1F5FA8', K: '#D9811E' }).map(([k, color]) => [k, new THREE.MeshLambertMaterial({ color, side: both })]));
  const wells = { floor: [], wall: [], door: [] };
  for (const g of gates) {
    const { side, tier, deep: count, wide } = g;
    const m = g.m();
    const [o0, o1] = [tier.off, tier.off + count * tier.tread];
    const high = tier.y + count * tier.rise;
    const q = (a, o, y) => spot(side, m + a, o, y);
    const w = wide / 2;
    wells.floor.push([q(-w, o0, tier.y), q(w, o0, tier.y), q(w, o1, tier.y), q(-w, o1, tier.y)]);
    for (const s of [-w, w]) for (const thick of [0, Math.sign(s) * 0.12]) wells.wall.push([q(s + thick, o0, tier.y), q(s + thick, o1, tier.y), q(s + thick, o1, high + 0.75), q(s + thick, o0, tier.y + 0.85)]);
    for (const s of [-w, w]) { const e = s + Math.sign(s) * 0.12; wells.wall.push([q(s, o0, tier.y + 0.85), q(e, o0, tier.y + 0.85), q(e, o1, high + 0.75), q(s, o1, high + 0.75)], [q(s, o0, tier.y), q(e, o0, tier.y), q(e, o0, tier.y + 0.85), q(s, o0, tier.y + 0.85)]); }
    flat([[q(-w, o1 - 0.02, tier.y), q(w, o1 - 0.02, tier.y), q(w, o1 - 0.02, high + 0.75), q(-w, o1 - 0.02, high + 0.75)]], paints[g.color ? 'K' : g.zone]);
    wells.wall.push([q(-w, o1 + 0.12, high), q(w, o1 + 0.12, high), q(w, o1 + 0.12, high + 0.75), q(-w, o1 + 0.12, high + 0.75)], [q(-w, o1 - 0.02, high + 0.75), q(w, o1 - 0.02, high + 0.75), q(w, o1 + 0.12, high + 0.75), q(-w, o1 + 0.12, high + 0.75)]);
    wells.door.push([q(-w + 0.5, o1 - 0.05, tier.y), q(w - 0.5, o1 - 0.05, tier.y), q(w - 0.5, o1 - 0.05, high - 0.15), q(-w + 0.5, o1 - 0.05, high - 0.15)]);
    for (const [o, turn] of [[o1 - 0.07, 0], [o1 + 0.14, Math.PI]]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.42), plate(g.number));
      sign.position.copy(q(0, o, high + 0.36));
      sign.rotation.y = turnOf(side) + turn;
      root.add(sign);
    }
  }
  flat(wells.floor, concrete);
  flat(wells.wall, pale);
  flat(wells.door, deep);
  // A steel rail in front of row 15 between the ways in.
  for (let side = 0; side < 8; side++) {
    const end = half(side, BACK.off) - 0.1;
    const doors = gates.filter((g) => g.side === side && g.tier.first === BACK.first).sort((a, b) => a.m() - b.m());
    const cuts = [-end, ...doors.flatMap((g) => [g.m() - g.wide / 2, g.m() + g.wide / 2]), end];
    for (let i = 0; i < cuts.length; i += 2) rail(side, cuts[i], cuts[i + 1], BACK.off + 0.05, BACK.y);
  }
  // The letter of every upper section stands on the inside of the kerb in front of row 41.
  for (const list of Map.groupBy(seats.filter((s) => s.line === 41), (s) => `${s.zone}${s.section}`).values()) {
    const [{ side, section }] = list;
    const ink = new THREE.MeshBasicMaterial({ transparent: true, map: print(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.fillStyle = '#26292D'; c.font = `700 60px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(section, 32, 35); }) });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), ink);
    sign.position.copy(spot(side, list.reduce((sum, s) => sum + s.m, 0) / list.length, lip + 0.41, kerb - 0.28));
    sign.rotation.y = turnOf(side) + Math.PI;
    root.add(sign);
  }
  // A long red cloth on the wall in front of row 15, opposite the main stand.
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(34, 0.86), new THREE.MeshLambertMaterial({ map: print(4096, 104, (c) => {
    c.fillStyle = RED;
    c.fillRect(0, 0, 4096, 104);
    c.fillStyle = '#FFFFFF';
    c.font = `700 74px ${FACE}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.letterSpacing = '46px';
    c.fillText('FOOTBALL CLUB SEOUL', 2048, 56);
  }) }));
  cloth.position.copy(spot(SIDE.E, 0, BACK.off - 0.04, walkY + 0.48));
  cloth.rotation.y = turnOf(SIDE.E);
  root.add(cloth);
  covers(root, aisles, gates, kit);

  const map = adverts();
  const led = new THREE.MeshLambertMaterial({ map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0 });
  root.add(buildBoards([
    { x: 40.4, z: 0, ry: -Math.PI / 2, long: 108, repeat: 4.5 },
    ...[-1, 1].map((s) => ({ x: 0, z: s * 61, ry: s > 0 ? Math.PI : 0, long: 72, repeat: 3 })),
  ], led, '#1B1D21'));
  // The ribbon under the boxes on both long sides.
  for (const side of [SIDE.E, SIDE.W]) {
    const off = lowOff + 0.1;
    const [a, b] = [-54, 54].map((m) => angleAt(side, m, off));
    const g = sweep(() => [[off, BOX.y - 0.35], [off, BOX.y + 0.55]], a, b, 8);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 4);
    root.add(new THREE.Mesh(g, led));
  }
  // Banners along the front wall of the supporters' end.
  const banner = new THREE.MeshLambertMaterial({ map: print(4096, 96, (c) => {
    c.fillStyle = RED;
    c.fillRect(0, 0, 4096, 96);
    c.fillStyle = '#15161A';
    for (let i = 0; i < 8; i += 2) c.fillRect(i * 512, 0, 512, 96);
    c.fillStyle = '#FFFFFF';
    c.font = `700 62px ${FACE}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) c.fillText(i % 2 ? '또직관' : 'SEOUL', i * 512 + 256, 51);
  }) });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(76, 1.5), banner);
  strip.position.copy(spot(SIDE.N, 0, LOW * FRONT.tread - 0.12, 1.7));
  root.add(strip);

  const corners = buildCorners();
  root.add(buildGoals(), corners.group);
  const benches = dugouts(root, { x: -X0 + 0.35, table: 5.5, rows: [
    { z: -13, long: 11, seat: '#B4202B', bib: '#2A2D33', sign: 'SEOUL' },
    { z: 13, long: 11, seat: '#3A3F48', bib: '#C9E265', sign: 'AWAY' },
  ] });
  const board = scoreboards(pale, teal);
  root.add(board.group);

  // Roof. The first child is what the page asks when it looks for things in the way.
  const roof = new THREE.Group();
  const made = buildRoof();
  roof.add(made.top, made.under, made.glass, ...made.frame, ...made.masts, made.glow);
  const { bulbs, glow } = lampHeads(made.lamps);
  roof.add(bulbs, glow);
  root.add(roof);

  const fans = crowd(seats, people, {
    pool: POOL,
    light: true,
    // Behind the goal and at the away end it fills up first; upstairs comes last.
    queues: [[(s) => s.home, 0.95, 0.24], [(s) => s.away, 0.92, 0.1], [(s) => s.open && !s.home && !s.away, 1, 0.66]],
    side: (s) => (s.away ? -1 : s.home ? 1 : 0),
    first: (s) => (s.away || s.home ? Math.abs(s.x) / 60 : s.level * 1.1 + Math.abs(s.zone === 'N' ? s.x : s.z) / 90) * 0.9 + (s.home || s.away ? (s.off / 30) * 0.4 : 0),
    loyal: [0.86, 0.34, 0.95],
  });
  fans.meshes.forEach((m) => root.add(m));
  const shell = new THREE.Group();
  root.add(shell);
  const outside = buildOutside(shell, { rough });
  const skin = new Set([made.cloth, made.masts[0].material]);
  shell.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => skin.add(m)); });
  return { root, covers: [made.top, made.under, made.glass], stands, seats, roof, glow, bulbs, lamps: made.lamps, led, glazed, board, fans, flags: outside.flags, outside: outside.group, detail: (eye) => { fit(eye); benches(eye); }, spotlight, mark, names, skin: [...skin], lit: [...outside.lit, made.warm], corners };
}
