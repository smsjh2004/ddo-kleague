// The silver roof that runs on over the gymnasium, the raised deck, and the
// plaza, park, roads and car parks around them. The plan was measured on a street
// map that shows the 68 m wide pitch, and on an aerial photo whose camera was solved
// from the corners of both pitches. Heights are read off photos from the west, south
// and south-east. No photo shows the north face.
import * as THREE from '../three.js';
import { DEG, canvas, tubes } from '../shape.js';
import { A, B, at, facing, roofAt, sweep } from './ring.js';
import { buildTown, CAMPUS, paintLand, paintRoads } from './town.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const DECK = 4.6;
const BAND = [8, 11];
const GYM = [-184, -112];
const map = (list) => list.map(([x, y]) => [(x - 1074) / 4.2, (y - 793) / 4.2]);
const ring = (list) => list.map(([deg, off]) => { const p = at(deg * DEG, off); return [p.x, p.z]; });

// Roof edge from its south-east end round the north and the gymnasium to the south-west tip.
const EDGE = [
  ...ring([[413, 44], [408, 46], [400, 50], [391, 53], [380, 54]]),
  ...map([[1545, 800], [1530, 650], [1470, 500], [1385, 375], [1250, 288], [1100, 258], [950, 254], [740, 225], [540, 172], [430, 135], [310, 117], [200, 140], [120, 205], [83, 300], [95, 385], [150, 470], [250, 507], [410, 538], [500, 575], [560, 655], [587, 760]]),
  ...ring([[172, 56], [158, 54], [146, 50], [136, 46], [128, 43]]),
];
// The open court between the two buildings.
const COURT = map([[590, 240], [650, 236], [672, 262], [705, 250], [738, 272], [748, 300], [735, 345], [690, 420], [655, 490], [640, 540], [600, 568], [555, 568], [526, 545], [526, 500], [545, 400], [560, 310], [572, 262]]);
const curve = (points, closed, n) => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.z]);

function distance(line, x, z) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i];
    const dx = line[i + 1][0] - ax;
    const dz = line[i + 1][1] - az;
    const k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const d = (x - ax - k * dx) ** 2 + (z - az - k * dz) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
function within(line, x, z) {
  let inside = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [ax, az] = line[i];
    const [bx, bz] = line[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
// Which angle of the ring a point outside it belongs to.
function angleOf(x, z) {
  let t = Math.atan2(z / B, x / A);
  for (let i = 0; i < 5; i++) {
    const c = Math.cos(t);
    const s = Math.sin(t);
    const f = (A * c - x) * -A * s + (B * s - z) * B * c;
    const g = A * A * s * s + B * B * c * c - (A * c - x) * A * c - (B * s - z) * B * s;
    t -= f / Math.abs(g || 1);
  }
  const d = t / DEG;
  return d < 100 ? d + 360 : d;
}
// How low the outer edge hangs. On the west it dips like a hull beside the
// gymnasium and lifts toward the south, where the frame of the stand shows.
const HANG = [[128, 19], [141, 23], [155, 23], [168, 18], [182, 13], [200, 11.5], [220, 13], [245, 13], [270, 12.5], [300, 12.5], [330, 13], [346, 13], [365, 15], [382, 20], [399, 20.5], [413, 16.5]];
const along = (table, d) => {
  if (d <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (d <= table[i][0]) return lerp(table[i - 1][1], table[i][1], smoothstep(d, table[i - 1][0], table[i][0]));
  }
  return table.at(-1)[1];
};

// Lays the map on from three sides, so it does not stretch where the roof turns down.
function wrapTiles(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position / 3.2; vFace = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying vec3 vFace;')
      .replace('#include <map_fragment>', 'vec3 side = pow(abs(vFace), vec3(5.0)); side /= side.x + side.y + side.z;\ndiffuseColor *= texture2D(map, vSpot.zy) * side.x + texture2D(map, vSpot.xz) * side.y + texture2D(map, vSpot.xy) * side.z;');
  };
}

export function buildRoof(rough) {
  const edge = curve(EDGE, false, 260);
  const rim = [];
  for (let d = 128; d <= 413; d += 1.5) { const p = at(d * DEG, roofAt(d * DEG).ri); rim.push([p.x, p.z]); }
  const court = curve(COURT, true, 70);
  const whole = [...edge, ...rim];
  // Both ends are cut off clean, so only the long outer edge rolls down.
  const outer = edge;
  const drop = (u) => (u >= 1 ? 0 : 1 - Math.sqrt(1 - (1 - Math.max(u, 0)) ** 2));

  const loop = [...court, court[0]];
  // `about` is the answer for a point less than 6 m away. Nothing changes with a distance
  // beyond 24 m, so what is far off there need not be measured again.
  const field = (x, z, about) => {
    const [dOut, dRim, dCourt] = [['dOut', outer], ['dRim', rim], ['dCourt', loop]].map(([k, line]) => (about?.[k] > 32 ? about[k] : distance(line, x, z)));
    const near = Math.min(dOut, dRim, dCourt);
    const on = about && Math.abs(about.f) > 7 ? about.f > 0 : within(whole, x, z) && !within(court, x, z);
    return { f: on ? near : -near, dOut, dRim, dCourt };
  };
  const heights = (x, z, { f, dOut, dRim, dCourt }) => {
    const deg = angleOf(x, z);
    const g = Math.hypot(x - GYM[0], (z - GYM[1]) * 1.05);
    // 0 over the gymnasium, 1 over the stadium, with a slim neck between.
    const w = smoothstep(g, 56, 128);
    const neck = Math.exp(-(((g - 86) / 17) ** 2));
    const crown = lerp(18, roofAt(deg * DEG).h + 1.7, w) - neck;
    const low = lerp(9.5, along(HANG, deg), w) + neck * 6;
    const reach = clamp((crown - low) * 1.25, 7, 24);
    const y = crown - (crown - low) * drop(dOut / reach) - 1.7 * drop(dRim / 8) - (crown - low) * 0.4 * drop(dCourt / 9);
    return [y, y - 0.6 - 1.7 * smoothstep(Math.max(f, 0), 0, 5)];
  };

  const step = rough ? 2 : 1.25;
  const [x0, z0] = [-242, -166];
  const nx = Math.ceil(362 / step);
  const nz = Math.ceil(290 / step);
  const grid = new Array((nx + 1) * (nz + 1));
  for (let q = 0; q <= nz; q += 4) {
    for (let p = 0; p <= nx; p += 4) {
      const about = field(x0 + (p + 1.5) * step, z0 + (q + 1.5) * step);
      for (let j = q; j <= Math.min(q + 3, nz); j++) for (let i = p; i <= Math.min(p + 3, nx); i++) grid[j * (nx + 1) + i] = field(x0 + i * step, z0 + j * step, about);
    }
  }

  // Normals come from the height field, so thin triangles along the edge do not show.
  const level = grid.map((q, k) => heights(x0 + (k % (nx + 1)) * step, z0 + Math.floor(k / (nx + 1)) * step, q.f > 0 ? q : { ...q, dOut: 0 })[0]);
  for (let pass = 0; pass < 3; pass++) {
    const old = level.slice();
    for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) { const k = j * (nx + 1) + i; level[k] = (old[k] * 2 + old[k - 1] + old[k + 1] + old[k - nx - 1] + old[k + nx + 1]) / 6; }
  }
  const lvl = (i, j) => level[clamp(j, 0, nz) * (nx + 1) + clamp(i, 0, nx)];
  const slope = (x, z) => {
    const fx = (x - x0) / step;
    const fz = (z - z0) / step;
    const [i, j] = [Math.floor(fx), Math.floor(fz)];
    const [a, b] = [fx - i, fz - j];
    const g = (p, q) => [lvl(p + 1, q) - lvl(p - 1, q), lvl(p, q + 1) - lvl(p, q - 1)];
    const c = [g(i, j), g(i + 1, j), g(i, j + 1), g(i + 1, j + 1)];
    const at4 = (k) => lerp(lerp(c[0][k], c[1][k], a), lerp(c[2][k], c[3][k], a), b);
    return new THREE.Vector3(-at4(0), 2 * step, -at4(1)).normalize();
  };

  // Flat sheets on top, brighter shingles where it turns down, a white seam between.
  const tones = [];
  const above = [];
  const normals = [];
  const below = [];
  const index = [];
  const rimEdges = [];
  const seen = new Map();
  const vertex = (key, x, z, q) => {
    if (!seen.has(key)) {
      seen.set(key, above.length / 3);
      const [hi, lo] = heights(x, z, q);
      above.push(x, hi, z);
      below.push(x, lo, z);
      const u = q.dOut / 17;
      const g = lerp(1.12, 0.8, smoothstep(u, 0.98, 1.06)) + 0.35 * Math.exp(-(((u - 1) / 0.035) ** 2));
      tones.push(g, g, g);
      normals.push(...slope(x, z).toArray());
    }
    return seen.get(key);
  };
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const cell = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      const q = cell.map(([a, b]) => grid[b * (nx + 1) + a]);
      if (q.every((c) => c.f <= 0)) continue;
      const loop = [];
      cell.forEach(([a, b], k) => {
        const [c, d] = cell[(k + 1) % 4];
        const [p, n] = [q[k], q[(k + 1) % 4]];
        if (p.f > 0) loop.push([vertex(`${a},${b}`, x0 + a * step, z0 + b * step, p), false]);
        if (p.f > 0 !== n.f > 0) {
          const s = p.f / (p.f - n.f);
          const x = x0 + (a + (c - a) * s) * step;
          const z = z0 + (b + (d - b) * s) * step;
          loop.push([vertex([`${a},${b}`, `${c},${d}`].sort().join('|'), x, z, field(x, z)), true]);
        }
      });
      for (let k = 1; k < loop.length - 1; k++) index.push(loop[0][0], loop[k][0], loop[k + 1][0]);
      loop.forEach(([v, cut], k) => { const [n, next] = loop[(k + 1) % loop.length]; if (cut && next) rimEdges.push([v, n]); });
    }
  }
  const surface = (position, faces) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
  };
  // Small metal shingles, as on the close-up photo.
  const tiles = canvas(256, 256, (c) => {
    c.fillStyle = '#F2F4F6';
    c.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 16; r++) {
      for (let k = 0; k < 9; k++) {
        const g = 228 + Math.random() * 16;
        c.fillStyle = `rgb(${g},${g + 2},${g + 4})`;
        c.fillRect(k * 32 - (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
      }
    }
  });
  tiles.wrapS = THREE.RepeatWrapping;
  tiles.wrapT = THREE.RepeatWrapping;
  const silver = new THREE.MeshStandardMaterial({ color: '#BCC5CC', metalness: 0.3, roughness: 0.42, side: THREE.DoubleSide, map: tiles, vertexColors: true });
  wrapTiles(silver);
  const lining = new THREE.MeshLambertMaterial({ color: '#747A80', side: THREE.DoubleSide });
  const skin = surface(above, index);
  skin.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  skin.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  const top = new THREE.Mesh(skin, silver);
  top.castShadow = true;
  top.receiveShadow = true;
  const under = new THREE.Mesh(surface(below, index.map((_, i) => index[i - (i % 3) + 2 - (i % 3)])), lining);
  // A thin fascia closes the edge between the two sheets.
  const lip = new THREE.BufferGeometry().setFromPoints(rimEdges.flatMap(([a, b]) => {
    const p = (list, i) => new THREE.Vector3(list[i * 3], list[i * 3 + 1], list[i * 3 + 2]);
    return [p(above, a), p(below, a), p(above, b), p(above, b), p(below, a), p(below, b)];
  }));
  lip.computeVertexNormals();
  top.add(new THREE.Mesh(lip, new THREE.MeshLambertMaterial({ color: '#8E969D', side: THREE.DoubleSide })));
  const underAt = (x, z) => { const q = field(x, z); return q.f > 0.5 ? heights(x, z, q)[1] : null; };
  return { top, under, silver, underAt };
}

const tall = (t) => smoothstep(Math.abs(Math.cos(t)), 0.5, 0.78);
const wall = (t) => 27 + 7 * tall(t);
const FULL = [0, 2 * Math.PI];
// Round the south the wall is a band of dark blue panels on columns; next to it, up
// to the first rooms, the frame stands open.
const NAVY = [48 * DEG, 129 * DEG];
const ROOMS = [150 * DEG, 390 * DEG];

// What shows under the roof from outside: shops at deck level, a band of green
// glass and dark louvres, then the bare concrete frame that carries the stands.
export function facade(root, { topOff, topY, endOff, endY, shell }) {
  const add = (g, material) => { const m = new THREE.Mesh(g, material); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
  const both = THREE.DoubleSide;
  const concrete = new THREE.MeshLambertMaterial({ color: '#8F8E89', side: both });
  add(sweep((t) => { const k = tall(t); return [[lerp(endOff, topOff, k), lerp(endY, topY, k)], [lerp(endOff, topOff, k) + 0.3, lerp(endY, topY, k) - 1.6], [lerp(24, 23, k), BAND[1]]]; }, ...FULL, 240), concrete);
  add(sweep((t) => [[22, BAND[1]], [wall(t), BAND[1]], [wall(t), BAND[1] + 0.5], [wall(t) + 0.3, BAND[1] + 0.5], [wall(t) + 0.3, BAND[0] - 0.4], [wall(t) - 2, BAND[0] - 0.4]], ...ROOMS, 180), shell);
  add(sweep(() => [[22, DECK], [22, BAND[1]]], ROOMS[1], ROOMS[0] + 2 * Math.PI, 90), new THREE.MeshLambertMaterial({ color: '#4A4E52', side: both }));
  const panels = canvas(1024, 128, (c, w, h) => {
    c.fillStyle = '#1B2A55';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 64; i++) for (let j = 0; j < 4; j++) { const k = Math.random() * 14; c.fillStyle = `rgb(${30 + k},${50 + k},${112 + k * 1.8})`; c.fillRect(i * 16 + 0.7, j * 32 + 0.7, 14.6, 30.6); }
  });
  panels.wrapS = THREE.RepeatWrapping;
  panels.repeat.set(5, 1);
  add(sweep(() => [[28.4, 9.6], [28.4, 14.8]], ...NAVY, 90), new THREE.MeshStandardMaterial({ map: panels, roughness: 0.3, metalness: 0.25, side: both }));
  add(sweep(() => [[28.4, 14.8], [27.8, 14.8], [27.8, 9.6], [22, 9.6]], ...NAVY, 90), concrete);
  const glass = canvas(2048, 128, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      const x = (i * w) / 8;
      if (i % 4 === 3) {
        c.fillStyle = '#E3E7EA';
        c.fillRect(x, 0, 256, h);
        c.fillStyle = '#171A1E';
        for (let r = 0; r < 7; r++) c.fillRect(x + 6, 20 + r * 14, 244, 9);
      } else {
        for (let k = 0; k < 16; k++) {
          c.fillStyle = ['#7FB5AC', '#94C6BC', '#5E958F', '#A9D3C9'][(k * 7 + i * 3) % 4];
          c.fillRect(x + k * 16, 0, 14, 60);
          c.fillStyle = ['#24474A', '#1D3A40', '#2E5558'][(k * 5 + i) % 3];
          c.fillRect(x + k * 16, 62, 14, 64);
        }
      }
    }
  });
  glass.wrapS = THREE.RepeatWrapping;
  glass.repeat.set(5, 1);
  const band = new THREE.MeshLambertMaterial({ map: glass, side: both, emissive: '#FFE9BF', emissiveMap: glass, emissiveIntensity: 0 });
  add(sweep((t) => [[wall(t) + 0.35, BAND[0]], [wall(t) + 0.35, BAND[1]]], ...ROOMS, 180), band);
  const shops = canvas(2048, 128, (c, w, h) => {
    c.fillStyle = '#2B2F34';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const x = i * 128;
      c.fillStyle = ['#3A4148', '#E4571F', '#50585F', '#3A4148'][(i * 5) % 4];
      c.fillRect(x + 8, 14, 104, 114);
      c.fillStyle = 'rgba(255,255,255,.12)';
      for (let k = 1; k < 4; k++) c.fillRect(x + 8 + k * 26, 14, 2, 114);
    }
  });
  shops.wrapS = THREE.RepeatWrapping;
  shops.repeat.set(5, 1);
  const front = new THREE.MeshLambertMaterial({ map: shops, side: both, emissive: '#FFE9BF', emissiveMap: shops, emissiveIntensity: 0 });
  add(sweep((t) => [[wall(t) - 2, DECK], [wall(t) - 2, BAND[0] - 0.4]], ...ROOMS, 180), front);
  // Slanted frames under the stands, and posts in front of the shops.
  const beams = [];
  const posts = [];
  for (let d = 0; d < 360; d += 5) {
    const t = d * DEG;
    const k = tall(t);
    if (k > 0.3) beams.push([at(t, 25, BAND[1] + 0.4), at(t, lerp(endOff, topOff, k) - 0.6, lerp(endY, topY, k) - 2.4)], [at(t, 31, BAND[1]), at(t, 31, lerp(endY, topY, k) - 6)]);
    const south = d > 48 && d < 129;
    const open = !south && (d < 150 && d > 30);
    posts.push([at(t, south ? 27.4 : wall(t) - 0.3, DECK), at(t, south ? 27.4 : open ? 30 : wall(t) - 0.3, south ? 9.6 : open ? BAND[1] + 0.4 : BAND[0])]);
  }
  root.add(tubes(beams, 0.55, concrete), tubes(posts, 0.35, concrete));
  root.userData.lit = [band, front];
}

const spread = (line, by) => line.map(([x, z], i) => {
  const [a, b] = [line[(i - 1 + line.length) % line.length], line[(i + 1) % line.length]];
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dz) || 1;
  // The outline runs anticlockwise seen from above, so outside is to its right.
  return [x - (dz / len) * by, z + (dx / len) * by];
});
const block = (w, h, d, color, x, y, z, ry = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y + h / 2, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
const lettering = (text, w, h, back, ink, size) => new THREE.MeshLambertMaterial({ map: canvas(w, h, (c) => {
  c.fillStyle = back;
  c.fillRect(0, 0, w, h);
  c.fillStyle = ink;
  c.font = `700 ${size}px "IBM Plex Sans KR", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, w / 2, h * 0.54);
}) });

// Deck, gymnasium and entrance belong to the building; the rest is ground.
export function buildOutside(root, { rough, underAt }) {
  const ledge = [];
  for (let d = 120; d >= 62; d -= 3) { const p = at(d * DEG, 32); ledge.push([p.x, p.z]); }
  const north = spread(curve(EDGE, false, 200), 5).filter(([x, z]) => z < -100 || (x < -130 && z < -52));
  // Wide decks east and west; in between, only a ledge under the blue band.
  const deckLine = [
    ...curve([[46, 121], [66, 122], [90, 109], [110, 90], [128, 60], [133, 20], [128, -28], [112, -68], north[0]], false, 60).slice(0, -1),
    ...north,
    ...curve([north.at(-1), [-141, -30], [-143, 12], [-137, 40], [-127, 65], [-111, 87], [-88, 108], [-64, 123], [-48, 130]], false, 60).slice(1),
    ...ledge,
  ];
  const shape = new THREE.Shape(deckLine.map(([x, z]) => new THREE.Vector2(x, z)));
  const hole = new THREE.Path();
  for (let i = 0; i <= 90; i++) { const p = at((i / 90) * 2 * Math.PI, 20); if (i) hole.lineTo(p.x, p.z); else hole.moveTo(p.x, p.z); }
  shape.holes.push(hole);
  const slabs = canvas(256, 256, (c) => {
    c.fillStyle = '#B9B5AC';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 64; i++) { const g = 170 + Math.random() * 26; c.fillStyle = `rgb(${g},${g - 3},${g - 10})`; c.fillRect((i % 8) * 32 + 1, Math.floor(i / 8) * 32 + 1, 30, 30); }
  });
  slabs.wrapS = THREE.RepeatWrapping;
  slabs.wrapT = THREE.RepeatWrapping;
  slabs.repeat.set(1 / 8, 1 / 8);
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ map: slabs, side: THREE.DoubleSide }));
  deck.position.y = DECK;
  deck.receiveShadow = true;
  root.add(deck);
  // What stands below the deck: walls with doors on the west and north, open parking
  // on the east, glass along the south ledge.
  const faces = { wall: [[], []], open: [[], []], glass: [[], []] };
  let run = 0;
  deckLine.forEach(([x, z], i) => {
    const [side, sideUv] = faces[i > deckLine.length - ledge.length - 1 ? 'glass' : (x > 60 && z > -75) || (x > -112 && z > 85) ? 'open' : 'wall'];
    const [a, b] = deckLine[(i + 1) % deckLine.length];
    const next = run + Math.hypot(a - x, b - z);
    const top = DECK + 1;
    side.push(x, 0, z, a, 0, b, a, top, b, x, 0, z, a, top, b, x, top, z);
    sideUv.push(run / 24, 0, next / 24, 0, next / 24, 1, run / 24, 0, next / 24, 1, run / 24, 1);
    run = next;
  });
  const wallMap = canvas(768, 180, (c, w, h) => {
    c.fillStyle = '#A7A49C';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,250' : '60,60,55'},.07)`; c.fillRect(Math.random() * w, Math.random() * h, 3, 9); }
    c.fillStyle = '#85827B';
    for (let x = 0; x < w; x += 96) c.fillRect(x, 32, 3, h);
    c.fillStyle = '#C6C3BB';
    c.fillRect(0, 0, w, 10);
    c.fillRect(0, 30, w, 5);
    c.fillStyle = '#23262A';
    c.fillRect(420, 74, 250, 106);
    c.fillStyle = '#A7A49C';
    c.fillRect(498, 74, 12, 106);
    c.fillRect(580, 74, 12, 106);
  });
  wallMap.wrapS = THREE.RepeatWrapping;
  const under = (lower) => {
    const map = canvas(768, 180, (c, w, h) => {
      c.fillStyle = '#DAD8D1';
      c.fillRect(0, 0, w, 74);
      c.fillStyle = '#B4B1A9';
      c.fillRect(0, 34, w, 3);
      lower(c, w, h);
    });
    map.wrapS = THREE.RepeatWrapping;
    return map;
  };
  const openMap = under((c, w, h) => {
    c.fillStyle = '#1C1E21';
    c.fillRect(0, 74, w, h);
    c.fillStyle = '#C9C6BE';
    for (let x = 0; x < w; x += 192) c.fillRect(x, 74, 20, h);
  });
  const glassMap = under((c, w, h) => {
    for (let k = 0; k < 24; k++) { c.fillStyle = ['#33494C', '#456164', '#2A3C42'][(k * 5) % 3]; c.fillRect(k * 32 + 1, 76, 30, h); }
    c.fillStyle = '#C9C6BE';
    for (let x = 0; x < w; x += 256) c.fillRect(x, 74, 22, h);
  });
  Object.entries({ wall: wallMap, open: openMap, glass: glassMap }).forEach(([key, map]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(faces[key][0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(faces[key][1], 2));
    g.computeVertexNormals();
    const face = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
    face.castShadow = true;
    root.add(face);
  });
  // Stairs down from both ends of the south ledge.
  for (const [from, way] of [[60, 1], [121, -1]]) {
    for (let i = 0; i < 16; i++) {
      const t = (from + way * i * 0.55) * DEG;
      const p = at(t, 36.6);
      const h = DECK * (1 - i / 16);
      root.add(block(1.5, h, 7, '#C9C6BE', p.x, 0, p.z, facing(t)), block(1.6, h + 1.1, 0.4, '#DAD8D1', ...((q) => [q.x, 0, q.z])(at(t, 40.2)), facing(t)));
    }
  }

  // Gymnasium: green glass below, dark cladding above, forked columns outside.
  const hall = (r, y0, y1, material) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, y1 - y0, 72, 1, true).scale(42 * r, 1, 35 * r).translate(GYM[0] - 3, (y0 + y1) / 2, GYM[1] - 1), material); root.add(m); return m; };
  const panes = root.userData.lit[0].map.clone();
  panes.repeat.set(3, 1);
  const hallGlass = new THREE.MeshLambertMaterial({ map: panes, side: THREE.DoubleSide, emissive: '#FFE9BF', emissiveMap: panes, emissiveIntensity: 0 });
  hall(1, DECK, 8.4, hallGlass);
  hall(0.96, 8.4, 15.4, new THREE.MeshLambertMaterial({ color: '#3B4046', side: THREE.DoubleSide }));
  const lid = new THREE.Mesh(new THREE.CircleGeometry(1, 72).scale(42, 35, 1).rotateX(-Math.PI / 2).translate(GYM[0] - 3, 8.4, GYM[1] - 1), new THREE.MeshLambertMaterial({ color: '#5A6067' }));
  root.add(lid);
  const steel = new THREE.MeshLambertMaterial({ color: '#D9DCDE' });
  const forks = [];
  // A post from the deck up to the roof, if there is roof above it.
  const post = (x, z) => { const y = underAt(x, z); if (y) forks.push([new THREE.Vector3(x, DECK, z), new THREE.Vector3(x, y + 0.2, z)]); };
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 2 * Math.PI;
    const p = (r, y) => new THREE.Vector3(GYM[0] - 3 + Math.cos(a) * 46 * r, y, GYM[1] - 1 + Math.sin(a) * 39 * r);
    if (Math.cos(a) > 0.86) continue;
    forks.push([p(1, DECK), p(1, 10.6)], [p(1, 10.6), p(0.93, 14.2)], [p(1, 10.6), p(1.03, 13)]);
  }
  // White lattice frames lean out from the deck and carry the roof edge.
  const lace = [];
  for (const d of [130, 138, 146, 154, 162, 170, 410, 402, 394, 386, 378, 370]) {
    const t = d * DEG;
    const head = at(t, 42);
    const y = underAt(head.x, head.z);
    if (!y) continue;
    const low = at(t, 33, DECK);
    const line = (dy, out) => new THREE.QuadraticBezierCurve3(low.clone().add(at(t, 33 + out).sub(at(t, 33))), at(t, 33 + out, lerp(DECK, y, 0.55)), head.clone().setY(y + dy)).getPoints(9);
    const [a, b] = [line(0.2, 0), line(-0.4, 1.3)];
    for (let i = 0; i < 9; i++) {
      forks.push([a[i], a[i + 1]], [b[i], b[i + 1]]);
      lace.push([a[i], b[i + 1]], [b[i], a[i + 1]]);
    }
  }
  for (const [x, z] of map([[600, 590], [560, 600], [655, 505], [700, 222], [660, 222], [510, 545], [752, 320]])) post(x, z);
  root.add(tubes(forks, 0.3, steel), tubes(lace, 0.14, steel));

  // Main entrance in the middle of the west side, and the ticket windows below it.
  const gate = new THREE.Group();
  const stone = '#34383D';
  gate.add(block(3.4, 8, 5, stone, -9.6, 0, 0), block(3.4, 8, 5, stone, 9.6, 0, 0), block(22.6, 4.8, 5, stone, 0, 8, 0), block(16, 8, 0.6, '#DE7A1C', 0, 0, -9));
  const name = new THREE.Mesh(new THREE.PlaneGeometry(17, 2.8), lettering('화성종합경기타운', 1088, 180, stone, '#F4F4F2', 118));
  name.position.set(0, 10.4, 2.55);
  gate.add(name);
  const door = at(181 * DEG, 57.4);
  gate.position.set(door.x, DECK, door.z);
  gate.rotation.y = -Math.PI / 2;
  root.add(gate);
  const front = deckLine.filter(([x]) => x < -100).reduce((a, b) => (Math.abs(b[1] - 6) < Math.abs(a[1] - 6) ? b : a));
  const booth = new THREE.Mesh(new THREE.BoxGeometry(18, 3, 1.2), [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? lettering('매표소', 900, 150, '#C2232B', '#FFFFFF', 96) : new THREE.MeshLambertMaterial({ color: '#C2232B' }))));
  booth.position.set(front[0] - 0.5, 2.6, front[1]);
  booth.rotation.y = -Math.PI / 2;
  root.add(booth);
  const stairs = deckLine.filter(([x]) => x < -100).reduce((a, b) => (Math.abs(b[1] + 34) < Math.abs(a[1] + 34) ? b : a));
  for (let i = 0; i < 14; i++) root.add(block(0.9, DECK * (1 - i / 14), 24, '#AFACA4', stairs[0] - 0.2 - i * 0.85, 0, stairs[1]));

  const { group, flags, lit } = grounds(rough);
  return { group, flags, lit: [...root.userData.lit, hallGlass, ...lit] };
}

// ---- Ground: painted from two street maps, the first 0.607 m to its pixel. ----
const G = 680;
const px = (x, y) => [(x - 540) * 0.607, (y - 414) * 0.607];
const LOTS = [
  { at: [128, 100], w: 215, h: 52, turn: -0.6, rows: 9 }, { at: [318, 68], w: 160, h: 98, turn: 0, rows: 7 },
  { at: [546, 90], w: 236, h: 150, turn: 0, rows: 10 }, { at: [845, 325], w: 128, h: 78, turn: 0, rows: 5 },
  { at: [738, -79], w: 300, h: 72, turn: -0.5, rows: 11 },
];
function groundPicture(rough) {
  const S = (rough ? 2048 : 4096) / G;
  return canvas(G * S, G * S, (c) => {
    c.scale(S, S);
    c.translate(G / 2, G / 2);
    c.fillStyle = '#76904F';
    paintLand(c, G / 2);
    c.fillStyle = '#76904F';
    c.beginPath(); CAMPUS.forEach(([x, z]) => c.lineTo(x, z)); c.closePath(); c.fill();
    c.save();
    c.clip();
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${Math.random() > 0.5 ? '150,160,90' : '60,85,40'},.07)`; c.beginPath(); c.arc((Math.random() - 0.5) * G, (Math.random() - 0.5) * G, 1 + Math.random() * 4, 0, 7); c.fill(); }
    c.restore();
    const path = (points, close) => { c.beginPath(); points.forEach(([x, y]) => c.lineTo(x, y)); if (close) c.closePath(); };
    const brick = document.createElement('canvas');
    brick.width = 64;
    brick.height = 64;
    const b = brick.getContext('2d');
    b.fillStyle = '#9C8767';
    b.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 128; i++) { const k = Math.random() * 26 - 13; b.fillStyle = `rgb(${172 + k},${150 + k},${116 + k})`; b.fillRect((i % 8) * 8 + (Math.floor(i / 8) % 2) * 4, Math.floor(i / 8) * 4, 7.2, 3.3); }
    const paving = c.createPattern(brick, 'repeat');
    paving.setTransform(new DOMMatrix().scale(0.09));
    c.lineJoin = 'round';
    // Paving all round the buildings, wide on the west.
    path(curve(EDGE, false, 120), true);
    c.fillStyle = paving;
    c.strokeStyle = paving;
    c.lineWidth = 40;
    c.stroke();
    c.fill();
    c.beginPath(); c.ellipse(0, 0, 148, 149, 0, 0, 7); c.fill();
    path([[-250, -75], [-120, -75], [-90, 120], [-160, 112], [-200, 150], [-252, 120]], true); c.fill();
    // Four pale arcs and dark spokes across the west plaza.
    const line = (points, w, color) => { path(curve(points, false, 40)); c.strokeStyle = color; c.lineWidth = w; c.stroke(); };
    for (const spoke of [[[-150, 16], [-228, -8]], [[-146, 50], [-214, 40]], [[-150, -20], [-226, -44]]]) line(spoke, 6, '#8A7263');
    const pale = '#D2CFC7';
    line([[-236, -56], [-226, -14], [-210, 40], [-184, 78], [-160, 98], [-128, 118]], 5.5, pale);
    line([[-214, -50], [-206, -10], [-191, 36], [-170, 72], [-143, 97], [-100, 124]], 4.5, pale);
    line([[-194, -66], [-188, -20], [-176, 29], [-155, 68], [-122, 100], [-92, 121]], 4.5, pale);
    line([[-160, -48], [-163, -10], [-156, 30], [-142, 66], [-118, 94], [-86, 119], [-49, 137], [0, 143], [60, 137], [110, 112], [142, 70], [150, 10], [140, -50]], 4.5, pale);
    line([[-240, -30], [-229, 20], [-226, 70], [-232, 140]], 6, pale);
    c.fillStyle = pale;
    c.beginPath(); c.arc(-184, 78, 11, 0, 7); c.fill();
    c.fillStyle = '#8FA455';
    for (const [x, z, w, h, r] of [[-206, 66, 22, 13, -0.6], [-218, 34, 16, 8, -0.4], [-222, 12, 14, 7, -0.3], [-126, 82, 20, 9, 0.7], [-246, 84, 14, 62, 0.05], [-250, -34, 16, 38, 0.1]]) { c.save(); c.translate(x, z); c.rotate(r); c.fillRect(-w / 2, -h / 2, w, h); c.restore(); }
    // South: lawn, dome, courts, and the park round the pond.
    c.fillStyle = '#7FA04A';
    c.beginPath(); c.ellipse(76, 168, 54, 15, 0.12, 0, 7); c.fill();
    line([[14, 150], [30, 178], [80, 188], [128, 186], [146, 164]], 2.4, '#D8D2C0');
    line([[14, 150], [60, 150], [100, 156], [146, 164]], 2.4, '#D8D2C0');
    c.fillStyle = '#C98C66';
    c.beginPath(); c.arc(107, 135, 19, 0, 7); c.fill();
    c.save();
    c.translate(150, 128);
    c.rotate(-0.5);
    for (const z of [-9, 9]) {
      c.fillStyle = '#2F8B62'; c.fillRect(-15, z - 8.5, 30, 17);
      c.strokeStyle = '#E8F1EA'; c.lineWidth = 0.3; c.strokeRect(-13.5, z - 7, 27, 14);
      c.beginPath(); c.moveTo(0, z - 7); c.lineTo(0, z + 7); c.stroke();
      c.beginPath(); c.arc(0, z, 1.8, 0, 7); c.stroke();
    }
    c.restore();
    c.fillStyle = '#A98F6D';
    c.beginPath(); c.ellipse(-160, 158, 22, 15, -0.3, 0, 7); c.fill();
    const red = '#B24A41';
    line([[-206, 142], [-188, 122], [-160, 110], [-118, 124], [-84, 148], [-60, 152], [-36, 172]], 2.6, red);
    line([[-108, 118], [-70, 138], [-40, 146], [-26, 156]], 2.2, red);
    line([[-330, 200], [-200, 182], [-114, 178], [-39, 184], [28, 188], [126, 186], [230, 168], [335, 140]], 4, red);
    line([[-330, 212], [-200, 194], [-97, 191], [28, 199], [148, 196], [335, 158]], 4.5, '#D6D1C2');
    line([[-330, 226], [-200, 209], [-97, 205], [28, 212], [148, 210], [335, 176]], 3, '#6E8A83');
    paintRoads(c);
    // Car parks
    for (const { at: [x, y], w, h, turn, rows } of LOTS) {
      c.save();
      c.translate(...px(x, y));
      c.rotate(turn);
      const [mw, mh] = [w * 0.607, h * 0.607];
      c.fillStyle = '#6C6F70';
      c.fillRect(-mw / 2, -mh / 2, mw, mh);
      c.strokeStyle = 'rgba(255,255,255,.8)';
      c.lineWidth = 0.2;
      for (let r = 0; r < rows; r++) {
        const cx = -mw / 2 + ((r + 0.5) * mw) / rows;
        c.fillStyle = '#7F9A58';
        c.fillRect(cx - 0.6, -mh / 2 + 6, 1.2, mh - 12);
        for (let z = -mh / 2 + 6; z <= mh / 2 - 6; z += 2.5) { c.beginPath(); c.moveTo(cx - 5.4, z); c.lineTo(cx + 5.4, z); c.stroke(); }
      }
      c.restore();
    }
    // Training ground with its own track, to the north-east.
    c.save();
    c.translate(...px(800, 100));
    const oval = (r) => { c.beginPath(); c.arc(0, 42.2, r, 0, Math.PI); c.arc(0, -42.2, r, Math.PI, 2 * Math.PI); c.closePath(); };
    c.fillStyle = '#3F7F70'; oval(51); c.fill();
    c.fillStyle = '#B0544A'; oval(46.6); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.15;
    for (let i = 0; i <= 8; i++) { oval(36.6 + i * 1.22); c.stroke(); }
    c.fillStyle = '#4C8A3B'; c.fillRect(-35, -55, 70, 110);
    c.strokeStyle = '#EEF3EA'; c.lineWidth = 0.25; c.strokeRect(-34, -52.5, 68, 105);
    c.beginPath(); c.moveTo(-34, 0); c.lineTo(34, 0); c.stroke();
    c.beginPath(); c.arc(0, 0, 9.15, 0, 7); c.stroke();
    for (const s of [-1, 1]) c.strokeRect(-20.2, s > 0 ? 36 : -52.5, 40.4, 16.5);
    c.restore();
  });
}

function grounds(rough) {
  const group = new THREE.Group();
  const flags = [];
  const picture = groundPicture(rough);
  // The pitch has its own floor, so the ground stops under the stands.
  const square = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2((x * G) / 2, (y * G) / 2)));
  const cut = new THREE.Path();
  for (let i = 0; i <= 60; i++) { const p = at((i / 60) * 2 * Math.PI, 14); if (i) cut.lineTo(p.x, p.z); else cut.moveTo(p.x, p.z); }
  square.holes.push(cut);
  const flat = new THREE.ShapeGeometry(square);
  for (let i = 0; i < flat.attributes.uv.count; i++) flat.attributes.uv.setXY(i, flat.attributes.position.getX(i) / G + 0.5, 0.5 - flat.attributes.position.getY(i) / G);
  flat.rotateX(Math.PI / 2);
  // rotateX(+90°) turns the face down, so it is drawn from both sides with its light from above.
  const up = flat.attributes.normal;
  for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0);
  const order = flat.index.array;
  for (let i = 0; i < order.length; i += 3) [order[i], order[i + 1]] = [order[i + 1], order[i]];
  const floor = new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ map: picture }));
  floor.receiveShadow = true;
  group.add(floor);
  const lit = buildTown(group, { rough, hole: G / 2 });

  // Trees grow only where the picture is grass.
  const ctx = picture.image.getContext('2d', { willReadFrequently: true });
  const size = picture.image.width;
  const pixels = ctx.getImageData(0, 0, size, size).data;
  const grass = (x, z) => {
    const i = (Math.floor(((z + G / 2) / G) * size) * size + Math.floor(((x + G / 2) / G) * size)) * 4;
    return pixels[i + 1] > pixels[i] + 8 && pixels[i + 2] < pixels[i + 1] - 30 && pixels[i + 1] > 110;
  };
  const spots = [];
  for (let i = 0; i < 1500 && spots.length < (rough ? 420 : 760); i++) {
    const a = i * 2.39996;
    const r = 120 + Math.sqrt(((i * 0.7548777) % 1)) * 560;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const inside = Math.abs(x) < G / 2 - 3 && Math.abs(z) < G / 2 - 3;
    if (Math.hypot(x - px(800, 100)[0], (z - px(800, 100)[1]) / 1.9) < 58) continue;
    if (inside && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([p, q]) => grass(x + p, z + q))) spots.push([x, z, 5 + ((i * 0.37) % 1) * 5, i % 3]);
  }
  // Groves and rows that the aerial photo shows; pines stand on the bank by the pond.
  for (let k = 0; k < 22; k++) spots.push([-249 + (k % 2) * 7, 58 + k * 2.6, 7 + (k % 3), k % 3]);
  for (let k = 0; k < 12; k++) spots.push([-254 + (k % 3) * 5, -50 + k * 3, 7 + (k % 3), 2]);
  for (let d = 30; d < 165; d += 3.4) { const p = at(d * DEG, d > 64 && d < 120 ? 50 : 86); spots.push([p.x, p.z, 5 + (d % 3), Math.floor(d) % 3]); }
  for (let k = 0; k < 9; k++) spots.push([-214 + k * 3.4, 118 + ((k * 7) % 16), 9 + (k % 3), 3]);
  for (let k = 0; k < 26; k++) spots.push([-190 + k * 14, 200 - Math.abs(k - 13) * 0.8 + (k % 2) * 3, 5 + (k % 4), k % 3]);
  const color = new THREE.Color();
  const q = new THREE.Quaternion();
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial(), spots.length * 5);
  const trunks = [];
  spots.forEach(([x, z, h, kind], i) => {
    const pine = kind === 3;
    const tint = ['#4F7341', '#5D8249', '#446638', '#2F5136'][kind];
    for (let k = 0; k < 5; k++) {
      const far = h * (pine ? 0.24 : 0.17) * (k ? 1 : 0);
      const [dx, dz] = [Math.sin(i * 3.1 + k * 1.7) * far, Math.cos(i * 3.1 + k * 1.7) * far];
      const wide = h * (pine ? 0.24 : 0.22) * (0.85 + ((i * 0.37 + k * 0.29) % 1) * 0.3);
      crowns.setMatrixAt(i * 5 + k, new THREE.Matrix4().compose(new THREE.Vector3(x + dx, h * (pine ? 0.8 + k * 0.05 : 0.56 + (k % 3) * 0.12), z + dz), q, new THREE.Vector3(wide, wide * (pine ? 0.36 : 1.05), wide)));
      crowns.setColorAt(i * 5 + k, color.set(tint).multiplyScalar(0.86 + ((i * 0.61 + k * 0.3) % 1) * 0.3));
    }
    trunks.push([new THREE.Vector3(x, 0, z), new THREE.Vector3(x, h * (pine ? 0.86 : 0.5), z)]);
  });
  crowns.castShadow = true;
  group.add(crowns, tubes(trunks, 0.2, new THREE.MeshLambertMaterial({ color: '#5B4636' })));

  // Parked cars
  const cars = [];
  LOTS.forEach(({ at: [x, y], w, h, turn, rows }, n) => {
    const [cx, cz] = px(x, y);
    const [mw, mh] = [w * 0.607, h * 0.607];
    for (let r = 0; r < rows; r++) {
      for (let z = -mh / 2 + 7.2, k = 0; z <= mh / 2 - 7; z += 2.5, k++) {
        for (const s of [-1, 1]) {
          if (Math.sin(k * 12.9 + r * 78.2 + s * 3.7 + n) * 43758.5 % 1 > 0.05) continue;
          const lx = -mw / 2 + ((r + 0.5) * mw) / rows + s * 3;
          cars.push([cx + lx * Math.cos(turn) - z * Math.sin(turn), cz + lx * Math.sin(turn) + z * Math.cos(turn), -turn]);
        }
      }
    }
  });
  const bodies = [[4.4, 0.75, 1.8, 0.65], [2.3, 0.6, 1.6, 1.3]].map(([l, h, w, y]) => new THREE.InstancedMesh(new THREE.BoxGeometry(l, h, w).translate(0, y, 0), new THREE.MeshLambertMaterial(), cars.length));
  cars.forEach(([x, z, ry], i) => {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
    bodies.forEach((b) => b.setMatrixAt(i, m));
    bodies[0].setColorAt(i, color.set(['#F2F3F4', '#2A2D31', '#8E959B', '#F2F3F4', '#33485F', '#A33A32', '#C9CDD0'][(i * 5) % 7]));
    bodies[1].setColorAt(i, color.set('#22282E'));
  });
  bodies.forEach((b) => { b.castShadow = true; });
  group.add(...bodies);

  // The red landmark: a tall slab, bent back at the top and thin at the foot.
  const slab = new THREE.Shape();
  slab.moveTo(-0.7, 0);
  slab.bezierCurveTo(-1.8, 5, -1.9, 11, -1.3, 16.5);
  slab.lineTo(1.9, 15.6);
  slab.bezierCurveTo(2.4, 11, 2.1, 5, 0.6, 0);
  const red = new THREE.Mesh(new THREE.ExtrudeGeometry(slab, { depth: 1.1, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.55), new THREE.MeshLambertMaterial({ color: '#C8343A' }));
  red.position.set(-184, 0.1, 78);
  red.rotation.y = -1.15;
  red.castShadow = true;
  group.add(red);

  // Flagpoles beside the stairs, the orange sign by the road, a coach and lamps.
  const poles = Array.from({ length: 15 }, (_, i) => new THREE.Vector3(-150 - Math.sin(i / 5) * 3, 0, -58 + i * 4.2));
  const metal = new THREE.MeshLambertMaterial({ color: '#D5D8DA' });
  group.add(tubes(poles.map((p) => [p, p.clone().setY(12)]), 0.09, metal));
  poles.filter((_, i) => i % 3 === 1).forEach((p, i) => {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5, 6, 1).translate(1.2, 0, 0), new THREE.MeshLambertMaterial({ color: ['#FFFFFF', '#F26B21', '#0B1F45'][i % 3], side: THREE.DoubleSide }));
    flag.position.copy(p).setY(11);
    group.add(flag);
    flags.push(flag);
  });
  const [sx, sz] = px(118, 540);
  group.add(block(2.6, 9, 1.6, '#F0A01E', sx, 0, sz, 0.4), block(1.1, 9, 1.65, '#8D9296', sx + 1.6, 0, sz - 0.7, 0.4));
  group.add(block(2.6, 3.1, 11, '#F3F4F5', -156, 0.4, 40), block(2.62, 1, 10.4, '#23292F', -156, 2, 40));
  const lamps = [];
  for (let i = 0; i < 16; i++) { const [x, z] = [-222 + (i % 4) * 22, -44 + Math.floor(i / 4) * 40 + (i % 4) * 5]; lamps.push([new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 8, z)]); }
  group.add(tubes(lamps, 0.12, new THREE.MeshLambertMaterial({ color: '#4A4238' })));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: '#FFF1D2', toneMapped: false }), lamps.length);
  lamps.forEach(([, top], i) => bulbs.setMatrixAt(i, new THREE.Matrix4().setPosition(top)));
  bulbs.userData.glow = true;
  group.add(bulbs);

  // The pond with its stone steps and timber deck, the dome, the teardrop by the road,
  // and the roof of the training ground.
  const oval = (rx, rz, x, y, z, turn, material) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 64).scale(rx, rz, 1).rotateX(-Math.PI / 2), material); m.position.set(x, y, z); m.rotation.y = turn; group.add(m); return m; };
  oval(31, 15, -122, 0.12, 157, 0.08, new THREE.MeshStandardMaterial({ color: '#3F6660', roughness: 0.08, metalness: 0.35 }));
  for (let i = 0; i < 6; i++) {
    const r = 1.06 + i * 0.05;
    const arc = new THREE.Mesh(new THREE.RingGeometry(31 * r, 31 * (r + 0.05), 40, 1, 1.25, 1.75).scale(1, 0.62, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: i % 2 ? '#C6C2B8' : '#DBD7CD', side: THREE.DoubleSide }));
    arc.position.set(-126, 0.3 + i * 0.32, 156);
    group.add(arc);
  }
  oval(11, 7, -146, 0.5, 150, 0.3, new THREE.MeshLambertMaterial({ color: '#94664F' }));
  const plain = new THREE.MeshLambertMaterial({ color: '#F2F3F2' });
  const ball = (sx, sy, sz, x, z, turn = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12, 0, 2 * Math.PI, 0, Math.PI / 2), plain); m.scale.set(sx, sy, sz); m.position.set(x, 0, z); m.rotation.y = turn; m.castShadow = true; group.add(m); };
  ball(15, 6, 15, 107, 135);
  ball(5, 6, 12, -247, 4, 0.25);
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 72, 20, 1, true, 0, Math.PI).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#C3CBD1', metalness: 0.3, roughness: 0.45, side: THREE.DoubleSide }));
  vault.rotation.z = Math.PI / 2;
  vault.scale.set(0.75, 1, 1);
  vault.position.set(104, 2.5, -196);
  vault.castShadow = true;
  group.add(vault);

  // Low hills on the horizon, as around the real ground.
  const hills = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshLambertMaterial({ color: '#6B8560' }), 26);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 2 * Math.PI;
    const s = 150 + ((i * 53) % 90);
    hills.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 1850, -6, Math.sin(a) * 1850), q, new THREE.Vector3(s * 2.4, s * 0.45, s * 2.4)));
  }
  group.add(hills);
  return { group, flags, lit };
}
