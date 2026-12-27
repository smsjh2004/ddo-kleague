// The floodlights: four banks that come on one after the other, the beams they
// throw through the night air, and the glare they leave in the eye.
import * as THREE from './three.js';
import { canvas } from './shape.js';

const { clamp, smoothstep } = THREE.MathUtils;

// How far each bank is on. They warm up one after the other as `flood` goes from 0 to 1,
// so the same hour always looks the same and a slider can run back and forth over it.
export function buildBanks() {
  const starts = [0, 0.2, 0.1, 0.3];
  const banks = [0, 0, 0, 0];
  return {
    banks,
    get mean() { return banks.reduce((a, b) => a + b, 0) / 4; },
    set(flood) { starts.forEach((s, i) => { banks[i] = smoothstep(flood, s, s + 0.7); }); },
  };
}

// Lamps that hang together.
function clustersOf(lamps) {
  const groups = [];
  lamps.forEach((l, i) => { if (!i || l.position.distanceTo(lamps[i - 1].position) > 5) groups.push([]); groups.at(-1).push(l); });
  return groups;
}

// Where a lamp points: across to its own part of the pitch.
const aimOf = ({ x, z }, turn = 0) => new THREE.Vector3(-x * 0.12, 0, clamp(z * 0.62 + turn, -48, 48));

// Several boxes as one shape: [width, height, depth, x, y, z].
function boxes(list) {
  const [position, normal] = [[], []];
  for (const [w, h, d, x, y, z] of list) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
    position.push(...g.attributes.position.array);
    normal.push(...g.attributes.normal.array);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
}

// The floodlights themselves: a housing with cooling fins on a bracket, a glass with rows of
// lenses, and the light around each, which is only seen from in front.
export function lampHeads(lamps) {
  const at = lamps.map((l) => new THREE.Matrix4().lookAt(aimOf(l.position), l.position, new THREE.Vector3(0, 1, 0)).setPosition(l.position));
  const fins = Array.from({ length: 7 }, (_, i) => [0.035, 0.56, 0.2, (i - 3) * 0.135, 0, -0.2]);
  const shell = [[1.02, 0.07, 0.26, 0, 0.345, 0], [1.02, 0.07, 0.26, 0, -0.345, 0], [0.07, 0.62, 0.26, 0.475, 0, 0], [0.07, 0.62, 0.26, -0.475, 0, 0], [1.02, 0.76, 0.04, 0, 0, -0.1]];
  const yoke = [[0.04, 0.5, 0.09, 0.54, 0.2, -0.05], [0.04, 0.5, 0.09, -0.54, 0.2, -0.05], [1.12, 0.05, 0.09, 0, 0.46, -0.05]];
  const housing = new THREE.InstancedMesh(boxes([...shell, ...fins, ...yoke]), new THREE.MeshLambertMaterial({ color: '#4A4F57' }), lamps.length);
  const lenses = canvas(192, 128, (c) => {
    c.fillStyle = '#6E747D';
    c.fillRect(0, 0, 192, 128);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 6; x++) {
        const [u, v] = [16 + x * 32, 16 + y * 32];
        const g = c.createRadialGradient(u, v, 0, u, v, 14);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.62, '#FFFFFF');
        g.addColorStop(1, '#8E959F');
        c.fillStyle = g;
        c.beginPath();
        c.arc(u, v, 14, 0, 7);
        c.fill();
      }
    }
  });
  const bulbs = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.88, 0.62).translate(0, 0, 0.09), new THREE.MeshBasicMaterial({ map: lenses, toneMapped: false }), lamps.length);
  at.forEach((m, i) => { housing.setMatrixAt(i, m); bulbs.setMatrixAt(i, m); });

  const halo = canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 0.85], [0.08, 0.5], [0.22, 0.2], [0.5, 0.05], [1, 0]].forEach(([k, a]) => g.addColorStop(k, `rgba(205,224,255,${a})`));
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  // Six thin rays, as a lens draws them.
  const star = canvas(256, 256, (c) => {
    c.translate(128, 128);
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      const long = i % 3 ? 88 : 124;
      const g = c.createLinearGradient(0, 0, long, 0);
      [[0, 0.8], [0.25, 0.28], [1, 0]].forEach(([k, a]) => g.addColorStop(k, `rgba(220,233,255,${a})`));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -1.8);
      c.lineTo(long, 0);
      c.lineTo(0, 1.8);
      c.fill();
    }
  });
  const spots = new THREE.BufferGeometry().setFromPoints(lamps.map((l) => l.position));
  spots.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(lamps.length * 3), 3));
  // The length of `aim` is a lamp's share of the brightness where many hang close together.
  spots.setAttribute('aim', new THREE.Float32BufferAttribute(clustersOf(lamps).flatMap((g) => g.flatMap((l) => aimOf(l.position).sub(l.position).setLength(Math.min(1, (8 / g.length) ** 1.6)).toArray())), 3));
  const lightOf = (map, size) => {
    const material = new THREE.PointsMaterial({ map, size, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `attribute vec3 aim;\n${shader.vertexShader}`
        .replace('#include <color_vertex>', `#include <color_vertex>
  vec3 way = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz;
  float front = smoothstep(-0.05, 0.85, dot(normalize(aim), normalize(way)));
  // From afar the lenses run together into one bright light.
  float afar = smoothstep(18.0, 85.0, length(way));
  vColor *= front * (1.0 + 1.5 * afar * length(aim));`)
        .replace('gl_PointSize = size;', 'gl_PointSize = size * (0.5 + 0.5 * front) * (1.0 + 0.45 * afar * length(aim));');
    };
    return material;
  };
  const glow = new THREE.Points(spots, lightOf(halo, 11));
  // Only some of the lamps draw rays; they share the colours of the rest.
  const few = spots.clone();
  Object.assign(few.attributes, spots.attributes);
  few.setIndex(clustersOf(lamps).flatMap((g) => g.filter((_, i) => i % 10 === 5 || g.length < 6).map((l) => lamps.indexOf(l))));
  const rays = new THREE.Points(few, lightOf(star, 26));
  glow.add(rays);
  bulbs.add(housing);
  return { bulbs, glow };
}

// Light that the lamps spill on the roof they hang from.
export function washRoof(material, lamps) {
  const spots = clustersOf(lamps).map((g) => {
    const p = g[0].position.clone().lerp(g.at(-1).position, 0.5);
    return new THREE.Vector4(p.x, p.y, p.z, g[0].bank);
  });
  const uniforms = { spots: { value: spots }, power: { value: new THREE.Vector4() } };
  const inner = Object.hasOwn(material, 'onBeforeCompile') ? material.onBeforeCompile : null;
  const key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey() : '';
  material.onBeforeCompile = (shader, renderer) => {
    inner?.(shader, renderer);
    shader.uniforms.lampSpots = uniforms.spots;
    shader.uniforms.lampPower = uniforms.power;
    shader.vertexShader = `varying vec3 vUnder;\n${shader.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n  vUnder = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `uniform vec4 lampSpots[${spots.length}]; uniform vec4 lampPower; varying vec3 vUnder;\n${shader.fragmentShader}`
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float spill = 0.0;
  for (int i = 0; i < ${spots.length}; i++) {
    vec4 s = lampSpots[i];
    float on = s.w < 0.5 ? lampPower.x : s.w < 1.5 ? lampPower.y : s.w < 2.5 ? lampPower.z : lampPower.w;
    vec3 d = (vUnder - s.xyz) * vec3(1.0, 1.0, 0.75);
    spill += on / (1.0 + dot(d, d) * 0.035);
  }
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.86, 0.93, 1.0) * spill;`);
  };
  material.customProgramCacheKey = () => `${key} wash ${spots.length}`;
  material.needsUpdate = true;
  return uniforms.power.value;
}

// Three soft cones per cluster of lamps, fanned over the pitch from the roof's edge.
export function buildBeams(lamps) {
  const [position, along, bank, round, index] = [[], [], [], [], []];
  const N = 20;
  for (const g of clustersOf(lamps)) {
    const [a, b] = [g[0].position, g.at(-1).position];
    const run = b.clone().sub(a).setY(0).normalize();
    for (const fan of [-1, 0, 1]) {
      const from = a.clone().lerp(b, 0.5 + fan * 0.32);
      const wide = Math.max(a.distanceTo(b) / 6, 0.6);
      const to = aimOf(from, fan * 17);
      const ahead = to.clone().sub(from).setY(0).normalize();
      const start = position.length / 3;
      for (const [mid, rx, rz, k] of [[from, wide, 0.5, 0], [to, wide + 8, 11, 1]]) {
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * 2 * Math.PI;
          const p = mid.clone().addScaledVector(run, Math.cos(t) * rx).addScaledVector(ahead, Math.sin(t) * rz);
          position.push(p.x, Math.max(p.y, 0.05), p.z);
          along.push(k);
          bank.push(g[0].bank);
          round.push(t + fan * 2);
        }
      }
      for (let i = 0; i < N; i++) { const [p, q] = [start + i, start + i + N + 1]; index.push(p, q, p + 1, p + 1, q, q + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  g.setAttribute('bank', new THREE.Float32BufferAttribute(bank, 1));
  g.setAttribute('round', new THREE.Float32BufferAttribute(round, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  const uniforms = { banks: { value: new THREE.Vector4() }, power: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float along; attribute float bank; attribute float round; uniform vec4 banks; varying float k; varying float on; varying float turn; varying vec3 n; varying vec3 eye;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  k = along;
  turn = round;
  on = bank < 0.5 ? banks.x : bank < 1.5 ? banks.y : bank < 2.5 ? banks.z : banks.w;
  n = normalMatrix * normal;
  eye = -p.xyz;
  gl_Position = projectionMatrix * p;
}`,
    // Dense at the lamp and thin at the grass, with faint streaks and no hard outline.
    fragmentShader: `uniform float power; varying float k; varying float on; varying float turn; varying vec3 n; varying vec3 eye;
void main() {
  float face = abs(dot(normalize(n), normalize(eye)));
  float streak = 0.8 + 0.12 * sin(turn * 5.0) + 0.08 * sin(turn * 13.0 + 1.0);
  gl_FragColor = vec4(vec3(0.78, 0.88, 1.0) * power * 0.62 * on * streak * face * face * pow(1.0 - k, 1.7), 1.0);
}`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, uniforms };
}

// The show for the players, as on a film of 2026: in a dim ground the floodlights light up in
// groups, one after the other, once round the roof in a second, each with a warm shaft in the
// haze. No group flashes more than once a second, so it stays well under what could harm
// people who are sensitive to flashes.
const LAP = 1;
const BACK = 1.2;
// The order runs from the west over the south and the east to the north.
function groupOf({ x, z }) {
  if (Math.abs(x) < 30) return z > 0 ? (x < 0 ? 3 : 4) : (x > 0 ? 8 : 9);
  const third = z < -9 ? 0 : z < 9 ? 1 : 2;
  return x < 0 ? third : 7 - third;
}
export function buildShow(lamps) {
  const group = new THREE.Group();
  const places = [];
  for (const l of lamps) if (places.every((p) => p.position.distanceTo(l.position) > 6)) places.push(l);
  const N = 18;
  const cone = new THREE.BufferGeometry();
  const [position, along, index] = [[], [], []];
  for (const [y, r] of [[0, 0.1], [1, 1]]) for (let i = 0; i <= N; i++) { const t = (i / N) * 2 * Math.PI; position.push(Math.cos(t) * r, y, Math.sin(t) * r); along.push(y); }
  for (let i = 0; i < N; i++) index.push(i, i + N + 1, i + 1, i + 1, i + N + 1, i + N + 2);
  cone.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  cone.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  cone.setIndex(index);
  cone.computeVertexNormals();
  const beams = new THREE.InstancedMesh(cone, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float along; varying float k; varying vec3 n; varying vec3 eye; varying vec3 tone;
void main() {
  mat3 m = mat3(instanceMatrix);
  vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  k = along;
  tone = instanceColor;
  // The cone is stretched, so its normals are turned by the shape without the stretch.
  n = normalMatrix * (m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))));
  eye = -p.xyz;
  gl_Position = projectionMatrix * p;
}`,
    fragmentShader: `varying float k; varying vec3 n; varying vec3 eye; varying vec3 tone;
void main() {
  float face = abs(dot(normalize(n), normalize(eye)));
  gl_FragColor = vec4(tone * face * face * pow(1.0 - k, 1.6), 1.0);
}`,
  }), places.length);
  const [m, q, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
  const WARM = new THREE.Color('#FFE2AE');
  const tone = new THREE.Color();
  places.forEach((l, i) => {
    // The shafts lose themselves in the air before they reach the grass.
    const way = aimOf(l.position).sub(l.position);
    const long = way.length() * 0.8;
    beams.setMatrixAt(i, m.compose(l.position, q.setFromUnitVectors(up, way.normalize()), new THREE.Vector3(long * 0.16, long, long * 0.16)));
    beams.setColorAt(i, tone.setScalar(0));
  });
  beams.frustumCulled = false;
  beams.renderOrder = 4;
  group.add(beams);
  group.visible = false;
  // One lamp for the ground itself: it goes round with the groups, so the grass and the stands
  // are brightest on the side that is lit.
  // The bundle has no PointLight of its own; the renderer only asks for these fields.
  const heart = Object.assign(new THREE.HemisphereLight('#FFF0CF', '#000000', 0), { isHemisphereLight: false, isPointLight: true, type: 'PointLight', distance: 0, decay: 1.3 });
  const middles = Array.from({ length: 10 }, (_, g) => {
    const those = lamps.filter((l) => groupOf(l.position) === g);
    return those.reduce((sum, l) => sum.add(l.position), new THREE.Vector3()).divideScalar(those.length || 1).multiply(new THREE.Vector3(0.92, 0.85, 0.92));
  });
  // `left` is how long it still goes on; it waits with the lights running until `go`.
  let on = false;
  let clock = 0;
  let left = Infinity;
  const ending = () => 1 - Math.min(1, Math.max(0, left / BACK));
  const run = (l) => {
    const since = ((clock / LAP - groupOf(l.position) / 10) % 1 + 1) % 1;
    return smoothstep(since, 0, 0.04) * (1 - smoothstep(since, 0.12, 0.42));
  };
  return {
    group,
    heart,
    // How bright one lamp is.
    lampAt: (l) => Math.max(run(l), smoothstep(ending(), l.bank * 0.12, 0.5 + l.bank * 0.12)),
    get on() { return on; },
    // How far the place is dark.
    get dim() { return on ? 1 - smoothstep(ending(), 0, 1) : 0; },
    start() { on = true; clock = 0; this.step(0); },
    go(seconds) { left = seconds; },
    // Whoever opens a stand wants to see it: all lamps come on.
    end() { left = Math.min(left, BACK); },
    // One step on; false once it is over.
    step(dt) {
      clock += dt;
      left -= dt;
      if (left <= 0) on = false;
      group.visible = on;
      const at = (((clock / LAP) * 10 - 0.9) % 10 + 10) % 10;
      heart.position.lerpVectors(middles[Math.floor(at)], middles[(Math.floor(at) + 1) % 10], at % 1);
      heart.intensity = on ? 170 * (1 - ending()) : 0;
      if (on) places.forEach((l, i) => beams.setColorAt(i, tone.copy(WARM).multiplyScalar(0.5 * run(l) * (1 - ending()))));
      beams.instanceColor.needsUpdate = true;
      return on;
    },
  };
}

// Glare: whatever is very bright in the finished picture spills over its edges.
export function buildGlare(renderer) {
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(quad);
  const flat = { vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', depthTest: false, depthWrite: false };
  const pick = new THREE.ShaderMaterial({
    ...flat,
    uniforms: { map: { value: null }, by: { value: new THREE.Vector2() }, white: { value: 0 } },
    // Lamps are white; only the neon may glow in colour, or every sign would.
    fragmentShader: `uniform sampler2D map; uniform vec2 by; uniform float white; varying vec2 at;
vec3 hot(vec2 p) { vec3 c = texture2D(map, p).rgb; return c * smoothstep(0.86, 1.0, mix(max(c.r, max(c.g, c.b)), min(c.r, min(c.g, c.b)), white)); }
void main() { gl_FragColor = vec4((hot(at + by) + hot(at - by) + hot(at + vec2(by.x, -by.y)) + hot(at - vec2(by.x, -by.y))) * 0.25, 1.0); }`,
  });
  const soften = new THREE.ShaderMaterial({
    ...flat,
    uniforms: { map: { value: null }, by: { value: new THREE.Vector2() } },
    fragmentShader: `uniform sampler2D map; uniform vec2 by; varying vec2 at;
void main() {
  vec4 c = texture2D(map, at) * 0.227;
  c += (texture2D(map, at + by * 1.385) + texture2D(map, at - by * 1.385)) * 0.316;
  c += (texture2D(map, at + by * 3.231) + texture2D(map, at - by * 3.231)) * 0.0705;
  gl_FragColor = c;
}`,
  });
  const lay = new THREE.ShaderMaterial({
    ...flat, transparent: true, blending: THREE.AdditiveBlending,
    uniforms: { near: { value: null }, wide: { value: null }, power: { value: 0 } },
    fragmentShader: 'uniform sampler2D near; uniform sampler2D wide; uniform float power; varying vec2 at; void main() { gl_FragColor = vec4((texture2D(near, at).rgb * 0.55 + texture2D(wide, at).rgb * 0.8) * power, 1.0); }',
  });
  let shot = null;
  let sheets = [];
  const run = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(stage, eye); };
  const pass = (material, map, to, x, y) => {
    material.uniforms.map.value = map;
    material.uniforms.by.value.set(x / to.width, y / to.height);
    run(material, to);
  };
  return (power, white) => {
    pick.uniforms.white.value = white;
    const { width, height } = renderer.domElement;
    if (!shot || shot.image.width !== width || shot.image.height !== height) {
      shot?.dispose();
      sheets.forEach((t) => t.dispose());
      shot = new THREE.FramebufferTexture(width, height);
      shot.minFilter = shot.magFilter = THREE.LinearFilter;
      sheets = [4, 4, 16, 16].map((n) => new THREE.WebGLRenderTarget(Math.ceil(width / n), Math.ceil(height / n), { depthBuffer: false }));
    }
    renderer.copyFramebufferToTexture(shot);
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    const [a, b, c, d] = sheets;
    pass(pick, shot, a, 0.3, 0.3);
    pass(soften, a.texture, b, 1, 0);
    pass(soften, b.texture, a, 0, 1);
    pass(soften, a.texture, d, 0.7, 0);
    pass(soften, d.texture, c, 0, 1);
    pass(soften, c.texture, d, 1.6, 0);
    pass(soften, d.texture, c, 0, 1.6);
    lay.uniforms.near.value = a.texture;
    lay.uniforms.wide.value = c.texture;
    lay.uniforms.power.value = power;
    run(lay, null);
    renderer.autoClear = clear;
  };
}

// Under floodlight the pitch is the brightest place, and the back rows the darkest.
// `a` and `b` are half the width and half the length of the line around the pitch.
export const poolOf = (a, b) => `float pool(vec2 p) { return mix(1.25, 0.5, smoothstep(0.62, 1.5, length(p / vec2(${a.toFixed(1)}, ${b.toFixed(1)})))); }`;
