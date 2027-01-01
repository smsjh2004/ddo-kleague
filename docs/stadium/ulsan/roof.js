// The roof of 문수축구경기장, a ring that hangs from 64 white masts. Its outline comes from
// OpenStreetMap, its heights from photos with the lines of the pitch as a ruler, and the masts
// and cables from a photo of the outside.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { cutsOf, RING, sheets } from './ring.js';

const { lerp } = THREE.MathUtils;
// The edge over the pitch, the shoes that the cables hold, and the edge outside.
const [INNER, SHOE, OUTER] = [-0.4, 17.5, 39.6];
const TOPS = [[INNER, 39], [7, 39.7], [SHOE, 39.6], [28, 38.8], [OUTER, 37.4]];
const topAt = (off) => { const k = Math.max(1, TOPS.findIndex(([o]) => off <= o)); const [[a, p], [b, q]] = [TOPS[k - 1], TOPS[k]]; return lerp(p, q, (off - a) / (b - a)); };
export const roofAt = (off) => topAt(off) - 3;
// Masts stand on top of the stand and lean outward.
export const MAST = { off: 37.9, y: 28.6, tip: 44.4, top: 48.5 };
const mid = (a, b, k) => a.clone().lerp(b, k);

export function buildRoof() {
  const at = (u, off, drop = 0) => RING.spot(u, off, topAt(off) - drop);
  const bays = Array.from({ length: 64 }, (_, i) => i - 5);
  const clearAt = (u) => (u >= 13 && u < 19 ? 2 : (u >= 5 && u < 27) || (u >= 37 && u < 45) || u >= 51 ? 1 : 0);

  // Sheets of metal, and brownish panes: over the whole south and the front of the corners.
  const [metal, clear, lining, rim, ribs] = [[], [], [], [], []];
  const offs = TOPS.map(([o]) => o);
  for (const u of bays) {
    const kind = clearAt(u);
    for (const [a, b] of cutsOf(u)) {
      offs.slice(1).forEach((o1, i) => {
        const o0 = offs[i];
        const see = kind === 2 || (kind === 1 && o1 <= SHOE);
        (see ? clear : metal).push([at(a, o0), at(b, o0), at(b, o1), at(a, o1)]);
        if (!see) lining.push([at(a, o0, 0.35), at(b, o0, 0.35), at(b, o1, 0.35), at(a, o1, 0.35), 0.9]);
      });
      // A rounded lip toward the pitch, a plain edge outside.
      rim.push([at(a, INNER, -0.25), at(b, INNER, -0.25), at(b, INNER, 0.75), at(a, INNER, 0.75)], [at(a, INNER, -0.25), at(b, INNER, -0.25), at(b, INNER + 0.9, -0.12), at(a, INNER + 0.9, -0.12)]);
      rim.push([at(a, OUTER, -0.15), at(b, OUTER, -0.15), at(b, OUTER, 1), at(a, OUTER, 1)]);
    }
    // White ribs run from edge to edge over every mast line, flat boxes in the bright light.
    for (let i = 1; i < offs.length; i++) {
      const [o0, o1] = [offs[i - 1], offs[i]];
      const half = o1 <= SHOE ? 0.5 : 0.3;
      const q = (off, s, lift) => { const p = at(u, off, -lift); const n = RING.turnOf(u); return p.add(new THREE.Vector3(Math.cos(n) * s * half, 0, -Math.sin(n) * s * half)); };
      ribs.push([q(o0, -1, 0.3), q(o0, 1, 0.3), q(o1, 1, 0.3), q(o1, -1, 0.3)]);
      for (const s of [-1, 1]) ribs.push([q(o0, s, 0), q(o0, s, 0.3), q(o1, s, 0.3), q(o1, s, 0), 0.85]);
    }
  }
  const seams = canvas(256, 64, (c) => {
    c.fillStyle = '#F3F4F6';
    c.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(95,105,120,.28)'; c.fillRect(i * 16, 0, 2, 64); }
  });
  seams.wrapS = seams.wrapT = THREE.RepeatWrapping;
  const sheet = new THREE.MeshLambertMaterial({ color: '#D5D9DE', map: seams, side: THREE.DoubleSide });
  const cover = new THREE.Mesh(sheets(metal), sheet);
  cover.castShadow = cover.receiveShadow = true;
  const under = new THREE.Mesh(sheets(lining), new THREE.MeshLambertMaterial({ color: '#7C8490', side: THREE.DoubleSide, vertexColors: true }));
  const panes = canvas(256, 256, (c) => {
    c.fillStyle = 'rgba(150,140,120,.8)';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(92,84,70,.85)';
    c.lineWidth = 5;
    for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(0, i * 32); c.lineTo(256, i * 32); c.stroke(); }
    c.strokeStyle = 'rgba(200,192,172,.5)';
    c.lineWidth = 2;
    for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 256); c.stroke(); }
  });
  panes.wrapS = panes.wrapT = THREE.RepeatWrapping;
  const glass = new THREE.Mesh(sheets(clear), new THREE.MeshLambertMaterial({ map: panes, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: '#D8C79A' }));
  glass.castShadow = true;

  // Dark trusses: one under every mast line with a light one between, and two that run round.
  const [thick, thin] = [[], []];
  const bottom = (off) => (off < 6.5 ? lerp(0.9, 4.6, (off - INNER) / (6.5 - INNER)) : off < 26 ? 4.6 : lerp(4.6, 1.3, (off - 26) / (OUTER - 26)));
  const joints = [INNER + 0.4, 3, 6.5, 10, 14, SHOE, 22, 26, 30.5, 35, OUTER - 0.5];
  for (const u of bays) {
    joints.slice(1).forEach((o, i) => {
      const p = joints[i];
      thick.push([at(u, p, 0.5), at(u, o, 0.5)], [at(u, p, bottom(p)), at(u, o, bottom(o))]);
      thin.push(i % 2 ? [at(u, p, 0.5), at(u, o, bottom(o))] : [at(u, p, bottom(p)), at(u, o, 0.5)], [at(u, o, 0.5), at(u, o, bottom(o))]);
      thin.push([at(u + 0.5, p, 0.6), at(u + 0.5, o, 0.6)]);
    });
    for (const o of [6.5, 26]) {
      thick.push([at(u, o, 4.6), at(u + 1, o, 4.6)], [at(u, o, 0.6), at(u + 1, o, 0.6)]);
      thin.push([at(u, o, 4.6), at(u + 0.5, o, 0.6)], [at(u + 0.5, o, 0.6), at(u + 1, o, 4.6)]);
    }
    for (const o of [3, 10, 14, SHOE, 22, 30.5, 35]) thin.push([at(u, o, 0.55), at(u + 1, o, 0.55)]);
  }
  const steel = new THREE.MeshLambertMaterial({ color: '#68707C' });
  const white = new THREE.MeshLambertMaterial({ color: '#EEF1F4', side: THREE.DoubleSide });
  const edging = new THREE.MeshLambertMaterial({ color: '#AFC3D8', side: THREE.DoubleSide });

  // Masts: four flat sides, broad where the strut of the roof meets them, narrow at the tip.
  const [plates, struts, cables, rods, shoes] = [[], [], [], [], []];
  for (const u of bays) {
    const spot = (off, y) => RING.spot(u, off, y);
    const [foot, tip] = [spot(MAST.off, MAST.y), spot(MAST.tip, MAST.top)];
    const n = RING.turnOf(u);
    const side = new THREE.Vector3(Math.cos(n), 0, -Math.sin(n));
    const out = tip.clone().sub(foot).normalize().cross(side);
    const square = (k, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => mid(foot, tip, k).addScaledVector(side, a * w).addScaledVector(out, b * d));
    const rings = [square(0, 0.3, 0.45), square(0.42, 0.45, 0.8), square(1, 0.24, 0.34)];
    for (let i = 1; i < 3; i++) for (let k = 0; k < 4; k++) plates.push([rings[i - 1][k], rings[i - 1][(k + 1) % 4], rings[i][(k + 1) % 4], rings[i][k], k % 2 ? 0.94 : 1]);
    plates.push([...rings[2], 1]);
    // The strut at the foot, the black rod that hangs from the tip, and its stays below.
    const end = spot(MAST.tip, 28.1);
    struts.push([spot(MAST.off - 0.2, 29), end], [mid(foot, tip, 0.42), at(u, OUTER - 1.6, 0.4)]);
    rods.push([tip, end], [end, spot(32.6, 18.2)], [foot, at(u, OUTER - 4, 2.2)]);
    for (const s of [-0.22, 0.22]) cables.push([tip.clone().addScaledVector(side, s), at(u, SHOE + 0.6, -0.9).addScaledVector(side, s)]);
    shoes.push(u);
  }
  const shoe = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.95, 2).translate(0, 0.45, 0), white, shoes.length);
  const m4 = new THREE.Matrix4();
  shoes.forEach((u, i) => shoe.setMatrixAt(i, m4.makeRotationY(RING.turnOf(u)).setPosition(at(u, SHOE))));
  const black = new THREE.MeshLambertMaterial({ color: '#23272F' });
  const poles = new THREE.Mesh(sheets(plates), new THREE.MeshLambertMaterial({ color: '#EEF1F4', side: THREE.DoubleSide, vertexColors: true }));
  poles.castShadow = true;
  const rib = new THREE.Mesh(sheets(ribs), white);
  rib.castShadow = true;

  // Floodlights in a row along the truss, on both long sides and into the corners.
  const lamps = [];
  for (const side of [0, 32]) for (let u = -6.6; u <= 6.6; u += 0.2) {
    if (Math.abs((((u + 0.1) % 1) + 1) % 1) < 0.16) continue;
    const position = RING.spot(side + u, 6.2, topAt(6.5) - 5.15);
    lamps.push({ position, t: side ? Math.PI : 0, bank: (side ? 0 : 2) + (position.z > 0 ? 1 : 0) });
  }
  const night = (dark) => { glass.material.emissiveIntensity = 0.26 + 0.06 * dark; };
  night(0);
  const frame = [new THREE.Mesh(sheets(rim), edging), rib, tubes(thick, 0.16, steel), tubes(thin, 0.07, steel), poles, tubes(struts, 0.22, white), tubes(rods, 0.11, black), tubes(cables, 0.07, black), shoe];
  return { covers: [cover, under, glass], frame, lamps, skin: [sheet, edging, white, poles.material, black], night };
}
