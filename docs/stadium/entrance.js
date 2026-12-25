// Where the players come out: a tent in folds with cut corners and a plate with a name, after
// photos of each ground. Everything is in metres from the middle of the opening; +z points to
// the pitch.
import * as THREE from './three.js';
import { print } from './parts.js';

const FACE = '"IBM Plex Sans KR", sans-serif';
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, ...more });
// Half as wide as `w`, `h` high, with the upper corners cut off `cut` metres down.
const arch = (w, h, cut) => [[-w, 0], [-w, h - cut], [-w + cut * 1.15, h], [w - cut * 1.15, h], [w, h - cut], [w, 0]];
const shapeOf = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

function builder(group) {
  return (g, material, cast = false) => {
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
}
// Cloth between rings [z, outline]; every second strip is lighter, so the folds read.
function cloth(rings, light = 1.35, dark = 0.75) {
  const [points, shade] = [[], []];
  rings.slice(1).forEach(([z1, b], k) => {
    const [z0, a] = rings[k];
    for (let i = 1; i < a.length; i++) {
      const [p, q, r, s] = [[a[i - 1], z0], [b[i - 1], z1], [b[i], z1], [a[i], z0]].map(([[x, y], z]) => new THREE.Vector3(x, y, z));
      points.push(p, q, r, p, r, s);
      for (let n = 0; n < 18; n++) shade.push(k % 2 ? light : dark);
    }
  });
  const g = new THREE.BufferGeometry().setFromPoints(points);
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  return g;
}
// Printed plates keep some light of their own, as the roof shades them all day.
const lit = (map, glow = 0.3) => lambert('#FFFFFF', { map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: glow });
const folds = (z0, z1, pitch, ring, deep) => {
  const n = 2 * Math.round((z1 - z0) / pitch / 2);
  return Array.from({ length: n + 1 }, (_, k) => [z0 + ((z1 - z0) * k) / n, ring(k % 2 ? deep : 0)]);
};
// A flat front between two outlines, `thick` metres deep, its face at z.
function frame(outer, inner, z, thick) {
  const shape = shapeOf([...outer, ...[...inner].reverse()]);
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, z - thick);
}
const plate = (w, h, base, ink, text, size, more = () => {}) => print(w, h, (c) => {
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  more(c);
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${size}px ${FACE}`;
  text.forEach((line, i) => c.fillText(line, w / 2, h / 2 + (i - (text.length - 1) / 2) * size * 1.15 + size * 0.05, w * 0.94));
});

// 수원: a navy tent `long` metres over the track, its name on the front and words on both sides.
export function suwonEntrance(long) {
  const group = new THREE.Group();
  const add = builder(group);
  const [w, h, cut] = [2.15, 2.8, 0.62];
  const navy = lambert('#234199', { vertexColors: true, emissive: '#0C1A48' });
  add(cloth(folds(0.05, long - 0.3, 0.29, (d) => arch(w - d, h - 0.06 - d, cut), 0.17)), navy, true);
  const inner = arch(w - 0.27, h - 0.5, cut * 0.72);
  add(frame(arch(w + 0.06, h, cut), inner, long, 0.32), lambert('#1D3C94'), true);
  // A paler edge runs round the opening.
  add(frame(inner, arch(w - 0.32, h - 0.55, cut * 0.7), long + 0.02, 0.34), lambert('#3E63C4'));
  add(new THREE.PlaneGeometry(2.9, 0.29).translate(0, h - 0.25, long + 0.012), lit(plate(1450, 145, '#1D3C94', '#FFFFFF', ['SUWON SAMSUNG BLUEWINGS FC.'], 86)));
  const words = lit(plate(1024, 740, '#2450B8', '#FFFFFF', ['Home of', 'Football'], 205), 0.2);
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(2.7, 1.95).rotateY((s * Math.PI) / 2).translate(s * (w + 0.035), 1.05, long - 1.75), words, true);
  // Blue carpet inside, a red mat on the way out.
  add(new THREE.PlaneGeometry(2 * w - 0.5, long).rotateX(-Math.PI / 2).translate(0, 0.035, long / 2), lambert('#2B5FC2'));
  add(new THREE.PlaneGeometry(2 * w - 0.3, 0.8).rotateX(-Math.PI / 2).translate(0, 0.04, long + 0.2), new THREE.MeshLambertMaterial({ map: plate(1600, 320, '#B5202B', '#FFFFFF', ['SUWON SAMSUNG BLUEWINGS'], 92, (c) => { c.strokeStyle = '#E8ECF2'; c.lineWidth = 8; c.strokeRect(22, 22, 1556, 276); }) }));
  return group;
}

// 서울: a green hood under the first rows. The name stands on a plate set back in it, navy
// boards line the way behind.
export function seoulEntrance(deep) {
  const group = new THREE.Group();
  const add = builder(group);
  const [w, h, cut, out, set] = [2.75, 2.5, 0.5, 0.3, -0.95];
  const green = lambert('#2FA092', { vertexColors: true, emissive: '#0B3F38' });
  // The outside, and the pleats that narrow from the edge down to the plate.
  add(cloth(folds(-deep, out, 0.32, (d) => arch(w - d, h - d, cut), 0.07), 1.2, 0.8), green, true);
  const steps = 10;
  add(cloth(Array.from({ length: steps + 1 }, (_, k) => { const t = k / steps; return [out + (set - out) * t, arch(w - 0.08 - 0.3 * t - (k % 2) * 0.06, h - 0.08 - 0.16 * t - (k % 2) * 0.06, cut)]; }), 1.4, 0.7), green);
  add(frame(arch(w + 0.05, h + 0.05, cut), arch(w - 0.1, h - 0.1, cut), out + 0.03, 0.12), lambert('#5CC4B5', { emissive: '#14564D' }), true);
  const [iw, ih] = [w - 0.35, h - 0.22];
  const door = [[-iw + 0.12, 0], [-iw + 0.12, 1.84], [iw - 0.12, 1.84], [iw - 0.12, 0]];
  add(frame(arch(iw + 0.06, ih, cut), door, set, 0.08), lambert('#4DB8A9', { emissive: '#4DB8A9', emissiveIntensity: 0.45 }));
  add(new THREE.PlaneGeometry(3.9, 0.3).translate(0, 2.06, set + 0.012), lit(plate(1950, 150, '#4DB8A9', '#D23A1E', ['SEOUL WORLD CUP STADIUM'], 122), 0.45));
  const long = deep + set;
  const board = lit(plate(1024, 900, '#1B3A6B', '#FFFFFF', ['또직관'], 250), 0.2);
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(long, 1.84).rotateY((-s * Math.PI) / 2).translate(s * (iw - 0.13), 0.92, set - long / 2), board);
  add(new THREE.PlaneGeometry(2 * iw, long).rotateX(Math.PI / 2).translate(0, 1.85, set - long / 2), lambert('#20262D'));
  add(new THREE.PlaneGeometry(2 * iw, deep).rotateX(-Math.PI / 2).translate(0, 0.03, -deep / 2), lambert('#2F7F55'));
  // A low green step lies across the whole opening in the stand.
  add(new THREE.BoxGeometry(8.4, 0.16, 0.42).translate(0, 0.08, out + 0.3), lambert('#23786B'), true);
  return group;
}
