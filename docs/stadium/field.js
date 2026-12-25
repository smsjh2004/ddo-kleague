// What stands on the pitch: the goals with their nets, the corner flags and the boards.
import { canvas, tubes } from './shape.js';
import * as THREE from './three.js';

const HALF = 52.5;
const [POST, BAR] = [3.72, 2.5];
const at = (x, y, z) => new THREE.Vector3(x, y, z);

function join(parts) {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) out.setAttribute(name, new THREE.Float32BufferAttribute(flat.flatMap((g) => [...g.attributes[name].array]), 3));
  return out;
}
const UP = at(0, 1, 0);
function rod(a, b, r, around = 14) {
  const dir = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, dir.length(), around);
  return g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize())).setPosition(a.clone().lerp(b, 0.5)));
}
// Posts and bars of both goals, in one piece.
export function goalFrame() {
  return join([-1, 1].flatMap((s) => {
    const z = s * HALF;
    return [
      ...[-1, 1].map((e) => rod(at(e * POST, 0, z), at(e * POST, BAR + 0.06, z), 0.06)),
      rod(at(-POST - 0.06, BAR, z), at(POST + 0.06, BAR, z), 0.06),
    ];
  }));
}
export const flagPoles = () => join([-1, 1].flatMap((x) => [-1, 1].map((z) => rod(at(x * 34, 0, z * HALF), at(x * 34, 1.55, z * HALF), 0.018, 8))));

// A square mesh, knotted where the cords cross.
function mesh() {
  const map = canvas(64, 64, (c) => {
    c.clearRect(0, 0, 64, 64);
    c.strokeStyle = 'rgba(255,255,255,.95)';
    c.lineWidth = 5;
    c.strokeRect(0, 0, 64, 64);
    c.fillStyle = '#fff';
    for (const [x, y] of [[0, 0], [64, 0], [0, 64], [64, 64]]) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}
// A piece of net between four corners, hanging down and out in the middle.
function cloth([a, b, c, d], sag, cells) {
  const [n, k] = [16, 10];
  const g = new THREE.PlaneGeometry(1, 1, n, k);
  const v = g.attributes.position;
  const uv = g.attributes.uv;
  const [p, q] = [at(0, 0, 0), at(0, 0, 0)];
  for (let i = 0; i < v.count; i++) {
    const [x, y] = [uv.getX(i), uv.getY(i)];
    p.lerpVectors(a, b, x);
    q.lerpVectors(d, c, x);
    p.lerp(q, 1 - y).addScaledVector(sag, Math.sin(x * Math.PI) ** 0.7 * Math.sin(y * Math.PI) ** 0.8);
    v.setXYZ(i, p.x, p.y, p.z);
    uv.setXY(i, x * cells[0], y * cells[1]);
  }
  g.computeVertexNormals();
  return g;
}
// The white lines, painted on a canvas scaled to metres with the centre spot at 0, 0.
export function markings(c) {
  c.strokeStyle = '#F4F7F2';
  c.lineWidth = 0.14;
  c.strokeRect(-34, -52.5, 68, 105);
  c.beginPath(); c.moveTo(-34, 0); c.lineTo(34, 0); c.stroke();
  c.beginPath(); c.arc(0, 0, 9.15, 0, 7); c.stroke();
  for (const s of [-1, 1]) {
    c.save();
    c.scale(1, s);
    c.strokeRect(-20.16, 36, 40.32, 16.5);
    c.strokeRect(-9.16, 47, 18.32, 5.5);
    c.beginPath(); c.arc(0, 41.5, 9.15, Math.PI + 0.643, 2 * Math.PI - 0.643); c.stroke();
    c.fillStyle = '#F4F7F2';
    c.beginPath(); c.arc(0, 41.5, 0.2, 0, 7); c.fill();
    c.restore();
  }
}

export function buildGoals() {
  const group = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.35 });
  const frame = new THREE.Mesh(goalFrame(), white);
  frame.castShadow = true;
  group.add(frame);
  const cord = new THREE.MeshLambertMaterial({ map: mesh(), transparent: true, side: THREE.DoubleSide, depthWrite: false, emissive: '#FFFFFF', emissiveIntensity: 0.08 });
  const [bars, ropes] = [[], []];
  for (const s of [-1, 1]) {
    const z = (d) => s * (HALF + d);
    // The net runs back level, then falls to a bar on the ground.
    const [deep, low] = [1.5, 2.1];
    const top = BAR - 0.02;
    const corner = (e) => ({ front: at(e * POST, top, z(0.03)), back: at(e * POST, top - 0.12, z(deep)), foot: at(e * POST, 0.05, z(low)), post: at(e * POST, 0.03, z(0.03)) });
    const [l, r] = [corner(-1), corner(1)];
    const pieces = [
      cloth([l.front, r.front, r.back, l.back], at(0, -0.16, 0), [62, 12]),
      cloth([l.back, r.back, r.foot, l.foot], at(0, -0.05, s * -0.14), [62, 20]),
      ...[l, r].map((c) => cloth([c.front, c.back, c.foot, c.post], at(Math.sign(c.front.x) * -0.07, 0, 0), [13, 20])),
    ];
    for (const g of pieces) { const m = new THREE.Mesh(g, cord); m.renderOrder = 2; group.add(m); }
    for (const c of [l, r]) {
      // The pole behind holds the corner of the net on a rope.
      const pole = at(c.front.x * 1.06, 0, z(low + 0.75));
      const tip = pole.clone().setY(2.45);
      bars.push([pole, tip]);
      ropes.push([tip, c.back], [c.foot, c.post], [c.back, c.foot]);
      bars.push([c.post.clone().setY(0.04), c.foot.clone().setY(0.04)]);
    }
    bars.push([l.foot.clone().setY(0.04), r.foot.clone().setY(0.04)]);
    ropes.push([l.back, r.back]);
  }
  const steel = tubes(bars, 0.032, white);
  steel.castShadow = true;
  group.add(steel, tubes(ropes, 0.011, new THREE.MeshLambertMaterial({ color: '#E9EDF2' })));
  return group;
}

// Four flags that ripple from the pole outwards.
export function buildCorners() {
  const group = new THREE.Group();
  const uniforms = { time: { value: 0 }, wind: { value: 0 } };
  const pole = new THREE.Mesh(flagPoles(), new THREE.MeshLambertMaterial({ color: '#F6F2DC' }));
  pole.castShadow = true;
  group.add(pole);
  const [w, h] = [0.46, 0.34];
  const cloth = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: canvas(92, 68, (c) => {
    c.fillStyle = '#F2C200';
    c.fillRect(0, 0, 92, 68);
    c.fillStyle = '#E4481F';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(92, 0);
    c.lineTo(0, 68);
    c.fill();
    c.fillStyle = 'rgba(0,0,0,.14)';
    c.fillRect(0, 0, 5, 68);
  }) });
  cloth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `uniform float time; uniform float wind;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
  float out_ = position.x / ${w.toFixed(2)};
  float pace = 5.0 + wind * 0.9;
  float phase = time * pace + modelMatrix[3].x + modelMatrix[3].z;
  transformed.z += sin(out_ * 7.0 - phase + position.y * 3.0) * 0.055 * out_ * (1.0 + min(wind, 8.0) * 0.06);
  transformed.y -= out_ * out_ * 0.13 / (1.0 + wind);
  transformed.x -= out_ * 0.03 * (1.0 + sin(phase * 0.5));`);
  };
  const flag = new THREE.PlaneGeometry(w, h, 14, 5).translate(w / 2, 0, 0);
  const flags = [];
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const m = new THREE.Mesh(flag, cloth);
      m.position.set(x * 34, 1.36, z * HALF);
      m.castShadow = true;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), pole.material);
      knob.position.set(x * 34, 1.56, z * HALF);
      group.add(m, knob);
      flags.push(m);
    }
  }
  return {
    group,
    step(time, wind) {
      uniforms.time.value = time;
      uniforms.wind.value = wind;
      flags.forEach((f, i) => { f.rotation.y = -0.35 + Math.sin(time * 0.7 + i * 0.4) * 0.3; });
    },
  };
}

// ---- Boards ----
const FACE = '"IBM Plex Sans KR", sans-serif';
export function ticket(c, x, y, h, paper, ink) {
  const w = h * 1.62;
  c.save();
  c.translate(x, y);
  c.rotate(-0.2);
  c.fillStyle = paper;
  c.beginPath();
  c.rect(-w / 2, -h / 2, w, h);
  c.fill();
  c.fillStyle = ink;
  for (const s of [-1, 1]) { c.beginPath(); c.arc((s * w) / 2, 0, h * 0.17, 0, 7); c.fill(); }
  c.strokeStyle = ink;
  c.lineWidth = h * 0.15;
  c.beginPath();
  c.moveTo(-h * 0.27, 0);
  c.lineTo(-h * 0.05, h * 0.17);
  c.lineTo(h * 0.3, -h * 0.24);
  c.stroke();
  c.restore();
}
// The strip all boards show: four adverts of 6 m each.
export function adverts() {
  const [w, h] = [4096, 152];
  const parts = [['#F26B21', '#FFFFFF', '또직관'], ['#FFFFFF', '#0B1F45', 'ddojik.com'], ['#0B1F45', '#FFFFFF', '또직관'], ['#FFFFFF', '#F26B21', 'ddojik.com']];
  const draw = (c) => {
    parts.forEach(([bg, ink, text], i) => {
      const [x, wide] = [(i * w) / 4, w / 4];
      c.fillStyle = bg;
      c.fillRect(x, 0, wide, h);
      const name = text === '또직관';
      // A slanted band at both ends of the coloured ones, a thin rule along the white ones.
      if (name) {
        c.fillStyle = 'rgba(255,255,255,.13)';
        for (const [from, to] of [[0, 90], [120, 150], [wide - 150, wide - 120], [wide - 90, wide]]) {
          c.beginPath();
          c.moveTo(x + Math.max(from, 0), h);
          c.lineTo(x + Math.min(from + 55, wide), 0);
          c.lineTo(x + Math.min(to + 55, wide), 0);
          c.lineTo(x + Math.min(to, wide), h);
          c.fill();
        }
      } else {
        c.fillStyle = ink;
        c.fillRect(x, h - 14, wide, 14);
      }
      c.fillStyle = ink;
      c.font = `700 ${name ? 104 : 92}px ${FACE}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, x + wide / 2 + (name ? 74 : 0), h / 2 + (name ? 6 : -4));
      if (name) ticket(c, x + wide / 2 - 170, h / 2, 74, ink, bg);
      // Joints between the panels.
      for (let k = 0; k < 3; k++) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + (k * wide) / 3, 0, 3, h); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x + (k * wide) / 3 + 3, 0, 2, h); }
    });
  };
  const map = canvas(w, h, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 16;
  // Once more when the typeface has arrived.
  document.fonts?.load(`700 92px ${FACE}`, '또직관 ddojik.com').then(() => { draw(map.image.getContext('2d')); map.needsUpdate = true; }, () => {});
  return map;
}
// A row of boards: printed face, aluminium edge, plain back on struts. `ry` turns the face.
export function buildBoards(rows, face, behind = '#7E8791') {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#C3C8CE', roughness: 0.45, metalness: 0.5 });
  const back = new THREE.MeshLambertMaterial({ color: behind });
  const [H, FOOT, THICK] = [0.9, 0.07, 0.07];
  for (const { x, z, ry, long, repeat } of rows) {
    const row = new THREE.Group();
    row.position.set(x, 0, z);
    row.rotation.y = ry;
    const print = new THREE.PlaneGeometry(long, H);
    const uv = print.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * repeat);
    const front = new THREE.Mesh(print, face);
    front.position.set(0, FOOT + H / 2, THICK / 2 + 0.006);
    const body = new THREE.Mesh(new THREE.BoxGeometry(long, H, THICK), back);
    body.position.y = FOOT + H / 2;
    body.castShadow = true;
    const edges = [
      [long + 0.06, 0.035, THICK + 0.03, 0, FOOT + H + 0.01], [long + 0.06, 0.035, THICK + 0.03, 0, FOOT - 0.01],
      [0.035, H + 0.05, THICK + 0.03, long / 2 + 0.015, FOOT + H / 2], [0.035, H + 0.05, THICK + 0.03, -long / 2 - 0.015, FOOT + H / 2],
    ].map(([w, h, d, px, py]) => new THREE.BoxGeometry(w, h, d).translate(px, py, 0));
    const struts = [];
    for (let k = 0; k <= long / 2; k++) {
      const px = -long / 2 + 0.05 + (k * (long - 0.1)) / Math.floor(long / 2);
      struts.push([at(px, FOOT + H - 0.12, -THICK / 2), at(px, 0.02, -0.62)], [at(px, 0.03, 0.05), at(px, 0.03, -0.66)], [at(px, FOOT, -THICK / 2 - 0.01), at(px, FOOT + H, -THICK / 2 - 0.01)]);
    }
    row.add(front, body, new THREE.Mesh(join(edges), metal), tubes(struts, 0.018, metal));
    group.add(row);
  }
  return group;
}
