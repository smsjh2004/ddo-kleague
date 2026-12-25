// Supporters' flags behind the goal and at the away end, swung in a figure of eight.
import * as THREE from './three.js';
import { bearer, dress } from './people.js';

const ROOM = 40;
const TILES = 8;
const HAND = [1, 0.3];

// Where the pole points at beat f, and how the cloth is dragged behind it.
const SWING = `attribute vec4 beat; uniform float time; uniform float up; uniform float gust;
vec3 poleAt(float f) { return normalize(vec3(sin(f) * 0.8, 1.0, 0.3 + 0.28 * sin(2.0 * f + 0.6))); }
vec3 dragAt(float f) { return vec3(-0.8 * cos(f) + gust, 0.0, -0.56 * cos(2.0 * f + 0.6)); }
float beatNow() { return time * beat.y + beat.x; }
`;
const CLOTH = `float f = beatNow();
  float tall = beat.z * 0.42;
  float reach = uv.x * beat.z * 0.64;
  vec3 spot = vec3(0.0, ${HAND[0].toFixed(2)}, ${HAND[1].toFixed(2)}) + poleAt(f) * (beat.z - tall * (1.0 - uv.y));
  vec3 drag = vec3(1.0, 0.0, 0.0);
  for (int i = 0; i < 7; i++) {
    float s = (float(i) + 0.5) / 7.0 * reach;
    drag = dragAt(f - s * 0.62);
    float pull = length(drag);
    drag = normalize(vec3(drag.x, -0.1 - 0.16 * s * (1.0 - min(pull, 1.0)), drag.z));
    spot += drag * reach / 7.0;
  }
  vec3 out1 = normalize(vec3(-drag.z, 0.0, drag.x));
  float wave = reach * 3.6 - time * beat.y * 4.6 + uv.y * 1.7 + beat.x;
  float deep = 0.1 * smoothstep(0.0, 0.7, reach);
  spot += out1 * sin(wave) * deep;
  spot = mix(vec3(0.0, ${HAND[0].toFixed(2)}, ${HAND[1].toFixed(2)}), spot, up);
  vec3 objectNormal = normalize(out1 - drag * cos(wave) * deep * 3.6);`;

// Plain team colours only: no club emblem and no real group's banner.
function cloths([home, away]) {
  const el = document.createElement('canvas');
  [el.width, el.height] = [256 * TILES, 168];
  const c = el.getContext('2d');
  const draw = [
    () => {},
    () => { c.fillStyle = '#FFFFFF'; c.fillRect(0, 56, 256, 56); },
    () => { c.fillStyle = '#15181E'; for (let i = 1; i < 6; i += 2) c.fillRect(0, i * 28, 256, 28); },
    () => {
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(52, 0); c.lineTo(256, 134); c.lineTo(256, 168); c.lineTo(204, 168); c.lineTo(0, 34);
      c.fill();
    },
    () => { c.fillStyle = '#FFFFFF'; for (let i = 0; i < 24; i++) if ((i + Math.floor(i / 6)) % 2) c.fillRect((i % 6) * 43, Math.floor(i / 6) * 42, 43, 42); },
  ];
  [[home, 0], [home, 1], [home, 2], [home, 3], [away, 0], [away, 1], [away, 3], [away, 4]].forEach(([tint, n], i) => {
    c.save();
    c.translate(i * 256, 0);
    c.beginPath();
    c.rect(0, 0, 256, 168);
    c.clip();
    c.fillStyle = tint;
    c.fillRect(0, 0, 256, 168);
    draw[n]();
    c.restore();
  });
  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// `ends` names the zones of the home and the away supporters, `usual` picks the seats that
// have a flag whoever looks.
export function buildFlags(scene, seats, kits, ends, usual) {
  const uniforms = { time: { value: 0 }, up: { value: 0 }, gust: { value: 0 } };
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const beat = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
  const make = (g, material) => {
    g.setAttribute('beat', beat);
    const mesh = new THREE.InstancedMesh(g, material, ROOM);
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  };
  const wire = (material, edit) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${SWING}`);
      edit(shader);
    };
    return material;
  };
  const cloth = wire(new THREE.MeshLambertMaterial({ map: cloths(kits), side: THREE.DoubleSide }), (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv = vec2((mix(0.01, 0.99, uv.x) + beat.w) / ${TILES}.0, uv.y);`)
      .replace('#include <beginnormal_vertex>', CLOTH)
      .replace('#include <begin_vertex>', 'vec3 transformed = spot;');
    // Thin cloth: the light behind it comes through.
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= 1.9;\n  reflectedLight.directDiffuse *= 1.25;');
  });
  const wood = wire(new THREE.MeshLambertMaterial({ color: '#D9DCE0' }), (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `vec3 way = poleAt(beatNow());
  vec3 transformed = vec3(position.x, ${HAND[0].toFixed(2)}, ${HAND[1].toFixed(2)} + position.z) + way * mix(-0.35, beat.z * max(up, 0.1), position.y);`);
  });
  const [shirt, skin] = bearer();
  // The hands go with the pole, and the body gives a little.
  const body = () => dress({
    uniforms,
    head: SWING,
    move: `vec3 way = poleAt(beatNow());
  float grip = smoothstep(0.02, 0.26, transformed.z) * step(0.86, transformed.y) * step(transformed.y, 1.45);
  transformed.xz += (way.xz / way.y - vec2(0.0, 0.3)) * (transformed.y - ${HAND[0].toFixed(2)}) * grip;
  transformed.x += way.x * 0.07 * transformed.y;`,
  });
  const meshes = [
    make(new THREE.PlaneGeometry(1, 1, 22, 5), cloth),
    make(new THREE.CylinderGeometry(0.013, 0.019, 1, 6).translate(0, 0.5, 0), wood),
    make(shirt, body()),
    make(skin, body()),
  ];

  const nearest = (zone, x, y, z) => {
    let best = null;
    let gap = 1.2;
    for (const s of seats) {
      if (s.zone !== zone) continue;
      const d = Math.hypot(s.x - x, s.y - y, s.z - z);
      if (d < gap) { gap = d; best = s; }
    }
    return best;
  };
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  const SKINS = ['#F0C4A4', '#E8B998', '#DDA582', '#F4CDB0'];
  let raised = false;
  return {
    get raised() { return raised; },
    raise(on) { raised = on; },
    // Seats whose people stand up with a flag. Whoever sits down behind them has some in
    // front, and an opened section has some of its own.
    place(viewer, section = []) {
      const list = [];
      const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      const take = (s, room) => { if (s && list.length < ROOM && !list.some((o) => far(o, s) < room)) list.push(s); };
      if (viewer && ends.includes(viewer.zone)) {
        const [sin, cos] = [Math.sin(viewer.ry), Math.cos(viewer.ry)];
        for (const [side, rows] of [[-1.5, 3], [1.9, 4], [-4.4, 2], [4.8, 2], [0.3, 6]]) {
          const ahead = rows * 0.83;
          take(nearest(viewer.zone, viewer.x + cos * side + sin * ahead, viewer.y - rows * 0.38, viewer.z - sin * side + cos * ahead), 1.4);
        }
      }
      [0.15, 0.4, 0.62, 0.88].forEach((k) => take(section[Math.floor(k * section.length)], 2.4));
      usual.forEach((s) => { if (!viewer || far(s, viewer) > 2.6) take(s, 2.4); });
      list.forEach((s, i) => {
        const away = s.zone === ends[1];
        // The same seat always gets the same flag.
        const k = Math.abs(s.x * 7.13 + s.z * 3.71 + s.line * 0.618) % 1;
        m.makeRotationY(s.ry).setPosition(s.x + Math.sin(s.ry) * 0.24, s.y, s.z + Math.cos(s.ry) * 0.24);
        meshes.forEach((mesh) => mesh.setMatrixAt(i, m));
        beat.setXYZW(i, k * 6.28, 2.5 - k * 0.7, 2.7 + ((k * 7) % 1) * 1.1, (away ? 4 : 0) + Math.floor(((k * 13) % 1) * 4));
        meshes[2].setColorAt(i, color.set(kits[Number(away)]).multiplyScalar(0.95));
        meshes[3].setColorAt(i, color.set(SKINS[i % 4]));
      });
      beat.needsUpdate = true;
      meshes.forEach((mesh) => {
        mesh.count = list.length;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      });
      return new Set(list);
    },
    step(dt, time, wind, still) {
      const up = uniforms.up;
      up.value = still ? Number(raised) : Math.max(0, Math.min(1, up.value + (raised ? dt : -dt) * 1.6));
      if (!still) uniforms.time.value = time;
      uniforms.gust.value = Math.min(wind * 0.09, 1.1);
      group.visible = up.value > 0;
    },
  };
}
