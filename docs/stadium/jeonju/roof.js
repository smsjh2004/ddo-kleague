// The four wings of the roof and the four masts that hold them. Heights were worked out from a
// photo taken on the axis of the pitch, with its lines as a ruler; how far the wings reach
// back is read off aerial photos by eye.
import * as THREE from '../three.js';
import { canvas, tubes } from '../shape.js';
import { sheets, spot } from './ring.js';

const { lerp } = THREE.MathUtils;
// Half as long as the wing at its front and back edge, and how far back it reaches in the
// middle and at the ends.
const WINGS = { 0: [68, 65, 52.5, 51.5], 4: [68, 65, 52.5, 51.5], 2: [46, 43, 53, 40], 6: [46, 43, 53, 40] };
const CLEAR = 9.5;
// v runs from -1 to 1 along the wing. The clear band ends at u = 1, the roof at u = 2.
function wing(side, u, v, drop = 0) {
  const [a, b, middle, end] = WINGS[side];
  const s = v * v;
  const front = 7 + 2 * (1 - s);
  const seam = front + lerp(CLEAR, 7, s);
  const off = u <= 1 ? lerp(front, seam, u) : lerp(seam, lerp(middle, end, s), u - 1);
  const [h0, h1, h2] = [lerp(41.8, 32.4, s), lerp(36.6, 31, s), lerp(33.2, 30.2, s)];
  const y = u <= 1 ? lerp(h0, h1, u) : lerp(h1, h2, u - 1) + 0.9 * 4 * (u - 1) * (2 - u) * (1 - s);
  return spot(side, v * lerp(a, b, u / 2), off, y - drop);
}
// Height of the roof over a seat row, for the posts.
const heightAt = (side, m, off) => {
  let best = [Infinity, 0];
  for (let i = 0; i <= 20; i++) { const u = 1 + i / 20; const p = wing(side, u, m / WINGS[side][0]); const q = spot(side, m, off); const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < best[0]) best = [d, p.y]; }
  return best[1];
};

export function buildRoof(seats) {
  const [top, low, clear, rim] = [[], [], [], []];
  const ribAt = [];
  const [thick, white, thin, posts] = [[], [], [], []];
  const lamps = [];
  for (const side of [0, 2, 4, 6]) {
    const n = side % 4 ? 20 : 28;
    const at = (i) => (2 * i) / n - 1;
    for (let i = 0; i < n; i++) {
      const [a, b] = [at(i), at(i + 1)];
      const q = (u, d = 0) => [wing(side, u, a, d), wing(side, u, b, d)];
      const quad = (list, u0, u1, d, shade) => { const [p, r] = q(u0, d); const [s, t] = q(u1, d); list.push([p, r, t, s, shade]); };
      quad(clear, 0, 1, 0);
      for (let k = 0; k < 6; k++) { ribAt.push(i); quad(top, 1 + k / 6, 1 + (k + 1) / 6, 0, 1); quad(low, 1 + k / 6, 1 + (k + 1) / 6, 0.9, 0.9 - k * 0.05); }
      for (const [u, d0, d1] of [[2, -0.12, 1.3], [1, -0.05, 0.95]]) { const [p, r] = q(u, d0); const [s, t] = q(u, d1); rim.push([p, r, t, s]); }
      // The round lip at the front, and the truss under the seam.
      white.push([wing(side, 0, a, 0.1), wing(side, 0, b, 0.1)]);
      thick.push([wing(side, 1, a, 0.5), wing(side, 1, b, 0.5)], [wing(side, 1, a, 2.5), wing(side, 1, b, 2.5)]);
      const mid = wing(side, 1, (a + b) / 2, 2.5);
      thin.push([wing(side, 1, a, 0.5), mid], [mid, wing(side, 1, b, 0.5)], [wing(side, 1, a, 0.5), wing(side, 1, a, 2.5)]);
      for (const u of [0.25, 0.5, 0.75]) thin.push([wing(side, u, a, 0.12), wing(side, u, b, 0.12)]);
    }
    for (let i = 0; i <= n; i++) {
      const v = at(i);
      // Trusses that reach out to the lip, and lighter ones back under the roof.
      thick.push([wing(side, 0, v, 0.2), wing(side, 1, v, 0.5)], [wing(side, 0, v, 0.2), wing(side, 1, v, 2.5)]);
      thin.push([wing(side, 0.5, v, 0.3), wing(side, 0.5, v, 1.4)], [wing(side, 0.5, v, 1.35), wing(side, 1, v, 0.5)], [wing(side, 0.25, v, 0.25), wing(side, 0.5, v, 1.35)]);
      if (i % 2) continue;
      const chord = [1, 1.2, 1.4, 1.6, 1.8, 2].map((u, k) => wing(side, u, v, [2.5, 2.9, 2.9, 2.6, 2.1, 1.3][k]));
      const upper = [1, 1.2, 1.4, 1.6, 1.8, 2].map((u) => wing(side, u, v, 0.95));
      chord.forEach((p, k) => { if (!k) return; thick.push([chord[k - 1], p]); thin.push([upper[k - 1], p], [p, upper[k]]); });
    }
    for (const s of [-1, 1]) {
      const q = (u, d) => wing(side, u, s, d);
      for (let k = 0; k < 6; k++) { const [u0, u1] = [1 + k / 6, 1 + (k + 1) / 6]; rim.push([q(u0, -0.1), q(u1, -0.1), q(u1, 1), q(u0, 1)]); }
      white.push([q(0, 0.1), q(1, 0.1)]);
    }
    // Slim posts from the last row up to the roof.
    const last = new Map();
    for (const seat of seats) if (seat.side === side && seat.level && seat.off > 28) { const k = Math.round(seat.m / 6.2); if (!last.has(k) || last.get(k).off < seat.off) last.set(k, seat); }
    for (const [k, seat] of last) if (Math.abs(k * 6.2) < WINGS[side][1] - 3 && !(side === 4 && Math.abs(k * 6.2) < 29)) { const off = seat.off + 0.6; posts.push([spot(side, k * 6.2, off, seat.y), spot(side, k * 6.2, off, heightAt(side, k * 6.2, off) - 0.9)]); }
    // Six clusters of floodlights hang along the truss of each long wing.
    if (side % 4 === 0) for (let c = 0; c < 6; c++) for (let i = 0; i < 12; i++) {
      const v = ((c - 2.5) * 19 + ((i % 6) - 2.5) * 1.1) / 68;
      const position = wing(side, 0.94, v, 2.9 + Math.floor(i / 6) * 0.8);
      lamps.push({ position, t: side ? Math.PI : 0, bank: (side ? 0 : 2) + (position.z > 0 ? 1 : 0) });
    }
  }

  // Ribs of the metal sheets run from front to back.
  const seams = canvas(256, 64, (c) => {
    c.fillStyle = '#F0F3F4';
    c.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 4 === 0 ? 'rgba(70,95,115,.75)' : 'rgba(110,130,145,.22)'; c.fillRect(i * 32, 0, i % 4 === 0 ? 6 : 2, 64); }
  });
  seams.wrapS = seams.wrapT = THREE.RepeatWrapping;
  // Every fourth rib is a wide one, and they go on from sheet to sheet.
  const ribs = sheets(top);
  ribAt.forEach((u, i) => { for (let k = 0; k < 4; k++) ribs.attributes.uv.setX(i * 4 + k, (u + (k === 1 || k === 2 ? 1 : 0)) / 2); });
  const metal = new THREE.MeshStandardMaterial({ color: '#E3E9EC', map: seams, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide });
  const cover = new THREE.Mesh(ribs, metal);
  cover.castShadow = cover.receiveShadow = true;
  const lining = new THREE.Mesh(sheets(low), new THREE.MeshLambertMaterial({ color: '#8C9190', side: THREE.DoubleSide, vertexColors: true }));
  // Milky panes in dark frames let the light through at the front.
  const panes = canvas(256, 256, (c) => {
    c.fillStyle = 'rgba(226,220,190,.66)';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if ((i + k * 3) % 4 === 0) { c.fillStyle = 'rgba(240,238,220,.5)'; c.fillRect(i * 64, k * 64, 64, 64); }
    c.strokeStyle = 'rgba(92,92,84,.95)';
    c.lineWidth = 6;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, 256); c.moveTo(0, i * 64); c.lineTo(256, i * 64); c.stroke(); }
  });
  panes.wrapS = panes.wrapT = THREE.RepeatWrapping;
  const glass = new THREE.Mesh(sheets(clear), new THREE.MeshLambertMaterial({ map: panes, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  glass.castShadow = true;
  const edging = new THREE.MeshLambertMaterial({ color: '#C3C9CB', side: THREE.DoubleSide });
  const steel = new THREE.MeshLambertMaterial({ color: '#B8B7AC' });
  const bright = new THREE.MeshLambertMaterial({ color: '#EEF1F1' });

  // Masts lean outward over the open corners. Struts tie the tips of two wings to each.
  const [poles, braces, lattice, cables] = [[], [], [], []];
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const [foot, tip] = [new THREE.Vector3(x * 63, 7.5, z * 76), new THREE.Vector3(x * 73, 71.5, z * 86)];
    const on = (y) => foot.clone().lerp(tip, (y - foot.y) / (tip.y - foot.y));
    for (const [r0, r1, a, b] of [[0.75, 1.05, 7.5, 24], [1.05, 0.95, 24, 44], [0.95, 0.4, 44, 71.5]]) {
      const [p, q] = [on(a), on(b)];
      const g = new THREE.CylinderGeometry(r1, r0, p.distanceTo(q), 16, 1, true);
      const mesh = new THREE.Mesh(g, bright);
      mesh.position.copy(p).lerp(q, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
      mesh.castShadow = true;
      poles.push(mesh);
    }
    const hub = on(31);
    const [long, short] = [x > 0 ? 0 : 4, z > 0 ? 2 : 6];
    // Clockwise is south in the east and north in the west; west in the south, east in the north.
    const ends = [[long, x * z], [short, -x * z]];
    for (const [side, s] of ends) {
      const [p, r] = [wing(side, 0.6, s, 0.6), wing(side, 1.35, s, 0.9)];
      for (const to of [p, r]) {
        const beam = [to, hub].map((v) => v.clone());
        const sunk = beam.map((v) => v.clone().add(new THREE.Vector3(0, -1.5, 0)));
        braces.push(beam, sunk);
        for (let k = 0; k < 6; k++) { const [u, w] = [beam[0].clone().lerp(beam[1], k / 6), sunk[0].clone().lerp(sunk[1], (k + 0.5) / 6)]; lattice.push([u, w], [w, beam[0].clone().lerp(beam[1], (k + 1) / 6)]); }
      }
      braces.push([on(25), wing(side, 1.9, s * 0.96, 1.2)]);
      const top = on(70);
      for (const v of [0.4, 0.68, 0.92]) cables.push([top, wing(side, 0.95, s * v, 0)]);
      cables.push([top, wing(side, 1.95, s * 0.55, 0)]);
    }
    const out = new THREE.Vector3(x, 0, z).normalize();
    const along = new THREE.Vector3(-out.z, 0, out.x);
    for (const k of [-10, 10]) cables.push([on(70), foot.clone().addScaledVector(out, 27).addScaledVector(along, k).setY(8.1)]);
    braces.push([on(24), foot.clone().addScaledVector(out, 17).setY(8.1)]);
  }
  const web = new THREE.MeshLambertMaterial({ color: '#C9D0D2' });
  const frame = [new THREE.Mesh(sheets(rim), edging), tubes(white, 0.42, bright), tubes(thick, 0.17, steel), tubes(thin, 0.075, steel), tubes(posts, 0.16, edging), ...poles, tubes(braces, 0.4, bright), tubes(lattice, 0.14, bright), tubes(cables, 0.07, web)];
  frame[1].castShadow = true;
  // The floodlights shine through the panes, which look golden from outside.
  glass.material.emissive.set('#C9A83A');
  const night = (dark) => { glass.material.emissiveIntensity = 0.42 * dark; };
  night(0);
  return { covers: [cover, lining, glass], frame, lamps, skin: [metal, edging], night };
}
