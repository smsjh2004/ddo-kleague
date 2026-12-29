// The round roof over the lift and the stairs on the square behind the visitors, after a photo of
// 2026. Its outline is that of OpenStreetMap; it carries the name of the ground.
import * as THREE from '../three.js';
import { tubes } from '../shape.js';
import { print } from '../parts.js';

const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const [EDGE, HEAD] = [6.3, 4.1];

export function buildCanopy(outline) {
  const group = new THREE.Group();
  const add = (g, material, cast = false) => { const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
  const [cx, cz] = [0, 1].map((k) => (Math.min(...outline.map((p) => p[k])) + Math.max(...outline.map((p) => p[k]))) / 2);
  const round = new THREE.CatmullRomCurve3(outline.map(([x, z]) => V(x - cx, 0, z - cz)), true, 'centripetal').getPoints(64);
  const ring = (k, y) => round.map((p) => V(p.x * k, y, p.z * k));
  const loop = (list) => list.slice(1).map((p, i) => [list[i], p]);
  const skin = (rings) => {
    const p = rings.slice(1).flatMap((b, n) => b.slice(1).flatMap((q, i) => [rings[n][i], b[i], q, rings[n][i], q, rings[n][i + 1]]));
    const g = new THREE.BufferGeometry().setFromPoints(p);
    g.computeVertexNormals();
    return g;
  };
  const white = lambert('#EFF1EE', both);
  // A fat white rim, a pale ceiling and a low dome of green glass.
  group.add(tubes(loop(ring(1, EDGE)), 0.42, white));
  add(skin([ring(0.98, EDGE + 0.1), ring(0.6, EDGE - 0.1), ring(0.05, EDGE - 0.1)]), lambert('#DFE3DC', both), true);
  add(skin([ring(0.97, EDGE + 0.2), ring(0.86, EDGE + 1.2), ring(0.6, EDGE + 1.9), ring(0.02, EDGE + 2.2)]), lambert('#A9CDBE', { ...both, emissive: '#1C2E28' }));
  group.add(tubes(Array.from({ length: 22 }, (_, i) => i * 3).filter((i) => i < 64).flatMap((i) => [[ring(0.97, EDGE + 0.25)[i], ring(0.86, EDGE + 1.25)[i]], [ring(0.86, EDGE + 1.25)[i], ring(0.6, EDGE + 1.95)[i]]]), 0.06, white));

  // Blue-grey columns that branch out like trees.
  const [stems, branches] = [[], []];
  const [rx, rz] = [0, 1].map((k) => (Math.max(...outline.map((p) => p[k])) - Math.min(...outline.map((p) => p[k]))) / 2);
  for (const [x, z] of [[-0.42, -0.5], [0.42, -0.5], [-0.46, 0.06], [0.46, 0.06], [-0.34, 0.58], [0.34, 0.58]]) {
    const at = V(x * rx, 0, z * rz);
    stems.push([at, at.clone().setY(HEAD)]);
    const tips = Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * 2 * Math.PI; return V(at.x + Math.cos(a) * 3.7, EDGE - 0.15, at.z + Math.sin(a) * 3.7); });
    tips.forEach((tip, k) => {
      const [from, half] = [at.clone().setY(HEAD), at.clone().setY(HEAD).lerp(tip, 0.52)];
      branches.push([from, tip], [half, half.clone().setY(EDGE - 0.15)], [half, half.clone().lerp(tips[(k + 1) % 8], 0.5).setY(EDGE - 0.15)]);
    });
  }
  group.add(tubes(stems, 0.52, lambert('#6F8296')), tubes(branches, 0.1, white));

  // The lift: a shaft of green glass that rises through the roof, with a door toward the square.
  const [w, h] = [2.1, 9.6];
  const glass = lambert('#9CC7B6', { ...both, transparent: true, opacity: 0.5, depthWrite: false });
  glass.userData.clear = 0.5;
  add(new THREE.BoxGeometry(2 * w, h, 2 * w).translate(0, h / 2, 0), glass);
  const bars = [];
  for (let y = 0; y <= h + 0.01; y += h / 5) for (const [a, b] of [[[-w, -w], [w, -w]], [[w, -w], [w, w]], [[w, w], [-w, w]], [[-w, w], [-w, -w]]]) bars.push([V(a[0], y, a[1]), V(b[0], y, b[1])]);
  for (const [x, z] of [[-w, -w], [w, -w], [w, w], [-w, w], [0, -w], [0, w], [-w, 0], [w, 0]]) bars.push([V(x, 0, z), V(x, h, z)]);
  group.add(tubes(bars, 0.055, lambert('#C9D4CE')));
  add(new THREE.BoxGeometry(2.3, 2.4, 2.1).translate(0, 4.4, 0), lambert('#5B6C74'));
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(1.9, 2.5, 0.25).translate(-0.3, 1.25, s * (w + 0.08)), lambert('#B9BEC0'));
    add(new THREE.BoxGeometry(1.2, 2.1, 0.29).translate(-0.3, 1.05, s * (w + 0.08)), lambert('#70797E'));
    add(new THREE.BoxGeometry(0.03, 2.1, 0.31).translate(-0.3, 1.05, s * (w + 0.08)), lambert('#D9DDDE'));
    add(new THREE.BoxGeometry(0.8, 2.5, 0.2).translate(1.4, 1.25, s * (w + 0.05)), lambert('#3E6EA6'));
  }
  // The stairs beside it stand in a white cage.
  const cage = [];
  for (let k = 0; k <= 7; k++) for (const x of [-4.6, -2.6]) cage.push([V(x, 0, -2 + k * 0.6), V(x, EDGE - 0.2, -2 + k * 0.6)]);
  for (const y of [0.1, 2, 4]) for (const x of [-4.6, -2.6]) cage.push([V(x, y, -2), V(x, y, 2.2)]);
  group.add(tubes(cage, 0.07, white));

  // The name stands on the roof toward the square, and toward the ground as well.
  const sign = lambert('#FFFFFF', { ...both, map: print(2048, 200, (c) => {
    c.fillStyle = '#D9DEE0';
    c.fillRect(0, 0, 2048, 200);
    c.fillStyle = 'rgba(120,132,142,.45)';
    for (let x = 0; x < 2048; x += 12) c.fillRect(x, 0, 2, 200);
    for (let y = 0; y < 200; y += 12) c.fillRect(0, y, 2048, 2);
    c.fillStyle = '#1C3472';
    c.font = '700 168px "IBM Plex Sans KR", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    [...'인천축구전용경기장'].forEach((ch, i) => c.fillText(ch, 2048 * ((i + 0.5) / 9), 108));
  }) });
  const arc = Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + (i / 24 - 0.5) * 1.4; return [Math.cos(a) * rx * 0.95, Math.sin(a) * rz * 0.95]; });
  const [position, uv, index] = [[], [], []];
  arc.forEach(([x, z], i) => { for (const y of [0, 1]) { position.push(x, EDGE + 0.55 + y * 1.75, z); uv.push(1 - i / 24, y); } if (i) index.push(i * 2 - 2, i * 2, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2 - 1); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  add(g, sign, true);
  group.position.set(cx, 0.3, cz);
  return group;
}
