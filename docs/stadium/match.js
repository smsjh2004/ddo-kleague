// The match on the pitch: 22 players, three officials and a ball. The side with the ball
// dribbles, passes and shoots; the other side closes down, tackles and saves.
import { runner, running, POSE } from './people.js';
import { goalFrame, flagPoles } from './field.js';
import * as THREE from './three.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
// One side's places, defending the north goal: keeper, four, four, two.
const PLACES = [[0, -49], [-23, -33], [-8, -37], [8, -37], [23, -33], [-23, -15], [-7, -20], [7, -19], [23, -15], [-7, -4], [8, -6]];
const REFEREE = 22;
const COUNT = 25;
// How far down a diving keeper is.
const flat = (p) => smoothstep(p.dive, 0, 0.16) * (1 - smoothstep(p.dive, 0.6, 0.98));
const ends = (a) => (a.z > 0 ? 1 : -1);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const any = (a, b) => a + Math.random() * (b - a);

function rules() {
  const all = Array.from({ length: COUNT }, (_, i) => {
    const s = i < 11 ? 1 : -1;
    const [x, z] = i < 22 ? PLACES[i % 11] : [[6, -9], [35.2, -20], [-35.2, 20]][i - 22];
    return { i, s: i < 22 ? s : 0, keeper: i === 0 || i === 11, home: { x: x * s, z: z * s }, x: x * s, z: z * s, vx: 0, vz: 0, yaw: 0, spin: 0, push: 0, beat: i * 1.7, kick: 0, arms: 0, dive: 0, side: 1, moving: false, goal: { x: 0, z: 0 }, fast: 3 };
  });
  const players = all.slice(0, 22);
  const ball = { x: 0, y: 0.13, z: 0, vx: 0, vz: 0 };
  // `state` is one of own (someone has it), wind (about to kick), fly, loose, dead.
  const now = { state: 'own', owner: all[9], clock: 0, until: 1, press: 0, flight: null, next: null, cheer: 0, kickoff: 0, lost: 0, hold: 0 };
  const side = (s) => players.filter((p) => p.s === s);
  const nearest = (list, to) => list.reduce((a, b) => (gap(a, to) <= gap(b, to) ? a : b));
  // The way each side plays: s = 1 attacks the south goal.
  const goalOf = (s) => ({ x: 0, z: 52.5 * s });

  function own(p) {
    if (p.s !== now.owner.s) now.hold = 0;
    Object.assign(now, { state: 'own', owner: p, clock: 0, press: 0, until: p.keeper ? any(1.4, 2.2) : any(0.7, 2.6), flight: null });
  }
  function kick(p, flight) {
    p.kick = 0.001;
    Object.assign(now, { state: 'wind', owner: p, clock: 0, flight });
  }
  function pass(p) {
    let best = null;
    let top = -1e9;
    for (const q of side(p.s)) {
      const far = gap(p, q);
      if (q === p || q.keeper || far < 7 || far > (p.keeper ? 60 : 38)) continue;
      const open = Math.min(gap(q, nearest(side(-p.s), q)), 8);
      const score = (q.z - p.z) * p.s * 0.8 + open * 2 - Math.abs(far - (p.keeper ? 32 : 16)) * 0.35 + any(0, 9);
      if (score > top) { top = score; best = q; }
    }
    if (!best) return;
    const far = gap(p, best);
    const high = far > 25;
    const time = far / (high ? 17 : 14) + 0.3;
    const to = { x: clamp(best.x + best.vx * time * 0.6, -32, 32), z: clamp(best.z + best.vz * time * 0.6 + p.s * 1.5, -47, 47), y: 0.13 };
    kick(p, { kind: 'pass', to, time, high: high ? far * 0.17 : 0.12, by: p, for: best, tried: new Set() });
  }
  function shoot(p) {
    const luck = Math.random();
    const result = luck < 0.55 ? 'save' : luck < 0.84 ? 'wide' : 'goal';
    const end = goalOf(p.s);
    const flank = Math.random() < 0.5 ? -1 : 1;
    const wide = result === 'wide';
    const to = { x: flank * (wide ? any(4.4, 7) : result === 'goal' ? any(2.3, 3.3) : any(0.8, 2.6)), y: wide ? any(0.4, 3.4) : any(0.4, 1.9), z: end.z };
    const keeper = all[p.s > 0 ? 11 : 0];
    if (result === 'save') {
      // It is stopped where it crosses the keeper's line.
      const k = clamp((keeper.z - p.s * 0.3 - p.z) / (end.z - p.z), 0.2, 1);
      Object.assign(to, { x: lerp(p.x, to.x, k), z: lerp(p.z, end.z, k) });
      to.x = clamp(to.x, keeper.x - 2.7, keeper.x + 2.7);
    }
    kick(p, { kind: 'shot', result, to, time: gap(p, to) / 23 + 0.1, high: any(0.2, 0.7), by: p });
  }
  function launch() {
    const f = now.flight;
    f.from = { ...ball };
    f.t = 0;
    now.state = 'fly';
    if (f.kind === 'shot') {
      const keeper = all[f.by.s > 0 ? 11 : 0];
      keeper.mark = { x: f.to.x, z: f.result === 'save' ? keeper.z : keeper.z + f.by.s * 0.5 };
    }
  }
  function land() {
    const f = now.flight;
    if (f.kind === 'pass') {
      if (gap(f.for, ball) < 1.8) own(f.for); else Object.assign(now, { state: 'loose', clock: 0 });
      return;
    }
    const keeper = all[f.by.s > 0 ? 11 : 0];
    if (f.result === 'save') { own(keeper); now.until = 2.6; return; }
    Object.assign(now, { state: 'dead', clock: 0, until: f.result === 'goal' ? 6 : 2.4, lost: -f.by.s, drop: { vx: f.result === 'goal' ? 0 : Math.sign(ball.x) * 2, vz: f.by.s * (f.result === 'goal' ? 5 : 7), vy: 0 } });
    if (f.result === 'goal') Object.assign(now, { cheer: f.by.s, hero: f.by });
  }

  function moveBall(dt) {
    const { owner } = now;
    const before = { x: ball.x, z: ball.z };
    now.clock += dt;
    now.hold += dt;
    if (now.state === 'own' || now.state === 'wind') {
      const run = Math.hypot(owner.vx, owner.vz);
      const held = owner.keeper && now.state === 'own' && now.until > 1.3 && owner.dive === 0;
      // Touched ahead on every other step, and caught up with again.
      const ahead = held ? 0.36 : 0.42 + Math.min(run, 6) * 0.09 * (1 + Math.sin(owner.beat)) * (now.state === 'wind' ? 0 : 1);
      const waits = (now.fetch || now.kickoff > 0) && gap(owner, ball) > 0.9;
      const k = waits ? 0 : 1 - Math.exp(-dt * 16);
      if (owner.dive > 0) {
        // Smothered in the keeper's hands on the ground.
        const out = owner.side * lerp(0.4, 1.75, flat(owner));
        ball.x = lerp(ball.x, owner.x + Math.cos(owner.yaw) * out, k);
        ball.z = lerp(ball.z, owner.z - Math.sin(owner.yaw) * out, k);
        ball.y = lerp(ball.y, lerp(1, 0.28, flat(owner)), k);
        return;
      }
      ball.x = lerp(ball.x, owner.x + Math.sin(owner.yaw) * ahead + Math.cos(owner.yaw) * 0.1, k);
      ball.z = lerp(ball.z, owner.z + Math.cos(owner.yaw) * ahead - Math.sin(owner.yaw) * 0.1, k);
      ball.y = lerp(ball.y, held ? 1.08 : 0.13, k);
      if (now.state === 'wind') { if (now.clock > 0.26) launch(); } else decide(dt);
    } else if (now.state === 'fly') {
      const f = now.flight;
      f.t = Math.min(1, f.t + dt / f.time);
      const k = f.kind === 'pass' && f.high < 1 ? 1 - (1 - f.t) ** 1.35 : f.t;
      ball.x = lerp(f.from.x, f.to.x, k);
      ball.z = lerp(f.from.z, f.to.z, k);
      ball.y = lerp(f.from.y, f.to.y, k) + 4 * f.high * f.t * (1 - f.t);
      if (f.kind === 'pass' && ball.y < 1.2 && f.t > 0.15) {
        if (f.t > 0.7 && gap(f.for, ball) < 0.7) { own(f.for); return; }
        for (const p of side(-f.by.s)) {
          if (gap(p, ball) > 1 || f.tried.has(p)) continue;
          f.tried.add(p);
          if (Math.random() < 0.35) { own(p); break; }
        }
      }
      if (f.t === 1 && now.state === 'fly') land();
    } else if (now.state === 'loose') {
      const p = nearest(players, ball);
      if (gap(p, ball) < 0.8) own(p);
    } else {
      // Out of play or in the net: it drops and rolls to a stop.
      const d = now.drop;
      const inNet = now.cheer !== 0;
      d.vy -= 9.8 * dt;
      ball.y += d.vy * dt;
      if (ball.y < 0.13) { ball.y = 0.13; d.vy = Math.abs(d.vy) > 1 ? -d.vy * 0.45 : 0; }
      ball.x += d.vx * dt;
      ball.z += d.vz * dt;
      const back = inNet ? 54.1 : 55.2;
      if (Math.abs(ball.z) > back) { ball.z = ends(ball) * back; d.vz *= -0.1; }
      d.vx *= Math.exp(-dt * 1.2);
      d.vz *= Math.exp(-dt * 1.2);
      if (now.clock > now.until) restart();
    }
    ball.vx = (ball.x - before.x) / dt;
    ball.vz = (ball.z - before.z) / dt;
  }
  function restart() {
    if (now.cheer) {
      now.cheer = 0;
      Object.assign(ball, { x: 0, y: 0.13, z: 0 });
      now.kickoff = 6;
      own(all[now.lost > 0 ? 9 : 20]);
    } else {
      const keeper = all[now.lost > 0 ? 0 : 11];
      Object.assign(ball, { x: 4 * ends(keeper), y: 0.13, z: 47 * ends(keeper) });
      own(keeper);
      Object.assign(now, { fetch: true });
    }
  }
  function decide(dt) {
    const { owner } = now;
    if (now.kickoff > 0 || now.fetch) return;
    const rival = nearest(side(-owner.s), owner);
    if (!owner.keeper && gap(rival, owner) < 1.3) {
      now.press += dt;
      if (now.press > 0.55) {
        now.press = -0.5;
        if (Math.random() < 0.35) { own(rival); return; }
        now.until = Math.min(now.until, now.clock + 0.2);
      }
    }
    if (now.clock < now.until) return;
    const end = goalOf(owner.s);
    if (!owner.keeper && Math.abs(end.z - owner.z) < 25 && Math.abs(owner.x) < 17 && Math.random() < 0.8) shoot(owner); else pass(owner);
    now.until = now.clock + 0.6;
  }

  // Where everybody wants to be, and how fast they want to get there.
  function plan(t) {
    const { owner, flight } = now;
    const holder = now.state === 'own' || now.state === 'wind' ? owner : null;
    const attacks = holder ? holder.s : flight?.by.s ?? 0;
    const chasers = new Map();
    for (const s of [1, -1]) {
      if (s === attacks && now.state !== 'loose') continue;
      const list = side(s).filter((p) => !p.keeper).sort((a, b) => gap(a, ball) - gap(b, ball));
      chasers.set(list[0], 0);
      if (now.state !== 'loose') chasers.set(list[1], 1);
    }
    for (const p of players) {
      const own = -p.s;
      let { x, z } = p.home;
      p.fast = 5.4;
      if (p.keeper) {
        const out = clamp(4.5 - gap(ball, { x: 0, z: 52.5 * own }) * 0.05, 0.6, 4) + (gap(ball, { x: 0, z: 52.5 * own }) > 50 ? 3 : 0);
        x = clamp(ball.x * 0.1, -2.6, 2.6);
        z = own * (52 - out);
        p.fast = 3.2;
        if (p.mark) { ({ x, z } = p.mark); p.fast = 5; }
        if (holder === p) { x = p.x; z = p.z; if (now.fetch) { x = ball.x; z = 47.6 * own; p.fast = 5; } }
      } else if (now.kickoff > 0) {
        z = Math.min(z * p.s, -1.5) * p.s;
        if (holder === p) { x = 0; z = -p.s * 0.5; }
      } else if (now.cheer) {
        if (p.s === now.cheer) { x = now.hero === p ? 27 * Math.sign(p.home.x || 1) : lerp(p.x, now.hero.x, 0.8); z = now.hero === p ? 44 * p.s : lerp(p.z, now.hero.z, 0.8); p.fast = 6; } else p.fast = 1.6;
      } else if (holder === p) {
        // Dribble at goal, away from whoever is closest.
        const rival = nearest(side(-p.s), p);
        const near = clamp(1 - gap(rival, p) / 7, 0, 1);
        x = clamp(p.x * 0.96 + Math.sign(p.x - rival.x || 1) * near * 6, -31, 31);
        z = clamp(p.z + p.s * 8, -46, 46);
        p.fast = now.state === 'wind' ? 1.5 : 4.9;
      } else if (now.state === 'fly' && flight.for === p) {
        ({ x, z } = flight.to);
        p.fast = 7.4;
      } else if (chasers.has(p)) {
        const second = chasers.get(p);
        const from = now.state === 'loose' ? 0 : holder?.keeper ? 14 : second ? 5.5 : 0.8;
        x = ball.x + (second ? (p.x < ball.x ? -3 : 3) : 0);
        z = clamp(ball.z + own * from, -50.5, 50.5);
        p.fast = second ? 5.6 : 6.9;
      } else {
        // The longer a side keeps the ball, the further up it comes; forwards furthest.
        const push = attacks === p.s ? 6 + Math.min(now.hold * 1.5, 20) * (p.i % 11 > 8 ? 1.25 : p.i % 11 > 4 ? 0.95 : 0.6) : attacks ? -2 : 2;
        x = lerp(x, ball.x, 0.3) + Math.sin(t * 0.31 + p.i * 2.1) * 2.4;
        z = clamp(lerp(z, ball.z, 0.45) + p.s * push + Math.cos(t * 0.27 + p.i * 1.3) * 2.2, -46, 46);
      }
      p.goal.x = x;
      p.goal.z = z;
    }
    const [ref, east, west] = all.slice(REFEREE);
    Object.assign(ref.goal, { x: ball.x * 0.7 + (ball.x > 0 ? -8 : 8), z: ball.z * 0.86 });
    Object.assign(east.goal, { x: 35.2, z: clamp(ball.z, -50, -1) });
    Object.assign(west.goal, { x: -35.2, z: clamp(ball.z, 1, 50) });
    for (const p of all.slice(REFEREE)) p.fast = 5.6;
  }

  function moveAll(dt) {
    const { owner } = now;
    for (const p of all) {
      const far = gap(p, p.goal);
      // Small corrections are not worth a step.
      p.moving = far > (p.moving ? 0.35 : 1.3) || owner === p;
      const want = p.moving && p.dive === 0 ? Math.min(far * 1.3, p.fast) : 0;
      const [wx, wz] = far > 0.01 ? [((p.goal.x - p.x) / far) * want, ((p.goal.z - p.z) / far) * want] : [0, 0];
      const [ax, az] = [wx - p.vx, wz - p.vz];
      const pull = Math.hypot(ax, az);
      const step = pull > 0 ? Math.min(1, (7.5 * dt) / pull) : 0;
      p.vx += ax * step;
      p.vz += az * step;
      for (const q of all) {
        const d = q === p ? 9 : gap(p, q);
        if (d < 0.8 && d > 0.001) { p.vx += ((p.x - q.x) / d) * (0.8 - d) * 14 * dt; p.vz += ((p.z - q.z) / d) * (0.8 - d) * 14 * dt; }
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const run = Math.hypot(p.vx, p.vz);
      // Run where they are going; turn to the ball when they slow down or are about to kick.
      const aim = now.state === 'wind' && owner === p ? now.flight.to : null;
      const look = aim ? { x: aim.x - p.x, z: aim.z - p.z } : owner === p && p.keeper ? { x: 0, z: p.s } : { x: ball.x - p.x, z: ball.z - p.z };
      const go = aim ? 0 : smoothstep(run, 1.2, 2.6);
      const long = Math.hypot(look.x, look.z) || 1;
      const yaw = Math.atan2(lerp(look.x / long, p.vx / (run || 1), go), lerp(look.z / long, p.vz / (run || 1), go));
      const turn = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * (1 - Math.exp(-dt * (aim ? 14 : 7)));
      p.yaw += turn;
      p.spin = lerp(p.spin, turn / dt, 1 - Math.exp(-dt * 8));
      const ahead = p.vx * Math.sin(p.yaw) + p.vz * Math.cos(p.yaw);
      p.push = lerp(p.push, clamp((ax * Math.sin(p.yaw) + az * Math.cos(p.yaw)) * 0.06, -0.16, 0.16) + ahead * 0.022, 1 - Math.exp(-dt * 7));
      p.run = run;
      // Steps get longer with speed, so the feet do not slide. Backwards, they turn the other way.
      p.beat += (run * dt * 2 * Math.PI * (ahead < -0.3 ? -1 : 1)) / (1.15 + 0.42 * run);
      if (p.kick) { p.kick += dt / 0.62; if (p.kick >= 1) p.kick = 0; }
      if (p.keeper) dive(p, dt);
      const up = p.dive > 0 ? 1 : now.cheer && now.cheer === p.s ? 0.75 + 0.2 * Math.sin(now.clock * 7 + p.i) : owner === p && ball.y > 0.6 && now.state === 'own' ? 0.3 : 0;
      p.arms = lerp(p.arms, up, 1 - Math.exp(-dt * 9));
    }
  }
  function dive(p, dt) {
    if (p.mark && now.state === 'fly' && now.flight.t > 0.35 && p.dive === 0) {
      const over = (p.mark.x - p.x) * Math.cos(p.yaw) - (p.mark.z - p.z) * Math.sin(p.yaw);
      p.dive = 0.001;
      p.side = Math.sign(over) || 1;
      const reach = clamp((p.mark.x - p.x) * 1.1, -2.6, 2.6);
      Object.assign(p, { vx: reach * 1.5, vz: 0 });
    }
    if (!p.dive) return;
    p.mark = null;
    p.dive += dt / 2;
    if (p.dive >= 1) p.dive = 0;
  }
  let time = 0;
  return {
    all, ball, now,
    step(dt) {
      time += dt;
      if (now.kickoff > 0) {
        // Not before the ball has somebody at it.
        now.kickoff = Math.max(now.kickoff - dt, gap(now.owner, ball) > 1.1 ? 0.01 : 0);
        if (now.kickoff === 0) now.until = now.clock + 0.3;
      }
      if (now.fetch && gap(now.owner, ball) < 0.9) Object.assign(now, { fetch: false, until: now.clock + 1.2 });
      plan(time);
      moveAll(dt);
      moveBall(dt);
    },
  };
}

// Black patches at the twelve corners of an icosahedron, as on a classic ball.
function leather() {
  const f = (1 + Math.sqrt(5)) / 2;
  const spots = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) spots.push(new THREE.Vector3(0, a, b), new THREE.Vector3(a, b, 0), new THREE.Vector3(b, 0, a));
  spots.forEach((v) => v.normalize());
  const c = document.createElement('canvas');
  [c.width, c.height] = [128, 64];
  const ink = c.getContext('2d');
  const v = new THREE.Vector3();
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 128; x++) {
      const [a, b] = [(x / 128) * 2 * Math.PI, ((y + 0.5) / 64) * Math.PI];
      v.set(-Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b));
      ink.fillStyle = Math.max(...spots.map((s) => s.dot(v))) > 0.945 ? '#1B1E25' : '#FFFFFF';
      ink.fillRect(x, y, 1, 1);
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Shadows are the players themselves, pressed flat onto the grass along each light. The
// stencil keeps one light's shadow from darkening the same spot twice.
function caster(material, layer) {
  return new THREE.ShaderMaterial({
    uniforms: { to: { value: new THREE.Vector3(0, 1, 0) }, power: { value: 0 }, ...material },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    stencilWrite: true, stencilRef: layer, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: `uniform vec3 to; attribute float open; varying float k; varying float on;
${POSE.head}
void main() {
  vec3 transformed = position;
  ${POSE.set}
  ${POSE.move}
  vec4 p = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  float high = max(p.y - 0.02, 0.0);
  p.xz -= to.xz / max(to.y, 0.2) * high;
  p.y = 0.035;
  // Sharp at the feet, thinner towards the head.
  k = 1.0 - 0.55 * smoothstep(0.0, 2.0, high);
  on = open;
  gl_Position = projectionMatrix * viewMatrix * p;
}`,
    fragmentShader: 'uniform float power; varying float k; varying float on; void main() { gl_FragColor = vec4(0.0, 0.01, 0.02, power * k * on); }',
  });
}

export function buildMatch(scene, kits, floods) {
  const game = rules();
  const act = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);
  const open = new THREE.InstancedBufferAttribute(new Float32Array(COUNT).fill(1), 1);
  const cloth = running();
  const add = (mesh) => { mesh.frustumCulled = false; scene.add(mesh); return mesh; };
  const [meshes, coarse] = [true, false].map((fine) => runner(fine).slice(0, 3).map((g) => {
    g.setAttribute('act', act);
    const m = add(new THREE.InstancedMesh(g, cloth, COUNT));
    m.receiveShadow = true;
    return m;
  }));
  coarse.forEach((m, i) => { m.instanceMatrix = meshes[i].instanceMatrix; });
  const still = (g) => {
    const n = g.attributes.position.count;
    g.setAttribute('limb', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute('act', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
    g.setAttribute('open', new THREE.InstancedBufferAttribute(new Float32Array(1).fill(1), 1));
    return g;
  };
  const round = new THREE.SphereGeometry(0.13, 20, 14);
  const ball = add(new THREE.Mesh(round, new THREE.MeshLambertMaterial({ map: leather() })));

  // Layers 0 to 3 are the floodlight banks, 4 is the sun.
  const whole = runner(false)[3];
  whole.setAttribute('act', act);
  whole.setAttribute('open', open);
  const small = still(new THREE.SphereGeometry(0.13, 10, 7));
  const fixed = still(goalFrame());
  const poles = still(flagPoles());
  const bodies = new THREE.InstancedMesh(whole, undefined, COUNT);
  const one = new THREE.InstancedMesh(small, undefined, 1);
  const layers = Array.from({ length: 5 }, (_, n) => {
    const material = caster({}, n + 1);
    const parts = [[whole, COUNT], [small, 1], ...(n < 4 ? [[fixed, 1], [poles, 1]] : [])].map(([g, count], i) => {
      const m = add(new THREE.InstancedMesh(g, material, count));
      if (i < 2) m.instanceMatrix = (i ? one : bodies).instanceMatrix; else m.setMatrixAt(0, new THREE.Matrix4());
      m.renderOrder = 1;
      return m;
    });
    if (n < 4) material.uniforms.to.value.copy(floods[n].position).normalize();
    return { material, parts };
  });
  // Where a foot meets the grass no light gets in.
  const spot = document.createElement('canvas');
  spot.width = spot.height = 64;
  const ink = spot.getContext('2d');
  const fade = ink.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(0,0,0,.6)');
  fade.addColorStop(0.45, 'rgba(0,0,0,.28)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ink.fillStyle = fade;
  ink.fillRect(0, 0, 64, 64);
  const contact = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(spot), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), COUNT + 1));

  const m = new THREE.Matrix4();
  const turn = new THREE.Euler(0, 0, 0, 'YXZ');
  const axis = new THREE.Vector3();
  const roll = new THREE.Quaternion();
  function draw() {
    const { all, ball: b } = game;
    all.forEach((p, i) => {
      // A dive: off the ground, flat, and up again.
      const fall = flat(p);
      turn.set(p.push * (1 - fall), p.yaw, -clamp(p.spin * p.run * 0.012, -0.22, 0.22) - p.side * fall * 1.42);
      m.makeRotationFromEuler(turn).setPosition(p.x, 0.02 + fall * 0.16 + Math.sin(clamp(p.dive / 0.24, 0, 1) * Math.PI) * 0.55, p.z);
      meshes.forEach((mesh) => mesh.setMatrixAt(i, m));
      bodies.setMatrixAt(i, m);
      act.setXYZW(i, p.beat, p.dive ? 0.2 : clamp(p.run / 6.2, 0, 1.1), p.kick, p.arms);
      const wide = lerp(0.95, 1.7, fall);
      contact.setMatrixAt(i, m.makeScale(wide, 1, wide).setPosition(p.x, 0.028, p.z));
    });
    ball.position.set(b.x, b.y, b.z);
    one.setMatrixAt(0, m.makeTranslation(b.x, b.y, b.z));
    const near = clamp(1 - b.y / 2.5, 0.001, 1);
    contact.setMatrixAt(COUNT, m.makeScale(0.4 * near, 1, 0.4 * near).setPosition(b.x, 0.028, b.z));
    act.needsUpdate = contact.instanceMatrix.needsUpdate = bodies.instanceMatrix.needsUpdate = one.instanceMatrix.needsUpdate = true;
    meshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
  }
  const color = new THREE.Color();
  const skins = ['#E5B592', '#D9A785', '#C98F6C', '#EBC3A3', '#8A5A3E'];
  game.all.forEach((p, i) => {
    const official = i >= REFEREE;
    meshes[0].setColorAt(i, color.set(official ? '#22262E' : p.keeper ? (i ? '#C8E24A' : '#3FB878') : kits[i < 11 ? 0 : 1]));
    meshes[1].setColorAt(i, color.set(official ? '#15181E' : p.keeper ? '#20242C' : i < 11 ? '#F4F4F4' : '#1B2233'));
    meshes[2].setColorAt(i, color.set(skins[(i * 7) % (i % 6 === 4 ? 5 : 4)]));
  });
  coarse.forEach((m, i) => { m.instanceColor = meshes[i].instanceColor; });
  for (let i = 0; i < 300; i++) game.step(0.03);
  draw();

  let asked = 0;
  return {
    game,
    // Players are drawn in full only when one of them is near.
    detail(eye) {
      const near = game.all.some((p) => Math.hypot(p.x - eye.x, eye.y, p.z - eye.z) < 26);
      meshes.forEach((m) => { m.visible = near; });
      coarse.forEach((m) => { m.visible = !near; });
    },
    play(dt) {
      if (dt <= 0) return;
      game.step(dt);
      const { vx, vz } = game.ball;
      const speed = Math.hypot(vx, vz);
      if (speed > 0.05 && speed < 60) ball.quaternion.premultiply(roll.setFromAxisAngle(axis.set(vz / speed, 0, -vx / speed), (speed * dt) / 0.13));
      draw();
    },
    // How strong each floodlight's shadows are, and the sun's; `reach` tells whether it gets to a spot.
    shade(banks, sun, from, reach) {
      const total = banks.reduce((a, b) => a + b, 0);
      layers.forEach(({ material, parts }, n) => {
        const power = n < 4 ? banks[n] * 0.34 : sun;
        material.uniforms.power.value = power;
        parts.forEach((p) => { p.visible = power > 0.01; });
      });
      layers[4].material.uniforms.to.value.copy(from);
      contact.material.opacity = 0.85 - 0.25 * Math.min(total, 1);
      if (sun > 0.01 && reach) {
        // One player a frame is asked about, so it costs nothing.
        asked = (asked + 1) % COUNT;
        const p = game.all[asked];
        open.setX(asked, reach(p.x, p.z) ? 1 : 0);
        open.needsUpdate = true;
      }
    },
  };
}
