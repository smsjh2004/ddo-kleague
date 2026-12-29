// Sun, sky and weather. The sun stands where it really does over the stadium at the
// chosen month and hour.
import * as THREE from './three.js';

const { lerp, clamp, smoothstep, DEG2RAD } = THREE.MathUtils;

// Unit vector to the sun, on the 15th of the month, Korean time. `turn` is how far the
// pitch is turned from due north, anticlockwise seen from above, in degrees.
export function sunAt(month, hour, { lat, lon, turn: skew = 0 }) {
  const north = lat * DEG2RAD;
  const day = (month - 1) * 30.42 + 15;
  const b = ((day - 81) * 2 * Math.PI) / 365;
  const tilt = 23.44 * DEG2RAD * Math.sin(b);
  const clock = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const turn = (hour + clock / 60 - (135 - lon) / 15 - 12) * 15 * DEG2RAD;
  const sun = new THREE.Vector3(
    -Math.cos(tilt) * Math.sin(turn),
    Math.sin(north) * Math.sin(tilt) + Math.cos(north) * Math.cos(tilt) * Math.cos(turn),
    -(Math.cos(north) * Math.sin(tilt) - Math.sin(north) * Math.cos(tilt) * Math.cos(turn)),
  );
  return skew ? sun.applyAxisAngle(new THREE.Vector3(0, 1, 0), -skew * DEG2RAD) : sun;
}

// sun: share of sunlight left; grey: how far the sky turns to `tone`; fog per metre;
// fall: drops in the air; wind in m/s; wet and snow: what lies on open ground.
const CALM = { sun: 1, grey: 0, tone: '#A9B4C0', fog: 0, fall: 0, wind: 0, wet: 0, snow: 0, gloom: 0 };
export const WEATHER = {
  clear: CALM,
  cloud: { ...CALM, sun: 0.12, grey: 0.9, gloom: 0.15 },
  rain: { ...CALM, sun: 0.04, grey: 0.95, tone: '#8A96A3', fog: 0.0022, fall: 0.6, wind: 2, wet: 1, gloom: 0.4 },
  snow: { ...CALM, sun: 0.08, grey: 0.95, tone: '#C6CFD8', fog: 0.0028, fall: 1, wind: 1.2, snow: 1, gloom: 0.2, flakes: true },
  fog: { ...CALM, sun: 0.06, grey: 1, tone: '#C3CAD0', fog: 0.0078, wet: 0.3, gloom: 0.2 },
  thunder: { ...CALM, sun: 0, grey: 1, tone: '#56616F', fog: 0.003, fall: 1, wind: 5, wet: 1, gloom: 0.75, bolts: true },
  typhoon: { ...CALM, sun: 0, grey: 1, tone: '#6B7780', fog: 0.0045, fall: 1, wind: 17, wet: 1, gloom: 0.65 },
  dust: { ...CALM, sun: 0.3, grey: 0.95, tone: '#CDA86C', fog: 0.0052, wind: 3, gloom: 0.15 },
};

const SKY = [
  // height of the sun in degrees, sky above, sky at the horizon, light from the sky
  [-14, '#03060F', '#111A33', 0.5],
  [-6, '#101C40', '#4A4668', 0.6],
  [-1, '#31507F', '#E08A5C', 1.1],
  [6, '#5C8CC4', '#F0CDA8', 2.6],
  [18, '#4C8FDB', '#DCEBF7', 2.3],
  [35, '#4C8FDB', '#DCEBF7', 1.4],
];
const SUN = [[0, '#FF7A3C', 0], [4, '#FF9A58', 1.5], [12, '#FFCE97', 2.7], [28, '#FFF3DF', 3.4]];
const between = (rows, at) => {
  const i = clamp(rows.findIndex((r) => r[0] > at), -1, rows.length);
  if (i === 0) return [rows[0], rows[0], 0];
  if (i < 0) return [rows.at(-1), rows.at(-1), 0];
  return [rows[i - 1], rows[i], (at - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0])];
};
const tint = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
const MOON = new THREE.Vector3(-120, 190, 130).normalize();

export const STUDIO = {
  top: new THREE.Color('#F3F5F8'), low: new THREE.Color('#F3F5F8'), sun: new THREE.Color('#FFFFFF'), sky: new THREE.Color('#FFFFFF'), land: new THREE.Color('#AEB6C2'),
  power: 2.6, fill: 1.9, flood: 0, dark: 0, disc: 0, fog: 0, wet: 0, snow: 0, fall: 0, base: 0, from: MOON.clone(), ember: 0, west: new THREE.Vector3(-1, 0, 0),
};
export function lookAt(month, hour, name, place) {
  const w = WEATHER[name];
  const from = sunAt(month, hour, place);
  const high = Math.asin(from.y) / DEG2RAD;
  const dark = 1 - smoothstep(high, -9, 3);
  const [a, b, k] = between(SKY, high);
  const [c, d, j] = between(SUN, high);
  const tone = new THREE.Color(w.tone).multiplyScalar(lerp(1, 0.07, dark));
  // The lamps come up while the sun goes down, or for a very dark sky.
  const flood = Math.max(1 - smoothstep(high, -8, 5), smoothstep(w.gloom, 0.5, 0.65));
  return {
    top: tint(a[1], b[1], k).lerp(tone.clone().multiplyScalar(0.86), w.grey),
    low: tint(a[2], b[2], k).lerp(tone, w.grey),
    sun: high > -1 ? tint(c[1], d[1], j) : new THREE.Color('#8FA8D8'),
    power: Math.max(lerp(c[2], d[2], j) * w.sun, 0.1 * dark),
    sky: tint('#DDEBFF', '#A9BCE0', dark).lerp(tone, w.grey * 0.35 * (1 - dark)),
    land: tint('#8E9A7C', '#3B404B', dark),
    fill: lerp(a[3], b[3], k) + (1 - w.sun) * (1 - w.gloom) * 1.6 * (1 - dark),
    flood, dark, disc: w.sun * smoothstep(high, -3, 1),
    fog: w.fog, wet: w.wet, snow: w.snow, fall: w.fall, base: 1 - w.grey * 0.6,
    // How far the clouds glow from below, before and after sunset, and where the sun really is.
    ember: smoothstep(high, -11, -3) * (1 - smoothstep(high, 5, 15)) * (1 - w.grey),
    west: from.clone(),
    from: high > -1.5 ? from.setY(Math.max(from.y, 0.05)).normalize() : MOON.clone(),
  };
}
export function blend(a, b, k) {
  const out = {};
  for (const key of Object.keys(b)) out[key] = typeof b[key] === 'number' ? lerp(a[key], b[key], k) : a[key].clone().lerp(b[key], k);
  out.from.normalize();
  return out;
}

// A ground by the sea in the west has its evenings painted out: gold over the place where the
// sun went down, rose and violet above it, a band of pink over the blue shadow of the earth
// opposite, and thin clouds lit from below.
const DUSK = `uniform float ember; uniform vec3 west; uniform float night;
float spin(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float soft(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(spin(i), spin(i + vec2(1.0, 0.0)), f.x), mix(spin(i + vec2(0.0, 1.0)), spin(i + vec2(1.0, 1.0)), f.x), f.y);
}
float puffs(vec2 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { s += a * soft(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }
vec3 evening(vec3 c, vec3 n) {
  float h = max(n.y, 0.0);
  vec2 way = normalize(west.xz + vec2(1e-5));
  float to = dot(normalize(n.xz + vec2(1e-5)), way) * 0.5 + 0.5;
  float close = pow(to, 2.2);
  // Amber, deep coral, twilight purple.
  vec3 near = mix(vec3(1.0, 0.45, 0.06), vec3(1.0, 0.17, 0.09), smoothstep(0.01, 0.15, h));
  near = mix(near, vec3(0.80, 0.10, 0.20), smoothstep(0.12, 0.30, h));
  near = mix(near, vec3(0.30, 0.08, 0.40), smoothstep(0.26, 0.52, h));
  near = mix(near, vec3(0.075, 0.045, 0.27), smoothstep(0.46, 0.92, h));
  vec3 away = mix(vec3(0.17, 0.09, 0.38), vec3(0.80, 0.21, 0.27), smoothstep(0.01, 0.15, h));
  away = mix(away, vec3(0.32, 0.10, 0.42), smoothstep(0.14, 0.38, h));
  away = mix(away, vec3(0.075, 0.045, 0.27), smoothstep(0.36, 0.90, h));
  vec3 glow = mix(away, near, close);
  // A wide soft light round the place of the sun.
  glow += vec3(1.0, 0.62, 0.20) * pow(to, 26.0) * exp(-h * 7.0) * 0.75;
  glow += vec3(1.0, 0.30, 0.12) * pow(to, 7.0) * exp(-h * 3.0) * 0.34;
  // It darkens from above once the sun is well down.
  glow *= mix(1.0, 0.16, smoothstep(-0.03, -0.17, west.y) * mix(0.75, 1.0, h));
  c = mix(c, glow * 0.9, ember * 0.97);
  // The first stars, high up and away from the sun.
  vec2 grid = n.xz / (h + 0.45) * 95.0;
  float star = spin(floor(grid));
  float dot1 = smoothstep(0.17, 0.0, length(fract(grid) - 0.5)) * step(0.982, star);
  c += vec3(1.0, 0.93, 1.0) * dot1 * smoothstep(0.30, 0.62, h) * (0.35 + 0.65 * fract(star * 341.0)) * ember;
  // Long thin clouds, drawn out across the way to the sun.
  vec2 p = n.xz / (h + 0.16);
  p = vec2(dot(p, way) * 1.25, dot(p, vec2(-way.y, way.x)) * 0.62);
  float veil = puffs(p * 2.1 + 3.1 + 0.7 * puffs(p * 1.3)) + 0.16 * (puffs(vec2(p.x * 11.0, p.y * 3.4)) - 0.5);
  float body = smoothstep(0.44, 0.72, veil) * smoothstep(0.015, 0.09, n.y) * (1.0 - 0.45 * smoothstep(0.55, 1.0, h));
  float edge = smoothstep(0.46, 0.60, veil) - smoothstep(0.62, 0.80, veil);
  vec3 lit = mix(vec3(0.95, 0.27, 0.27), vec3(1.0, 0.34, 0.10), close) + mix(vec3(0.26, 0.15, 0.14), vec3(0.50, 0.34, 0.08), close) * edge;
  lit = mix(lit, vec3(0.72, 0.20, 0.42), smoothstep(0.34, 0.80, h) * 0.75);
  vec3 dim = mix(vec3(0.24, 0.10, 0.40), vec3(0.50, 0.09, 0.22), close);
  vec3 cloud = mix(lit, dim, smoothstep(0.58, 0.86, veil)) * mix(1.0, 0.20, smoothstep(-0.03, -0.17, west.y));
  vec3 plain = mix(vec3(0.92, 0.95, 0.98), vec3(0.03, 0.04, 0.08), night);
  return mix(c, mix(plain, cloud, smoothstep(0.0, 0.5, ember)), body * mix(0.34, 0.86, ember) * (1.0 - 0.7 * night * (1.0 - ember)));
}
`;
export function buildSky(scene, far = 1500, dusk = false) {
  const uniforms = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, warm: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, disc: { value: 0 }, base: { value: 0 }, ember: { value: 0 }, west: { value: new THREE.Vector3(-1, 0, 0) }, night: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(far, dusk ? 48 : 24, dusk ? 32 : 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 low; uniform vec3 warm; uniform vec3 dir; uniform float disc; uniform float base; varying vec3 v;
${dusk ? DUSK : ''}void main() {
  vec3 n = normalize(v);
  float near = max(dot(n, dir), 0.0);
  vec3 c = mix(low, top, smoothstep(-0.02, 0.55, n.y));
${dusk ? '  c = evening(c, n);\n' : ''}  c = mix(c, dot(c, vec3(0.3, 0.6, 0.1)) * ${dusk ? 'mix(vec3(0.5, 0.58, 0.68), vec3(0.86, 0.56, 0.62), ember)' : 'vec3(0.5, 0.58, 0.68)'}, base * smoothstep(0.0, -0.2, n.y));
  c += warm * disc * (pow(near, 12.0) * 0.16 + pow(near, 220.0) * 0.5);
  gl_FragColor = vec4(mix(c, vec3(1.0, 0.97, 0.9), disc * ${dusk ? 'smoothstep(mix(0.99955, 0.9983, ember), mix(0.9998, 0.9989, ember), near)' : 'smoothstep(0.99955, 0.9998, near)'}), 1.0);
#include <colorspace_fragment>
}`,
  }));
  scene.add(mesh);
  return { mesh, uniforms, far };
}

// What the open sky reaches: the height of the roof over every spot, seen from above.
const HALF = 170;
export function roofPlan(renderer, roof, size) {
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const eye = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 1, 400);
  eye.position.set(0, 200, 0);
  eye.up.set(0, 0, -1);
  eye.lookAt(0, 0, 0);
  const plan = new THREE.Scene();
  plan.overrideMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying float y; void main() { vec4 p = modelMatrix * vec4(position, 1.0); y = p.y; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: 'varying float y; void main() { gl_FragColor = vec4(y, 0.0, 0.0, 1.0); }',
  });
  const home = roof.map((m) => m.parent);
  plan.add(...roof);
  const clear = renderer.getClearColor(new THREE.Color());
  const alpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(target);
  renderer.render(plan, eye);
  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);
  roof.forEach((m, i) => home[i].add(m));
  return target.texture;
}
const OPEN = `uniform sampler2D plan;
float roofOver(vec3 p) { return texture2D(plan, vec2(p.x, -p.z) / ${(2 * HALF).toFixed(1)} + 0.5).r; }
`;

// Rain darkens and snow whitens every surface that faces an open sky.
export function weatherproof(roots, shared, pool) {
  const seen = new Set();
  const wrap = (inner) => function weathered(shader) {
    inner?.(shader);
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = `varying vec3 vOpen; varying float vFacing;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
  mat4 toWorld = modelMatrix;
  #ifdef USE_INSTANCING
    toWorld = modelMatrix * instanceMatrix;
  #endif
  vOpen = (toWorld * vec4(transformed, 1.0)).xyz;
  vFacing = normalize(mat3(toWorld) * normal).y;`);
    shader.fragmentShader = `uniform float wet; uniform float snow; uniform float night; ${pool}
varying vec3 vOpen; varying float vFacing;\n${OPEN}${shader.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= mix(1.0, pool(vOpen.xz), night);
  if (wet + snow > 0.0) {
    float open = step(roofOver(vOpen) - 2.0, vOpen.y) * smoothstep(0.35, 0.8, abs(vFacing));
    float pitch = step(abs(vOpen.x), 36.0) * step(abs(vOpen.z), 55.0);
    diffuseColor.rgb *= 1.0 - 0.38 * wet * open;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.95), snow * open * mix(0.82, 0.4, pitch));
  }`);
  };
  roots.forEach((root) => root.traverse((o) => {
    for (const m of [o.material].flat()) {
      // People shake it off.
      if (!m || seen.has(m) || o.geometry.attributes.mood || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial)) continue;
      seen.add(m);
      const inner = Object.hasOwn(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
      m.onBeforeCompile = wrap(inner);
      m.customProgramCacheKey = () => `weather ${inner ?? ''}`;
    }
  }));
}

// Drops and flakes fill a box that travels with the viewer; none fall under a roof.
export function buildFall(scene, plan, few) {
  const BOX = new THREE.Vector3(64, 42, 64);
  const NEAR = new THREE.Vector3(42, 30, 42);
  const uniforms = { box: { value: BOX }, eye: { value: new THREE.Vector3() }, drift: { value: new THREE.Vector3() }, lean: { value: new THREE.Vector3() }, tone: { value: new THREE.Color() }, share: { value: 0 }, px: { value: 1 }, time: { value: 0 }, plan: { value: plan } };
  const spot = (n, twice) => {
    const [p, e] = [[], []];
    for (let i = 0; i < n; i++) {
      const v = [Math.random(), Math.random(), Math.random()];
      const id = Math.random();
      p.push(...v);
      e.push(0, id);
      if (twice) { p.push(...v); e.push(1, id); }
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('end', new THREE.Float32BufferAttribute(e, 2));
  };
  const place = `attribute vec2 end; uniform vec3 box; uniform vec3 eye; uniform vec3 drift; uniform float share; uniform float time; varying float a;
${OPEN}vec3 where() { return mod(position * box + drift - eye, box) - box * 0.5 + eye; }
float edge(vec3 p) { return 1.0 - smoothstep(0.36, 0.5, distance(p, eye) / box.x); }
float shown(vec3 p) { return step(end.y, share) * step(roofOver(p), p.y) * step(0.0, p.y); }
`;
  const material = (vertex, fragment) => new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: place + vertex, fragmentShader: `uniform vec3 tone; varying float a;\n${fragment}` });
  const rain = new THREE.LineSegments(spot(few ? 4500 : 11000, true), material(`uniform vec3 lean;
void main() {
  vec3 p = where();
  float far = -(viewMatrix * vec4(p, 1.0)).z;
  a = shown(p) * edge(p) * smoothstep(1.0, 4.0, far) * mix(0.42, 0.12, end.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(p - lean * end.x, 1.0);
}`, 'void main() { if (a < 0.01) discard; gl_FragColor = vec4(tone, a);\n#include <colorspace_fragment>\n}'));
  const snow = new THREE.Points(spot(few ? 5000 : 12000, false), material(`uniform float px;
void main() {
  vec3 p = where();
  p.xz += vec2(sin(time * 0.9 + end.y * 40.0), cos(time * 0.7 + end.y * 60.0)) * 0.5;
  vec4 q = viewMatrix * vec4(p, 1.0);
  float far = -q.z;
  a = shown(p) * edge(p) * smoothstep(0.6, 2.0, far) * 0.95;
  gl_PointSize = clamp(px * (0.05 + 0.06 * fract(end.y * 17.0)) / max(far, 0.1), 1.5, 26.0);
  gl_Position = projectionMatrix * q;
}`, 'void main() { float d = length(gl_PointCoord - 0.5); if (a < 0.01 || d > 0.5) discard; gl_FragColor = vec4(tone, a * smoothstep(0.5, 0.2, d));\n#include <colorspace_fragment>\n}'));
  for (const m of [rain, snow]) { m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m); }

  // One jagged bolt, drawn anew for each strike.
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#F4F2FF', side: THREE.DoubleSide, toneMapped: false, fog: false }));
  bolt.frustumCulled = false;
  bolt.visible = false;
  scene.add(bolt);
  function strike(camera) {
    const ahead = camera.getWorldDirection(new THREE.Vector3());
    const yaw = Math.atan2(ahead.x, ahead.z) + (Math.random() - 0.5) * 0.9;
    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const p = [];
    const draw = (x, y, low, wide) => {
      while (y > low) {
        const nx = x + (Math.random() - 0.5) * 34;
        const ny = y - 10 - Math.random() * 16;
        for (const [q, h, s] of [[x, y, -1], [x, y, 1], [nx, ny, -1], [nx, ny, -1], [x, y, 1], [nx, ny, 1]]) p.push(side.x * (q + s * wide), h, side.z * (q + s * wide));
        if (wide > 0.8 && Math.random() < 0.22) draw(nx, ny, ny - 70, 0.45);
        [x, y] = [nx, ny];
      }
    };
    draw(0, 330, 20, 1.1);
    bolt.geometry.dispose();
    bolt.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    bolt.position.set(camera.position.x + Math.sin(yaw) * 620, 0, camera.position.z + Math.cos(yaw) * 620);
  }

  let wait = 1.5;
  let flash = 0;
  const speed = new THREE.Vector3();
  return {
    // Returns how bright the lightning is right now.
    step(dt, time, camera, weather, look, still) {
      const flakes = Boolean(weather.flakes);
      const on = look.fall > 0.01 && weather.fall > 0;
      rain.visible = on && !flakes && !still;
      snow.visible = on && flakes;
      speed.set(weather.wind, flakes ? -1.7 : -21, weather.wind * 0.35);
      if (!still) uniforms.drift.value.addScaledVector(speed, dt);
      for (const k of ['x', 'y', 'z']) uniforms.drift.value[k] %= BOX[k] * NEAR[k];
      uniforms.box.value = flakes ? NEAR : BOX;
      uniforms.lean.value.copy(speed).multiplyScalar(-0.036);
      uniforms.eye.value.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(16));
      uniforms.share.value = look.fall;
      uniforms.time.value = still ? 0 : time;
      uniforms.px.value = innerHeight * devicePixelRatio;
      uniforms.tone.value.set(flakes ? '#FFFFFF' : '#D5E2F0').multiplyScalar(lerp(1, 0.62, look.dark));
      // Rare, slow flashes: never more than one in two seconds, none with reduced motion.
      if (weather.bolts && !still) {
        wait -= dt;
        if (wait < 0) { strike(camera); flash = 1; wait = 3.5 + Math.random() * 5; }
      } else wait = 1.5;
      flash = Math.max(0, flash - dt * 2.2);
      bolt.visible = flash > 0.45;
      return flash;
    },
  };
}

// Which way rain or snow comes from, to test whether a seat gets any.
export const fallFrom = (w) => new THREE.Vector3(-w.wind, w.flakes ? 1.7 + 4 : 21, -w.wind * 0.35).normalize();
