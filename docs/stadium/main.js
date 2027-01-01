// The page itself: camera, filter, addresses and cards. A stadium's own site.js calls `open`
// with its numbers and its model.
import * as THREE from './three.js';
import { buildFlags } from './flags.js';
import { buildNeon } from './neon.js';
import { bake, compileSeen, compileShadows, sightLine } from './lean.js';
import { buildBanks, buildBeams, buildGlare, buildShow, washRoof } from './lights.js';
import { buildMatch } from './match.js';
import { tall, typeface } from './shape.js';
import { blend, buildFall, buildSky, fallFrom, lookAt, roofPlan, STUDIO, sunAt as sunOver, WEATHER, weatherproof } from './sky.js';

const $ = (id) => document.getElementById(id);
const { lerp, clamp } = THREE.MathUtils;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600 || navigator.maxTouchPoints > 1;

export function open(site) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, stencil: true, powerPreference: 'high-performance' });
  } catch {
    $('fail').hidden = false;
    $('loading').hidden = true;
  }
  // The tap on another stadium is answered at once, before its page arrives.
  document.querySelectorAll('#pick a').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      $('pick').open = false;
      document.body.classList.add('leaving');
    });
  });
  // Coming back, the browser may show this page just as it was left.
  addEventListener('pageshow', () => document.body.classList.remove('leaving'));
  if (renderer) requestAnimationFrame(() => setTimeout(() => start(renderer, site)));
}

const debug = new URLSearchParams(location.search).has('debug');

function start(renderer, site) {
  const { average: AVERAGE, kits: KITS, zones: ZONES, priceOf } = site;
  const [HOME_END, AWAY_END] = site.ends;
  const sunAt = (month, hour) => sunOver(month, hour, site.place);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const bright = renderer.toneMappingExposure;
  renderer.localClippingEnabled = true;
  // A phone may take the graphics card away from a page left in the background.
  renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
  // Asking after errors makes the page wait for the graphics card, once for every program.
  renderer.debug.checkShaderErrors = debug;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.12, 2600);
  const model = site.build(small);
  scene.add(model.root, model.outside, model.names.sheet);
  // Whatever throws a shadow also stands in the way of the sun and the rain.
  const walls = [...model.covers];
  model.root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.castShadow) walls.push(o); });
  model.root.updateMatrixWorld(true);
  bake(model.root, new Set([model.roof, model.board.group, model.names, model.corners.group, ...model.stands, ...model.covers, ...model.flags, ...model.fans.meshes, ...model.skin, ...model.lit, model.led, model.glazed]));

  // The first shot shows the building alone; the land around it grows in as the camera dives.
  const land = [];
  model.outside.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.userData.day = o.material.color.clone(); land.push(o.material); } });
  model.skin.forEach((m) => { m.userData.day = m.color.clone(); });
  const showLand = (k) => {
    model.outside.visible = k > 0.001;
    // Nets and the like stay partly clear.
    land.forEach((m) => { m.userData.shown = k; m.opacity = k * (m.userData.clear ?? 1); m.transparent = m.opacity < 1 || Boolean(m.userData.fades); });
  };

  // Clear things with two sides are drawn once. Drawn twice, back and front, each would have
  // its material worked out anew on every frame.
  scene.traverse((o) => [o.material].flat().forEach((m) => { if (m) m.forceSinglePass = true; }));

  // ---- Sky and light: one look blends into the next. ----
  const sky = buildSky(scene, site.sky, site.dusk);
  scene.fog = new THREE.FogExp2('#fff', 0);
  const plan = { value: roofPlan(renderer, model.covers, small ? 512 : 1024) };
  const ground = { plan, wet: { value: 0 }, snow: { value: 0 }, night: model.fans.uniforms.night };
  weatherproof([model.root, model.outside], ground, site.pool);
  const fall = buildFall(scene, plan.value, small);
  const sun = new THREE.DirectionalLight('#fff', 1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1536 : 2048);
  Object.assign(sun.shadow.camera, site.shadow.box);
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.4;
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1);
  const floods = site.floods.map((spot) => {
    const light = new THREE.DirectionalLight('#EEF4FF', 0);
    light.position.set(...spot);
    return light;
  });
  sun.target.position.set(...site.shadow.target);
  scene.add(sun, sun.target, hemi, ...floods);
  const teams = buildMatch(scene, KITS, floods);

  // The middle of the evening glow in a month, to the ten minutes of the slider.
  const sunset = (month) => { let h = 16; while (sunAt(month, h).y > 0.012) h += 1 / 6; return Math.round(h * 6) / 6; };
  const now = { month: 10, hour: site.dusk ? sunset(10) : 19.5, weather: 'clear', crowd: AVERAGE };
  // `look` runs after `to`: `left` is how much of the way remains, `speed` picks up to `rate`.
  const turn = { to: STUDIO, left: 0, speed: 0, rate: 1 };
  // A ground with a light show is dark from the first picture on, one with a sunset red.
  let look = site.show || site.dusk ? lookAt(now.month, now.hour, now.weather, site.place) : STUDIO;
  let flash = 0;
  const GLOW = ['#EA7258', '#FFAA8C', '#7A4A86', '#FF6A2E'].map((c) => new THREE.Color(c));
  function applyLight() {
    const { uniforms } = sky;
    uniforms.top.value.copy(look.top);
    uniforms.low.value.copy(look.low);
    uniforms.warm.value.copy(look.sun);
    uniforms.dir.value.copy(look.from);
    uniforms.disc.value = look.disc;
    uniforms.base.value = look.base;
    uniforms.ember.value = look.ember;
    uniforms.west.value.copy(look.west);
    uniforms.night.value = look.dark;
    scene.fog.color.copy(look.low);
    scene.fog.density = look.fog;
    ground.wet.value = look.wet;
    ground.snow.value = look.snow;
    sun.color.copy(look.sun);
    hemi.color.copy(look.sky);
    hemi.groundColor.copy(look.land);
    sun.intensity = look.power;
    // The red sky lights the place as well.
    if (site.dusk) {
      scene.fog.color.lerp(GLOW[0], look.ember * 0.72);
      // Far roofs and towers fade into it.
      scene.fog.density += look.ember * 0.0009;
      hemi.color.lerp(GLOW[1], look.ember * 0.6);
      hemi.groundColor.lerp(GLOW[2], look.ember * 0.45);
      sun.color.lerp(GLOW[3], look.ember * 0.62);
    }
    sun.position.copy(look.from).multiplyScalar(320).add(sun.target.position);
    // The floodlights are only for the ground; the land outside stays dark.
    const { dark } = look;
    land.forEach((m) => m.color.copy(m.userData.day).multiplyScalar(m.toneMapped ? 1 - 0.82 * dark : 0.6 + 0.4 * dark));
    model.skin.forEach((m) => m.color.copy(m.userData.day).multiplyScalar(1 - 0.8 * dark));
    model.lit.forEach((m) => { m.emissiveIntensity = 0.2 + 0.4 * dark; });
    model.night?.(dark);
    if (!lightShow?.on) lamps.set(look.flood);
    applyLamps();
    if (cast.distanceTo(look.from) > 1e-4) { cast.copy(look.from); sun.shadow.needsUpdate = true; }
  }
  // What the lamps do to the place; called on its own when lightning strikes.
  const cast = new THREE.Vector3();
  const lamps = buildBanks();
  const beams = buildBeams(model.lamps);
  model.roof.add(beams.mesh);
  const wash = washRoof(model.covers[1].material, model.lamps);
  let beaming = false;
  // Some grounds greet their players with a light show.
  const lightShow = site.show && !still && buildShow(model.lamps);
  if (lightShow) scene.add(lightShow.group, lightShow.heart);
  const cut = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e4);
  model.roof.traverse((o) => { if (o.material && !o.material.isShaderMaterial) o.material.clippingPlanes = [cut]; });
  const tint = new THREE.Color();
  const LAMP = new THREE.Color('#FFF0D2');
  function applyLamps() {
    const { dark } = look;
    const gone = lightShow?.dim ?? 0;
    // During the show the lamps light up in groups; a few of them already light their part well.
    if (lightShow?.on) {
      const sum = [[0, 0], [0, 0], [0, 0], [0, 0]];
      model.lamps.forEach((l) => { sum[l.bank][0] += lightShow.lampAt(l); sum[l.bank][1] += 1; });
      sum.forEach(([light, n], i) => { lamps.banks[i] = Math.min(1, (light / n) * (1 + 0.4 * gone)); });
    }
    const on = lamps.mean;
    const strong = lerp(0.75, 1, dark);
    floods.forEach((f, i) => { f.color.set('#EEF4FF').lerp(LAMP, gone); f.intensity = lamps.banks[i] * lerp(0.7, 1.28, dark) * strong; });
    // Until they are lit, a dark stadium really is dark.
    hemi.intensity = look.fill * (1 - dark * (0.55 - 0.3 * Math.min(on, 1))) * (1 - 0.5 * gone) * (site.dusk ? 1 + 0.55 * look.ember : 1) + flash * 1.6;
    ground.night.value = dark * Math.min(on, 1);
    beams.uniforms.banks.value.fromArray(lamps.banks);
    beams.uniforms.power.value = dark * (0.1 + 0.12 * (look.wet + look.snow) + 6 * look.fog);
    wash.fromArray(lamps.banks).multiplyScalar(0.55 * dark);
    beaming = beams.uniforms.power.value * on > 0.002;
    model.lamps.forEach((l, i) => {
      const k = lightShow?.on ? lightShow.lampAt(l) : lamps.banks[l.bank];
      // They come on yellowish and turn white.
      const warm = 1.6 * k * (1 - k);
      model.bulbs.setColorAt(i, tint.setRGB(1, 1 - 0.35 * warm, 1 - 0.8 * warm).multiplyScalar(lerp(0.34, 1, k)));
      model.glow.geometry.attributes.color.setXYZ(i, ...[1, 1 - 0.35 * warm, 1 - 0.8 * warm].map((c) => c * k * strong * (0.25 + 0.75 * dark)));
    });
    model.bulbs.instanceColor.needsUpdate = model.glow.geometry.attributes.color.needsUpdate = true;
    model.glow.visible = on > 0.01;
    model.led.emissiveIntensity = 0.3 * dark * (1 + 0.8 * gone);
    model.glazed.emissiveIntensity = 0.7 * dark * (1 - 0.6 * gone);
    model.covers[1].material.emissive.set('#8FA3BD');
    model.covers[1].material.emissiveIntensity = 0.13 * dark * on;
  }
  function setLook(seconds) {
    Object.assign(turn, { to: lookAt(now.month, now.hour, now.weather, site.place), left: 1, rate: 3 / seconds });
    if (still) follow(1);
  }
  function follow(dt) {
    turn.speed += (turn.rate - turn.speed) * (1 - Math.exp(-dt * 8));
    const k = still ? 1 : 1 - Math.exp(-dt * turn.speed);
    turn.left *= 1 - k;
    if (turn.left < 0.003) Object.assign(turn, { left: 0, speed: 0 });
    look = turn.left ? blend(look, turn.to, k) : turn.to;
    applyLight();
  }

  function playShow(dt) {
    if (!lightShow.step(dt)) lamps.set(look.flood);
    applyLamps();
    // The rooms in the building are dimmed with the rest.
    model.night?.(look.dark * (1 - 0.6 * lightShow.dim));
  }

  // ---- Filter: hour, month, weather and crowd. ----
  const clock = (h) => {
    const [hour, minute] = [Math.floor(h + 1e-6), Math.round((h % 1) * 60)];
    return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${String(minute).padStart(2, '0')}`;
  };
  function showFilter() {
    $('hour').value = Math.round(now.hour * 6);
    $('month').value = now.month;
    $('crowd').value = now.crowd;
    $('crowdNow').textContent = `${now.crowd.toLocaleString()}명`;
    $('crowd').setAttribute('aria-valuetext', $('crowdNow').textContent);
    $('average').setAttribute('aria-pressed', String(now.crowd === AVERAGE));
    $('hourNow').textContent = clock(now.hour);
    $('monthNow').textContent = `${now.month}월`;
    $('hour').setAttribute('aria-valuetext', clock(now.hour));
    $('month').setAttribute('aria-valuetext', `${now.month}월`);
    document.querySelectorAll('[data-hour]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.hour) === now.hour)));
    const day = sunAt(now.month, now.hour).y > 0;
    const red = Boolean($('dusk')) && Math.abs(now.hour - sunset(now.month)) < 0.3;
    $('dusk')?.setAttribute('aria-pressed', String(red));
    $('day').setAttribute('aria-pressed', String(day && !red));
    $('night').setAttribute('aria-pressed', String(!day && !red));
    document.querySelectorAll('[data-weather]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.weather === now.weather)));
  }
  function change(part, seconds) {
    Object.assign(now, part);
    setLook(seconds);
    showFilter();
    if (chosen) $('air').textContent = airAt(chosen);
    clearTimeout(telling);
    telling = setTimeout(tellShade, 150);
  }
  // Marked stops on a slider. Dragging sticks at each one until the pointer is well past it.
  function detents(input, buttons, stops, move) {
    const [min, max] = [Number(input.min), Number(input.max)];
    buttons.forEach((b, i) => {
      b.style.setProperty('--at', (stops[i] - min) / (max - min));
      b.onclick = () => { last = stops[i]; move(stops[i]); };
    });
    let last = null;
    let held = false;
    input.addEventListener('pointerdown', () => { held = true; last = Number(input.value); });
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { held = false; });
    input.oninput = () => {
      const value = Number(input.value);
      const near = (s) => Math.abs(value - s) / (max - min);
      const stop = stops.find((s) => near(s) * (max - min) < input.step / 2
        || (held && (near(s) < 0.035 || (near(s) < 0.08 && last !== s && (last - s) * (value - s) < 0))));
      const next = stop ?? value;
      if (next === last) { input.value = next; return; }
      last = next;
      move(next);
      if (stop === undefined) return;
      navigator.vibrate?.(12);
      if (!still) buttons[stops.indexOf(stop)].animate([{ scale: '1' }, { scale: '1.22' }, { scale: '1' }], { duration: 200, easing: 'ease-out' });
    };
  }
  const kickoffs = [...document.querySelectorAll('[data-hour]')];
  detents($('hour'), kickoffs, kickoffs.map((b) => b.dataset.hour * 6), (v) => change({ hour: v / 6 }, 0.6));
  $('month').oninput = (e) => change({ month: Number(e.target.value) }, 0.6);
  function seatCrowd(n) {
    now.crowd = n;
    model.fans.fill(n);
    seatPeople(chosen);
    showFilter();
  }
  $('crowd').max = Math.floor(model.fans.most / 100) * 100;
  $('average').textContent = `2026 홈 평균 ${AVERAGE.toLocaleString()}명`;
  detents($('crowd'), [$('average')], [AVERAGE], seatCrowd);
  $('day').onclick = () => change({ hour: 14 }, 1.2);
  $('night').onclick = () => change({ hour: 20 }, 1.2);
  if ($('dusk')) $('dusk').onclick = () => change({ hour: sunset(now.month) }, 1.2);
  document.querySelectorAll('[data-weather]').forEach((b) => { b.onclick = () => change({ weather: b.dataset.weather }, 1.2); });
  showFilter();

  // Does the sun, or the rain, reach this seat? Asked of the model itself.
  const toSky = sightLine(walls);
  const reaches = (seat, dir) => toSky(eyeOf(seat), dir, 0.5) === Infinity;
  // The eye of whoever sits there, 1.2 metres over the floor. In a front row people sit well
  // back from the rail, which there may run right through the view, as it does in the ground.
  function eyeOf(seat) {
    const [x, z] = [Math.sin(seat.ry), Math.cos(seat.ry)];
    const behind = model.seats.some((s) => {
      const [dx, dz] = [s.x - seat.x, s.z - seat.z];
      const ahead = dx * x + dz * z;
      return ahead > 0.4 && ahead < 1.8 && Math.abs(dx * z - dz * x) < 0.6 && Math.abs(s.y - seat.y) < 1.3;
    });
    const lean = behind ? 0.1 : -0.3;
    return v3(seat.x + x * lean, seat.y + (seat.bare ? 1.45 : 1.2), seat.z + z * lean);
  }
  const sunOn = (x, z) => toSky(v3(x, 1, z), look.from, 0.5) === Infinity;
  function airAt(seat) {
    const w = WEATHER[now.weather];
    if (w.fall) {
      const open = reaches(seat, fallFrom(w));
      return w.flakes ? (open ? '눈을 맞는 자리예요' : '눈을 피할 수 있어요') : open ? '비를 맞는 자리예요' : '비를 피할 수 있어요';
    }
    const to = sunAt(now.month, now.hour);
    if (to.y < 0.01 || w.sun < 0.2) return '';
    return reaches(seat, to) ? '햇빛이 들어요' : '그늘이에요';
  }

  // ---- Camera: `orbit` around a point, or `seat` looking about from one. ----
  const cam = { kind: 'orbit', target: new THREE.Vector3(), yaw: 0, pitch: 0, dist: 0, pos: new THREE.Vector3(), fov: 34 };
  const dirOf = (yaw, pitch) => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  // Upright phones need more distance to hold the same width.
  const narrow = () => clamp(1.4 / camera.aspect, 1, 2.7);
  // Below this the camera comes no lower. In the view of the whole ground it looks up
  // instead, to the roof and its lamps.
  const LOW = 0.36;
  const raise = (view, c) => {
    if (c.pitch < LOW) view.aim = dirOf(c.yaw + Math.PI, -c.pitch).multiplyScalar(60).add(view.pos);
    return view;
  };
  // Zoomed out past the stands, the view of the whole ground rises over the roof: 0 to 1.
  const [RIM, TOP] = [150, site.top ?? 430];
  const climb = (c) => (c.kind === 'orbit' && c.inside && !c.near && !c.close ? clamp((c.dist - RIM) / (TOP - RIM), 0, 1) : 0);
  // Facing one stand, the camera looks at the seats opposite it, wherever it is turned.
  const standAt = (c) => {
    const dist = c.dist * narrow() ** 0.6;
    const target = v3(-Math.sin(c.yaw) * site.reach.side, site.reach.up ?? 6, -Math.cos(c.yaw) * (Math.cos(c.yaw) < 0 ? site.reach.south : site.reach.north));
    // Raised above the card, so the seats sit in the free part of the screen.
    const drop = Math.tan((c.fov / 2) * (Math.PI / 180)) * dist * ($('card').offsetHeight / innerHeight) * (camera.aspect < 0.8 ? 0.1 : 0.6);
    target.sub(v3(-Math.sin(c.yaw) * Math.sin(c.pitch), Math.cos(c.pitch), -Math.cos(c.yaw) * Math.sin(c.pitch)).multiplyScalar(drop));
    return { pos: dirOf(c.yaw, c.pitch).multiplyScalar(dist).add(target), aim: target, fov: c.fov };
  };
  // The camera follows the finger softly and glides on when it lets go.
  const eased = {};
  const settle = (dt) => {
    const k = still || !('yaw' in eased) ? 1 : 1 - Math.exp(-dt * 16);
    let left = 0;
    for (const part of ['yaw', 'pitch', 'dist', 'fov']) {
      const gap = cam[part] - (eased[part] ?? cam[part]);
      eased[part] = cam[part] - gap * (1 - k);
      left += Math.abs(gap) * (part === 'yaw' || part === 'pitch' ? 60 : 1);
    }
    if (left < 0.02) Object.assign(eased, { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, fov: cam.fov });
    return { ...cam, ...eased };
  };
  const pose = (c) => {
    if (c.near) return standAt(c);
    if (c.kind === 'orbit') {
      const pos = dirOf(c.yaw, c.close ? c.pitch : Math.max(c.pitch, LOW)).multiplyScalar(c.dist * (c.close ? 1 : narrow()) ** (c.inside ? 0.75 : 1)).add(c.target);
        return c.close ? { pos, aim: c.target.clone(), fov: c.fov } : raise({ pos, aim: c.target.clone(), fov: c.fov }, c);
    }
    return { pos: c.pos.clone(), aim: dirOf(c.yaw, c.pitch).multiplyScalar(30).add(c.pos), fov: c.fov };
  };
  let flight = null;
  let shift = 0;
  let arriving = true;
  let wide = false;
  function put({ pos, aim, fov }) {
    camera.position.copy(pos);
    camera.lookAt(aim);
    camera.fov = fov;
    // From far away a deeper near plane keeps thin layers from flickering.
    camera.near = clamp((pos.y - 30) * 0.1, 0.15, 6);
    // The card covers the bottom of the screen, so the picture's centre moves up.
    shift += ((arriving || wide ? 0 : $('card').offsetHeight / 2) - shift) * (still ? 1 : 0.12);
    camera.setViewOffset(innerWidth, innerHeight, 0, shift, innerWidth, innerHeight);
  }
  function fly(next, { seconds = 1.8, via = [], aims = [], done, tick } = {}) {
    const from = { pos: camera.position.clone(), aim: camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(60).add(camera.position), fov: camera.fov };
    Object.assign(cam, next);
    if (still) { put(pose(cam)); tick?.(1); done?.(); return; }
    const to = pose(cam);
    if (cam.kind === 'seat') to.aim = dirOf(cam.yaw, cam.pitch).multiplyScalar(60).add(cam.pos);
    flight = {
      t: 0, seconds, done, tick,
      path: new THREE.CatmullRomCurve3([from.pos, ...via, to.pos], false, 'centripetal'),
      aim: new THREE.CatmullRomCurve3([from.aim, ...aims, to.aim], false, 'centripetal'),
      fov: [from.fov, to.fov],
    };
  }
  // Round the stadium and nearer, with the stadium in the middle of the picture all the way.
  function circle(next, { seconds, sweep, done, tick }) {
    const from = pose(cam);
    const [middle, fov] = [cam.target.clone(), camera.fov];
    const round = (pos, target) => { const d = pos.clone().sub(target); return { yaw: Math.atan2(d.x, d.z), up: Math.asin(d.y / d.length()), far: d.length() }; };
    const a = round(from.pos, middle);
    Object.assign(cam, next);
    if (still) { put(pose(cam)); tick?.(1); done?.(); return; }
    const to = pose(cam);
    const b = round(to.pos, cam.target);
    // On round the way it already turns, by at least most of `sweep`.
    const turn = b.yaw - a.yaw + 2 * Math.PI * Math.ceil((sweep * 0.6 - (b.yaw - a.yaw)) / (2 * Math.PI));
    const look = to.aim.clone().sub(to.pos).normalize();
    const lift = Math.asin(look.y) + b.up;
    const at = v3(0, 0, 0);
    const place = (k) => {
      at.lerpVectors(middle, cam.target, k);
      const pos = dirOf(a.yaw + turn * k, lerp(a.up, b.up, k)).multiplyScalar(a.far * (b.far / a.far) ** k).add(at);
      // At the end one looks a little over the middle, as the pose there does; never beside it.
      const ahead = dirOf(a.yaw + turn * k + Math.PI, lift * THREE.MathUtils.smoothstep(k, 0.4, 1) - lerp(a.up, b.up, k));
      return { pos, aim: ahead.multiplyScalar(60).add(pos), fov: lerp(fov, to.fov, k) };
    };
    flight = { t: 0, seconds, done, tick, place };
  }
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const FAR = { kind: 'orbit', inside: false, fov: 34, ...site.far };
  const HOME = { kind: 'orbit', near: false, close: false, inside: true, yaw: 0, fov: 52, ...site.home };
  // A tall stadium is seen from higher up on an upright phone, or its outer wall fills the screen.
  const upright = () => { HOME.pitch = camera.aspect < 0.8 ? site.upright ?? site.home.pitch : site.home.pitch; };

  // ---- Seats ----
  let chosen = null;
  let block = null;
  // The stand view a section was opened from, to go back to.
  let stand = null;
  const nameOf = (s) => (!s.section ? site.nameOf(s) : site.sectionName?.(s) ?? `${s.zone}${s.section} 구역`);

  // How far the neon on the chosen section is on; the rest of the place dims with it.
  const neon = buildNeon(scene, site.glow);
  let soft = 0;
  const hint = buildNeon(scene, site.glow, 4);
  const mark = (seat) => { model.mark(seat); neon.mark(seat); };
  let spot = null;
  let spotDark = 0;
  const spotlight = () => { spotDark = look.dark; model.spotlight(spot, spotDark); };
  const light = (seats) => { spot = seats; spotlight(); neon.light(seats); };
  const banners = buildFlags(scene, model.seats, KITS, site.ends, site.bearers(model.seats));
  // Whoever carries a flag is not sitting in the stand as well.
  function seatPeople(viewer) {
    const opened = !viewer && block && site.ends.includes(block.seat.zone) ? [...block.seats] : [];
    const carriers = banners.place(viewer, opened);
    model.fans.spare(banners.raised ? carriers : new Set());
    model.fans.clear(viewer);
  }
  // Flags belong to the two supporters' ends.
  $('wave').onclick = () => { banners.raise(!banners.raised); seatPeople(chosen); };
  function offerFlags() {
    const zone = chosen?.zone ?? block?.seat.zone ?? (cam.near && Math.abs(Math.cos(cam.yaw)) > 0.8 ? (Math.cos(cam.yaw) > 0 ? HOME_END : AWAY_END) : '');
    const here = site.ends.includes(zone);
    if ($('wave').hidden === here) $('wave').hidden = !here;
    const on = String(banners.raised);
    if ($('wave').getAttribute('aria-pressed') !== on) $('wave').setAttribute('aria-pressed', on);
  }
  function leaveBlock() {
    block = chosen = null;
    seatPeople(null);
    model.fans.show(true);
    light(null);
  }
  // Outside at the shops on the ground floor: one walks along them.
  const strolling = () => Boolean(site.street) && cam.kind === 'seat' && !chosen;
  function stroll() {
    const { pos, yaw, pitch, name, about, via } = site.street;
    leaveBlock();
    model.names.visible = false;
    fly({ kind: 'seat', near: false, close: false, pos: pos.clone(), yaw, pitch, fov: camera.aspect < 0.8 ? 74 : 58 }, { seconds: 2.8, via });
    for (const id of ['veil', 'goal', 'air']) $(id).textContent = '';
    $('seat').textContent = name;
    $('about').textContent = about;
    $('buy').hidden = $('keep').hidden = $('back').hidden = true;
    showPicked(true);
  }
  function showPicked(on) {
    $('picked').hidden = !on;
    $('ways').hidden = !on;
    $('home').hidden = on;
  }
  function sit(seat) {
    chosen = seat;
    canvas.style.cursor = '';
    const pos = eyeOf(seat);
    const to = v3(0, 0.5, seat.z * 0.25).sub(pos);
    const next = { kind: 'seat', near: false, close: false, pos, yaw: Math.atan2(to.x, to.z), pitch: Math.atan2(to.y, Math.hypot(to.x, to.z)) - 0.015, fov: camera.aspect < 0.8 ? 72 : 60 };
    const far = camera.position.distanceTo(pos);
    // Stay under the roof: come in over the pitch rather than through a stand.
    const via = far > 60 ? [v3(pos.x * 0.45, Math.min(pos.y + 13, site.ceiling ?? 99), pos.z * 0.45)] : [];
    seatPeople(seat);
    model.fans.show(true);
    light(null);
    fly(next, { seconds: clamp(far / 23, 2.25, 3.65), via, tick: (k) => { if (k > 0.6) model.names.visible = false; } });
    const goal = Math.min(...[-52.5, 52.5].map((z) => Math.hypot(seat.x, seat.y, seat.z - z)));
    describe(seat, site.rowName?.(seat) ?? ` ${seat.line}번째 줄`, `골대까지 ${Math.round(goal)}m`, airAt(seat));
    $('back').hidden = false;
  }
  function describe(seat, line = '', more = '', air = '') {
    $('seat').textContent = nameOf(seat) + line;
    $('about').textContent = site.about(seat);
    $('veil').textContent = line && site.veiled?.(seat) ? '시야방해석' : '';
    $('goal').textContent = more;
    $('air').textContent = air;
    $('buy').hidden = !seat.open;
    $('keep').hidden = !chosen;
    showPicked(true);
  }

  // ---- A section first, seen from the pitch with its seats lit up; a tap there picks one. ----
  // Closed stands have no section names, so there it is the seats around the tapped one.
  const together = (a, b) => a.zone === b.zone && a.section === b.section && a.level === b.level && a.back === b.back && (Boolean(a.section) || Math.hypot(a.x - b.x, a.z - b.z) < 9);
  // How far back the camera must be for the whole section to fit above the card.
  function frameBlock() {
    const face = dirOf(block.yaw, block.tilt);
    const side = new THREE.Vector3(Math.cos(block.yaw), 0, -Math.sin(block.yaw));
    const up = face.clone().cross(side);
    const tall = Math.tan((BLOCK_FOV / 2) * (Math.PI / 180));
    const free = 1 - ($('card').offsetHeight + 150) / innerHeight;
    let dist = 9;
    for (const s of block.seats) {
      const d = v3(s.x, s.y + 0.4, s.z).sub(block.mid);
      const near = d.dot(face);
      dist = Math.max(dist, near + (Math.abs(d.dot(side)) + 0.6) / (tall * camera.aspect), near + (Math.abs(d.dot(up)) + 0.5) / (tall * free));
    }
    // Step back, so the sections on either side are in the picture too.
    return dist * (camera.aspect < 0.8 ? 1.45 : 1.8);
  }
  const BLOCK_FOV = 46;
  function openBlock(seat) {
    const seats = model.seats.filter((s) => together(seat, s));
    const mid = seats.reduce((sum, s) => sum.add(v3(s.x, s.y + 0.4, s.z)), v3(0, 0, 0)).divideScalar(seats.length);
    const across = seats.reduce((sum, s) => sum.add(v3(Math.sin(s.ry), 0, Math.cos(s.ry))), v3(0, 0, 0));
    if (!block) stand = cam.near ? { yaw: cam.yaw, dist: cam.dist, view } : null;
    block = { seat, seats: new Set(seats), mid, yaw: Math.atan2(across.x, across.z), tilt: site.tilt?.(seat) ?? 0.62 };
    chosen = null;
    model.names.visible = false;
    describe(seat);
    $('back').hidden = !stand;
    const near = block.yaw + Math.round((cam.yaw - block.yaw) / (2 * Math.PI)) * 2 * Math.PI;
    block.yaw = near;
    block.dist = frameBlock();
    const next = { kind: 'orbit', near: false, close: true, inside: false, target: mid.clone(), yaw: near, pitch: block.tilt, dist: block.dist, fov: BLOCK_FOV };
    const far = camera.position.distanceTo(pose({ ...cam, ...next }).pos);
    let lit = false;
    const show = () => { lit = true; soft = 0; model.fans.show(false); seatPeople(null); light(block.seats); };
    fly(next, { seconds: clamp(far / 37, 1.75, 2.95), tick: (k) => { if (!lit && k > 0.45) show(); }, done: () => { if (!lit) show(); } });
  }
  // Whether the roof comes between the camera and the chosen section. Once it has, it stays
  // away until the section is left, so it does not flicker while the view is turned.
  const toRoof = sightLine(model.covers);
  function roofless() {
    if (!block || !cam.close) return false;
    const view = `${cam.yaw} ${cam.pitch} ${cam.dist}`;
    if (block.bare || block.checked === view) return block.bare;
    block.checked = view;
    const eye = pose(cam).pos;
    const seats = [...block.seats];
    const step = Math.max(1, Math.floor(seats.length / 40));
    block.bare = seats.some((s, i) => {
      if (i % step && i !== seats.length - 1) return false;
      const to = v3(s.x, s.y + 0.4, s.z).sub(eye);
      const far = to.length();
      return toRoof(eye, to.normalize(), 0, far) < Infinity;
    });
    return block.bare;
  }
  // A good seat of a whole section: well back, and to one side of the gate if it has one.
  function seatIn({ zone, section, back }) {
    const all = model.seats.filter((s) => s.zone === zone && s.section === section);
    // The front and the back of a section may be two blocks; without a word it is the front.
    const list = all.filter((s) => s.back === (back ?? all[0].back));
    const lines = list.map((s) => s.line);
    const row = list.filter((s) => s.line === Math.min(Math.max(...lines), Math.min(...lines) + 6));
    return row[Math.floor(row.length * (list.some((s) => s.back) ? 0.12 : 0.5))];
  }
  function overview(yaw = HOME.yaw) {
    const lift = strolling() ? [...site.street.via].reverse() : cam.kind === 'seat' ? [v3(camera.position.x * 0.35, 38, camera.position.z * 0.35)] : [];
    leaveBlock();
    model.names.visible = true;
    // Turn the short way round.
    const near = yaw + Math.round((cam.yaw - yaw) / (2 * Math.PI)) * 2 * Math.PI;
    const turn = cam.kind === 'orbit' ? cam.yaw - near : 0;
    const via = Math.abs(turn) > 1 ? [0.33, 0.67].map((k) => pose({ ...HOME, yaw: cam.yaw - turn * k }).pos) : lift;
    fly({ ...HOME, target: HOME.target.clone(), yaw: near }, { seconds: 2.25, via });
    showPicked(false);
  }
  function openStand(yaw, dist) {
    const near = yaw + Math.round((cam.yaw - yaw) / (2 * Math.PI)) * 2 * Math.PI;
    const turn = cam.kind === 'orbit' ? cam.yaw - near : 0;
    const next = { ...HOME, near: true, target: HOME.target.clone(), yaw: near, pitch: 0.5, dist };
    const round = cam.near ? next : HOME;
    const via = Math.abs(turn) > 1 ? [0.33, 0.67].map((k) => pose({ ...round, yaw: near + turn * (1 - k) }).pos) : [];
    leaveBlock();
    model.names.visible = true;
    showPicked(false);
    $('ways').hidden = false;
    $('back').hidden = true;
    fly(next, { seconds: 2.25, via });
  }

  // ---- Every view has an address: '' for the whole place, 'W' for a stand, 'W9' or 'W2C' for a
  // section and 'W9-7-12' for a seat, so the browser's back button and links work. ----
  // Seats of closed stands have no section names; they go by their place in the list.
  const rowOf = (seat) => model.seats.filter((s) => s.zone === seat.zone && s.section === seat.section && s.line === seat.line);
  // The back block of a section that has two is named by its first row: 'WB-15'.
  const blockAt = (seat) => {
    if (!seat.section) return `x${model.seats.indexOf(seat)}`;
    const all = model.seats.filter((s) => s.zone === seat.zone && s.section === seat.section);
    const second = seat.back !== all[0].back ? `-${Math.min(...all.filter((s) => s.back === seat.back).map((s) => s.line))}` : '';
    return `${seat.zone}${seat.section}${second}`;
  };
  const seatAddress = (seat) => (seat.section ? `${seat.zone}${seat.section}-${seat.line}-${seat.no ?? rowOf(seat).indexOf(seat) + 1}` : `${blockAt(seat)}-1`);
  const ADDRESS = new RegExp(`^([${Object.keys(ZONES).join('')}x])([A-Z]|\\d+[A-Z]?)?(?:-(\\d+))?(?:-(\\d+))?$`);
  let view = '';
  function find(address) {
    const [, zone, n, line, k] = address.match(ADDRESS) ?? [];
    if (zone === 'x') return { seat: model.seats[n], sitting: Boolean(line) };
    if (!zone || !n) return { zone };
    const section = { zone, section: Number(n) || n };
    const row = rowOf({ ...section, line: Number(line) });
    if (!k) return { seat: model.seats.some((s) => s.zone === zone && s.section === section.section) ? seatIn({ ...section, back: row[0]?.back }) : null };
    return { seat: row[0]?.no ? row.find((s) => s.no === Number(k)) : row[k - 1], sitting: true };
  }
  function show(address) {
    if (address === 'shops' && site.street) { stroll(); view = address; return; }
    const { zone, seat, sitting } = find(address);
    if (seat) (sitting ? sit : openBlock)(seat);
    else if (zone && zone !== 'x') {
      const last = block && stand?.view === zone ? stand : { yaw: site.face[zone], dist: site.dist[zone] };
      openStand(last.yaw, last.dist);
    } else overview(block ? Math.atan2(-block.mid.x * 1.4, -block.mid.z) : undefined);
    view = address;
  }
  // Addresses are plain letters and digits, so a mangled link simply finds nothing.
  const here = () => location.hash.slice(1);
  const trail = () => history.state?.trail ?? [here()];
  function visit(address) {
    if (address === here()) return;
    if (lightShow) lightShow.end();
    history.pushState({ trail: [...trail(), address] }, '', address ? `#${address}` : location.pathname + location.search);
    show(address);
  }
  // Going up: over the steps that led here if there were any, so the same screens don't pile up.
  function rise(address) {
    const steps = trail().slice(0, -1).lastIndexOf(address) - trail().length + 1;
    if (trail().length + steps > 0) history.go(steps); else visit(address);
  }
  addEventListener('popstate', () => { if (!arriving) show(here()); });
  $('back').onclick = () => rise(chosen ? blockAt(chosen) : stand.view);
  $('all').onclick = () => rise('');
  // ---- What the first screen tells: the next match, last season at home, and each stand. ----
  Object.keys(ZONES).forEach((zone) => {
    const list = model.seats.filter((s) => s.zone === zone && s.open).map(priceOf).filter(Boolean);
    if (!list.length) return;
    const [low, high] = [Math.min(...list), Math.max(...list)].map((n) => n.toLocaleString());
    $(`price${zone}`).textContent = low === high ? `${high}원` : `${low}~\u200b${high}원`;
  });
  $('gates').textContent = `${AVERAGE.toLocaleString()}명`;
  fetch(new URL('../schedule.json', import.meta.url)).then((r) => r.json()).then(({ games }) => {
    const home = games.filter((g) => g.home === site.team).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const next = home.find((g) => g.date >= today && g.homeScore === null);
    if (next) {
      const [, month, day] = next.date.split('-').map(Number);
      $('next').textContent = `${month}월 ${day}일 ${next.time} ${next.away}`;
    } else $('next').textContent = '일정 발표 전';
    const done = home.filter((g) => g.homeScore !== null && ['K1', 'K2'].includes(g.league));
    const year = done.at(-1)?.date.slice(0, 4);
    const tally = [0, 0, 0];
    done.filter((g) => g.date.startsWith(year)).forEach((g) => { tally[1 - Math.sign(g.homeScore - g.awayScore)] += 1; });
    $('recordYear').textContent = `${year} 홈 전적`;
    $('record').textContent = `${tally[0]}승 ${tally[1]}무 ${tally[2]}패`;
  }).catch(() => { $('nextFact').hidden = $('recordFact').hidden = true; });
  // How much of each stand lies in the shade, or under the roof when it rains, from a few seats.
  const samples = Object.keys(ZONES).flatMap((zone) => {
    const list = model.seats.filter((s) => s.zone === zone && s.open);
    return Array.from({ length: 10 }, (_, i) => list[Math.floor(((i + 0.5) * list.length) / 10)]);
  });
  let asking = null;
  function tellShade() {
    const w = WEATHER[now.weather];
    const to = w.fall ? fallFrom(w) : sunAt(now.month, now.hour);
    const none = !w.fall && (to.y < 0.01 || w.sun < 0.2);
    if (none) Object.keys(ZONES).forEach((zone) => { $(`shade${zone}`).textContent = ''; });
    asking = none ? null : { to, word: w.fall ? '지붕 아래' : '그늘', at: 0, dry: Object.fromEntries(Object.keys(ZONES).map((zone) => [zone, 0])) };
  }
  // One seat per frame, so the picture never stops for it.
  function askNext() {
    const seat = samples[asking.at];
    if (!reaches(seat, asking.to)) asking.dry[seat.zone] += 1;
    asking.at += 1;
    if (asking.at < samples.length) return;
    for (const [zone, n] of Object.entries(asking.dry)) $(`shade${zone}`).textContent = `${asking.word} ${n * 10}%`;
    asking = null;
  }
  let telling = 0;

  document.querySelectorAll('#zones button').forEach((b) => {
    b.onpointerenter = (e) => { if (e.pointerType === 'mouse') zone = b.dataset.zone; };
    b.onpointerleave = () => { zone = null; };
  });
  if ($('shops')) $('shops').onclick = () => visit('shops');
  document.querySelectorAll('#zones button').forEach((b) => { b.onclick = () => visit(b.dataset.zone); });

  // Drag turns, wheel or pinch zooms, a tap picks a seat.
  const canvas = renderer.domElement;
  const fingers = new Map();
  let moved = 0;
  let pinch = 0;
  // How fast the finger goes, in points a second, to glide on from.
  const speed = { x: 0, y: 0, at: 0 };
  const zoom = (k) => {
    if (cam.kind === 'orbit') {
      // Out of the whole ground the camera climbs, and looks down more steeply.
      const slope = () => lerp(HOME.pitch, 0.8, climb(cam));
      const resting = climb(cam) > 0 && cam.pitch <= slope() + 0.01;
      cam.dist = clamp(cam.dist * k, ...(cam.close ? [block.dist * 0.4, block.dist * 1.5] : cam.near ? [25, 90] : [50, TOP]));
      if (climb(cam) > 0 && k > 1) cam.pitch = Math.max(cam.pitch, slope());
      else if (resting) cam.pitch = slope();
    }
    else cam.fov = clamp(cam.fov * k, 18, 85);
  };
  const ray = new THREE.Raycaster();
  // The names are on a layer of their own.
  ray.layers.enable(1);
  const aimAt = (e) => ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  // The first seat along the line of sight, whether anyone sits there or not. `wall` is how
  // far off the concrete is; seats behind it are hidden. A near miss takes the closest one.
  function seatAt(wall = Infinity) {
    const { origin: o, direction: d } = ray.ray;
    let best = null;
    let first = wall + 1.2;
    let close = null;
    let gap = 1.5;
    for (const s of model.seats) {
      if (s === chosen && cam.kind === 'seat') continue;
      const [x, y, z] = [s.x - o.x, s.y + 0.45 - o.y, s.z - o.z];
      const along = x * d.x + y * d.y + z * d.z;
      if (along < 0.4 || along > wall + 3) continue;
      const side = (x - along * d.x) ** 2 + (z - along * d.z) ** 2;
      const high = (y - along * d.y) ** 2;
      if (along < first && side < 0.075 && high < 0.25) { first = along; best = s; }
      if (Math.abs(along - wall) < 3 && side + high < gap) { gap = side + high; close = s; }
    }
    return best ?? close;
  }
  // With a mouse, the seat under the pointer is marked before it is pressed.
  const toStand = sightLine(model.stands);
  const toTop = sightLine([model.covers[0]]);
  const labelHit = () => {
    const label = cam.kind === 'orbit' && !cam.close && ray.intersectObjects(model.names.children, false)[0];
    // The half of the roof that is cut away is not in the way.
    const { origin, direction } = ray.ray;
    const wall = Math.min(toStand(origin, direction), toTop(origin, direction, 0, Infinity, (t) => cut.distanceToPoint(ray.ray.at(t, v3())) > 0));
    return [label && label.distance < wall + 4 ? label.object : null, wall];
  };
  // Elsewhere it is the section: its seats light up and its name comes forward.
  let mouse = null;
  let over = null;
  let zone = null;
  let warm = 0;
  function hover(e) { mouse = e.pointerType === 'mouse' ? e : null; }
  canvas.addEventListener('pointerleave', () => { mouse = null; });
  function pointAt(dt) {
    const free = !flight && !wide && !arriving && !fingers.size && cam.kind === 'orbit';
    let seat = null;
    let next = over;
    if (!free || !mouse) next = null;
    else if (mouse !== pointAt.seen) {
      aimAt(mouse);
      const [label, wall] = labelHit();
      const s = label ? seatIn(label.userData) : seatAt(wall);
      const own = Boolean(s && cam.close && block.seats.has(s));
      if (own) seat = s;
      next = s && s.section && !own ? s : null;
      if (cam.close) mark(seat);
      canvas.style.cursor = seat || next ? 'pointer' : '';
    }
    if (!free) canvas.style.cursor = '';
    pointAt.seen = free ? mouse : null;
    if (next !== over && !(next && over && together(next, over))) {
      warm = 0;
      hint.light(next && model.seats.filter((s) => together(next, s)));
      document.querySelectorAll('#zones button').forEach((b) => b.classList.toggle('on', b.dataset.zone === next?.zone));
    }
    over = next;
    warm = still ? 1 : Math.min(1, warm + dt * 6);
    hint.power(over ? warm * (cam.close ? 0.16 : 0.62) : 0, true);
    // Names: the one pointed at grows and rises, the rest step back.
    if (!model.names.visible) return;
    const ease = still ? 1 : 1 - Math.exp(-dt * 14);
    for (const n of model.names.children) {
      const mine = over ? n.userData.zone === over.zone && n.userData.section === over.section : zone === n.userData.zone;
      const size = lerp(n.scale.y / 2.6, mine ? (over ? 1.4 : 1.18) : 1, ease);
      n.userData.y ??= n.position.y;
      n.scale.set(5.2 * size, 2.6 * size, 1);
      n.position.y = n.userData.y + (size - 1) * 2.6;
      n.material.opacity = lerp(n.material.opacity, mine || !(over || zone) ? 1 : 0.6, ease);
      n.renderOrder = mine ? 3 : 2;
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 1) moved = 0;
    Object.assign(speed, { x: 0, y: 0, at: e.timeStamp });
    pinch = 0;
  });
  function swing(dx, dy, mouse) {
    if (cam.kind === 'orbit') {
      cam.yaw -= dx * (cam.close ? 0.003 : cam.near ? 0.0025 : 0.005);
      if (cam.close) cam.yaw = clamp(cam.yaw, block.yaw - 0.7, block.yaw + 0.7);
      cam.pitch = clamp(cam.pitch + dy * 0.004, cam.close ? Math.min(LOW, block.tilt) : cam.near ? LOW : lerp(0.12, 0.42, Math.min(1, climb(cam) * 4)), cam.close ? 1 : 1.35);
    } else {
      const k = cam.fov / innerHeight / 57.3;
      if (strolling()) {
        cam.pos.z = clamp(cam.pos.z + dx * k * 22, ...site.street.walk);
        cam.pitch = clamp(cam.pitch + dy * k * (mouse ? -1.6 : 1.2), -0.15, 0.6);
        return;
      }
      cam.yaw += dx * k * 1.2;
      // A mouse moved up looks up, as from the air; a finger pulls the picture along.
      cam.pitch = clamp(cam.pitch + dy * k * (mouse ? -1.6 : 1.2), -1.2, 1.2);
    }
  }
  canvas.addEventListener('pointermove', (e) => {
    const last = fingers.get(e.pointerId);
    if (!last) hover(e);
    if (!last || arriving) return;
    const dx = e.clientX - last[0];
    const dy = e.clientY - last[1];
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    moved += Math.abs(dx) + Math.abs(dy);
    if (flight) return;
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      const gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(pinch / gap);
      pinch = gap;
      return;
    }
    const gone = Math.max(e.timeStamp - speed.at, 1) / 1000;
    const part = 1 - Math.exp(-gone / 0.04);
    speed.x = lerp(speed.x, dx / gone, part);
    speed.y = lerp(speed.y, dy / gone, part);
    speed.at = e.timeStamp;
    swing(dx, dy, e.pointerType === 'mouse');
  });
  const up = (e) => {
    const tap = fingers.size === 1 && moved < 8 && e.type === 'pointerup';
    fingers.delete(e.pointerId);
    pinch = 0;
    if (!tap) {
      if (!fingers.size && !flight && !arriving && !still && e.timeStamp - speed.at < 60) swing(clamp(speed.x * 0.09, -160, 160), clamp(speed.y * 0.05, -60, 60), e.pointerType === 'mouse');
      return;
    }
    // A tap during the opening flight hurries it along.
    if (arriving) {
      if (flight) { flight.seconds = Math.min(flight.seconds, 1.6); if (lightShow) lightShow.go((1 - flight.t) * flight.seconds + 6); }
      return;
    }
    if (flight || wide || strolling()) return;
    aimAt(e);
    const [label, wall] = labelHit();
    if (label) { visit(blockAt(seatIn(label.userData))); return; }
    const best = seatAt(wall);
    if (!best) return;
    visit(block && together(block.seat, best) ? seatAddress(best) : blockAt(best));
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (!flight && !arriving) zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  // ---- Only the stadium, over the full screen where the browser allows it. ----
  let calm = 0;
  function stir() {
    document.body.classList.remove('calm');
    clearTimeout(calm);
    if (wide) calm = setTimeout(() => document.body.classList.add('calm'), 2500);
  }
  function widen(on) {
    if (wide === on) return;
    wide = on;
    document.body.classList.toggle('wide', on);
    $('wide').setAttribute('aria-pressed', String(on));
    model.names.children.forEach((n) => { n.visible = !on; });
    // iPhones have no full screen for pages; there only the buttons go.
    if (on) document.documentElement.requestFullscreen?.()?.catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    stir();
  }
  $('wide').onclick = () => widen(!wide);
  addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) widen(false); });
  for (const name of ['pointermove', 'pointerdown', 'keydown']) addEventListener(name, () => { if (wide) stir(); });
  addEventListener('popstate', () => widen(false));
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || $('sheet').open) return;
    if (wide) { widen(false); return; }
    if ($('pick').open) $('pick').open = false;
    else if ($('filter').open) $('filter').open = false;
    else if (!$('ways').hidden && !flight) $($('back').hidden ? 'all' : 'back').click();
  });
  addEventListener('pointerdown', (e) => { for (const id of ['pick', 'filter']) if (!$(id).contains(e.target)) $(id).open = false; });
  // Browsers inside other apps often refuse the clipboard, but let selected text be copied.
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const field = $('sheet').appendChild(document.createElement('textarea'));
      field.value = text;
      field.style.cssText = 'position:fixed;top:0;opacity:0';
      field.select();
      const done = document.execCommand('copy');
      field.remove();
      $('copy').focus();
      return done;
    }
  }
  // The seat with its picture and address; phones can also hand it to another app.
  const sheet = $('sheet');
  const link = () => location.origin + location.pathname + location.hash;
  const COPY = $('copy').textContent;
  $('send').hidden = !(matchMedia('(pointer: coarse)').matches && navigator.share);
  $('share').onclick = () => {
    $('sheetSeat').textContent = $('seat').textContent;
    $('sheetLink').textContent = link().replace(/^https?:\/\//, '');
    $('copy').textContent = COPY;
    // Taken right after drawing, before the browser clears the frame. The card hides the lower part.
    renderer.render(scene, camera);
    const [w, h] = [canvas.width, canvas.height];
    const side = Math.min(w, h * 0.6);
    const shot = $('shot');
    shot.getContext('2d').drawImage(canvas, (w - side) / 2, h * 0.1, side, side, 0, 0, shot.width, shot.height);
    sheet.showModal();
  };
  $('copy').onclick = async () => { $('copy').textContent = (await copy(link())) ? '링크를 복사했어요' : '링크를 복사하지 못했어요'; };
  $('send').onclick = () => { navigator.share({ title: `${site.name} ${$('seat').textContent}`, url: link() }).catch(() => {}); };
  $('shut').onclick = () => sheet.close();
  sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };
  addEventListener('popstate', () => sheet.close());
  $('here').onclick = () => { $('pick').open = false; };

  // ---- Arrival: the building alone, then down inside, low over the pitch, and back
  // up to where every stand can be tapped. ----
  const HAZE = site.haze ?? 0.1;
  let shown = HAZE;
  function arrive() {
    setLook(4.2);
    // Whoever follows a link to a seat gets there sooner.
    const seconds = here() ? 2.4 : 6.4;
    // The show goes on for five seconds after the landing; then all lamps come on.
    if (lightShow) lightShow.go(seconds + 6);
    const go = site.circle ? circle : fly;
    go({ ...HOME, target: HOME.target.clone() }, {
      seconds: site.circle ? seconds * 0.86 : seconds,
      sweep: site.circle,
      via: site.via,
      aims: site.aims,
      tick: (k) => showLand(site.circle ? clamp((k - 0.06) * 3, 0, 1) * Math.max(HAZE, clamp((0.8 - k) * 4, 0, 1)) : Math.min(clamp((k - 0.02) * 4, 0, 1), lerp(1, HAZE, clamp((k - 0.4) * 4, 0, 1)))),
      done: () => {
        showLand(HAZE);
        shown = HAZE;
        arriving = false;
        document.body.classList.remove('intro');
        model.names.visible = true;
        if (here()) show(here());
      },
    });
  }

  let sharp = 1;
  let lid = 1;
  function resize() {
    // Coarse screens get a little more than they can show, which calms the far stands.
    renderer.setPixelRatio(clamp(devicePixelRatio, 1.25, small ? 1.6 : 2) * sharp);
    renderer.setSize(innerWidth, innerHeight, false);
    tall.value = innerHeight * Math.min(devicePixelRatio, renderer.getPixelRatio());
    camera.aspect = innerWidth / innerHeight;
    upright();
    camera.updateProjectionMatrix();
    if (cam.close && block) { block.dist = frameBlock(); cam.dist = block.dist; }
  }
  addEventListener('resize', resize);
  resize();

  model.fans.paint(...KITS);
  model.fans.fill(now.crowd);
  model.board.show();
  typeface(site.name).then(() => { model.board.show(); wake(); }, () => {});
  model.names.visible = false;
  showLand(0);
  Object.assign(cam, FAR, { target: FAR.target.clone() });
  put(pose(cam));
  if (lightShow) lightShow.start();
  applyLight();
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;

  tellShade();
  const glare = buildGlare(renderer);
  let glaring = true;
  // Players and crowd hold still, and while nobody touches anything nothing is drawn, so
  // the device stays cool.
  let awake = Infinity;
  const wake = () => { if (awake < Infinity) awake = performance.now() + 1500; };
  for (const kind of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'click', 'input', 'keydown', 'resize', 'popstate', 'fullscreenchange', 'visibilitychange']) addEventListener(kind, wake, { capture: true, passive: true });
  // A slow machine goes without the glare and draws fewer points, as long as that helps.
  let pace = 0.016;
  let before = 0;
  let judge = 4;
  function relieve() {
    judge = time + 2.5;
    if (before && pace > before * 0.92) {
      judge = Infinity;
      sharp /= 0.75;
    } else if (sharp < 0.5) return;
    else {
      before = pace;
      glaring = false;
      sharp *= 0.75;
    }
    resize();
  }
  let last = performance.now();
  let time = 0;
  let landed = false;
  model.corners.step(1, 2);
  const WHITE = new THREE.Color('#E8E9FF');
  const tiny = new THREE.WebGLRenderTarget(1, 1);
  function frame(at) {
    const busy = arriving || flight || turn.left || (asking && !$('home').hidden) || fingers.size || look.fall || flash || banners.raised || lightShow?.on;
    if (awake === Infinity && !arriving) awake = at + 1500;
    if (busy) wake();
    if (at > awake) {
      last = at;
      requestAnimationFrame(frame);
      return;
    }
    const gap = Math.min((at - last) / 1000, 0.2);
    const dt = Math.min(gap, 0.05);
    last = at;
    time += dt;
    if (turn.left) {
      follow(dt);
      if (spot && Math.abs(look.dark - spotDark) > (turn.left ? 0.12 : 0.001)) spotlight();
    }
    if (lightShow?.on) playShow(dt);
    const weather = WEATHER[now.weather];
    const lit = fall.step(dt, time, camera, weather, look, still);
    if (lit !== flash) {
      flash = lit;
      applyLamps();
      sky.uniforms.top.value.copy(look.top).lerp(WHITE, flash * 0.35);
      sky.uniforms.low.value.copy(look.low).lerp(WHITE, flash * 0.35);
    }
    if (flight) {
      const f = flight;
      f.t = Math.min(1, f.t + dt / f.seconds);
      const k = (1 - Math.cos(f.t * Math.PI)) / 2;
      Object.assign(eased, { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, fov: cam.fov });
      put(f.place ? f.place(k) : { pos: f.path.getPoint(k), aim: f.aim.getPoint(k), fov: lerp(...f.fov, k) });
      f.tick?.(k);
      if (f.t === 1) { flight = null; f.done?.(); }
    } else {
      if (arriving) {
        cam.yaw += dt * 0.12;
        if (landed && (time > 0.9 || still)) arrive();
      }
      if (!flight) put(pose(settle(dt)));
    }
    // The land comes out of the haze as the camera climbs.
    const high = climb(cam);
    const clearer = lerp(HAZE, 1, clamp(high * 3, 0, 1));
    if (!arriving && shown !== clearer) {
      shown = Math.abs(clearer - shown) < 0.005 ? clearer : lerp(shown, clearer, still ? 1 : Math.min(1, dt * 6));
      showLand(shown);
    }
    model.detail(camera.position);
    teams.detail(camera.position);
    sky.mesh.position.copy(camera.position);
    // On a phone the first shot is from so far off that the sky would come before the stands.
    sky.mesh.scale.setScalar(Math.max(1, (camera.position.length() + 300) / sky.far));
    // What stands between the camera and the pitch is taken away.
    const inside = arriving || cam.kind === 'seat' || cam.close;
    if (inside) model.board.group.children.forEach((one) => { one.visible = true; });
    const board = inside || high > 0.15 || site.boardShows(camera.position, model.board.group);
    const bare = roofless();
    // The roof opens from the side of the camera and closes again; it is never gone at a blow.
    const shut = bare ? 0 : arriving && flight?.place ? 1 - THREE.MathUtils.smoothstep((1 - Math.cos(flight.t * Math.PI)) / 2, 0.5, 0.93) : inside || site.roofShows(camera.position) ? 1 : THREE.MathUtils.smoothstep(high, 0.02, 0.3);
    lid = still || arriving || bare ? shut : clamp(shut, lid - dt * 1.6, lid + dt * 1.6);
    if (lid !== shut) wake();
    const roof = lid > 0.999;
    model.drapes?.forEach((one) => { one.visible = !cam.close; });
    // Hidden, it still casts its shadow, so that is drawn first.
    if (sun.shadow.needsUpdate && !board) {
      model.board.group.visible = true;
      renderer.setRenderTarget(tiny);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    }
    model.board.group.visible = board;
    cut.constant = roof ? 1e4 : lerp(10, 135, lid);
    cut.normal.set(-camera.position.x, 0, -camera.position.z).normalize();
    if (bare) { cut.normal.set(0, 1, 0); cut.constant = -1e4; }
    beams.mesh.visible = beaming && roof;
    // Mist and cloud take the players' shadows away.
    const crisp = clamp(1 - look.fog * 60, 0, 1);
    teams.shade(lamps.banks.map((k) => k * look.dark * crisp), clamp(look.power / 3.4, 0, 1) * (1 - look.dark) * look.disc * crisp * 0.62, look.from, sunOn);
    banners.step(dt, time, weather.wind, still);
    offerFlags();
    soft = still ? Number(Boolean(block)) : clamp(soft + (block && cam.close && (!flight || flight.t > 0.55) ? dt * 1.1 : -dt * 2), 0, 1);
    neon.power(soft);
    pointAt(dt);
    model.names.step(camera.position);
    renderer.toneMappingExposure = bright * (1 - lerp(0.12, 0.6, look.dark) * soft);
    renderer.render(scene, camera);
    pace = lerp(pace, gap, 0.03);
    if (pace > 0.03 && time > judge && !document.hidden) relieve();
    const shine = Math.max(look.dark * lamps.mean * (1 - soft), soft * 0.35, 0.5 * (lightShow?.dim ?? 0));
    if (glaring && shine > 0.02) glare(shine, 1 - soft);
    if (asking && !flight && !$('home').hidden) askNext();
    requestAnimationFrame(frame);
  }
  // The graphics card gets everything ready while the page stays awake: first the building
  // for the opening shot, then the land, which is drawn both clear and solid.
  const prepare = () => {
    const both = [0.5, 1].map((k) => { showLand(k); return renderer.compileAsync(model.outside, camera, scene); });
    const shadows = compileShadows(renderer, model.outside, camera, scene);
    showLand(0);
    Promise.all([...both, shadows, renderer.compileAsync(scene, camera)]).then(() => { landed = true; });
  };
  model.outside.removeFromParent();
  compileSeen(renderer, scene, camera).then(() => requestAnimationFrame((at) => {
    scene.add(model.outside);
    last = at;
    frame(at);
    document.body.classList.add('drawn');
    setTimeout(prepare);
  }));
  if (debug) window.stadium = { pick: (x, y) => { aimAt({ clientX: x, clientY: y }); return seatAt(labelHit()[1]); }, cam, camera, renderer, scene, model, fly, sit, openBlock, seatIn, overview, show, visit, change, play: lightShow, sun, lamps, teams, tune: (on) => { glaring = on; } };
}
