// What every stadium is furnished with: seats, the people in them, section names,
// benches, gates, rails and lamps. The numbers of one stadium are passed in.
import * as THREE from './three.js';
import { canvas, GRAIN, tall, tubes, typeface } from './shape.js';
import { CHEER, distant, dress, sitter, speck } from './people.js';

const { lerp } = THREE.MathUtils;

// A picture that is drawn again once the typeface has arrived.
export function print(w, h, draw) {
  const map = canvas(w, h, draw);
  map.anisotropy = 16;
  typeface('또직관 HWASEONG').then(() => { draw(map.image.getContext('2d'), w, h); map.needsUpdate = true; }, () => {});
  return map;
}
// A folding seat: rounded back, pan with a lip, and a bracket. `rough` keeps only what still
// shows from far away, and `flat` a pan and a back for across the ground. Vertex colours darken the parts light can't reach.
export function seatGeometry(rough, flat = false) {
  const w = 0.2;
  const quads = [];
  const quad = (a, b, c, d, low, high = low) => quads.push([[a, b, c, d], [low, low, high, high]]);
  quad([-w, 0.43, 0.2], [w, 0.43, 0.2], [w, 0.42, -0.19], [-w, 0.42, -0.19], 1, 0.6);
  if (!flat) quad([-w, 0.3, 0.16], [w, 0.3, 0.16], [w, 0.43, 0.2], [-w, 0.43, 0.2], 0.45, 0.85);
  if (rough) {
    quad([-w, 0.42, -0.18], [w, 0.42, -0.18], [w * 0.9, 0.84, -0.27], [-w * 0.9, 0.84, -0.27], 0.6, 1);
    if (!flat) quad([w, 0.36, -0.2], [-w, 0.36, -0.2], [-w * 0.9, 0.84, -0.3], [w * 0.9, 0.84, -0.3], 0.4, 0.8);
  } else {
    // The back in three bent panels and two heights, so its edge reads as round.
    const xs = [-1, -0.45, 0.45, 1];
    const front = (x, y) => [x * w * (y > 0.8 ? 0.86 : 1), y - (y > 0.8 && Math.abs(x) === 1 ? 0.05 : 0), -0.18 - (y - 0.42) * 0.22 + (Math.abs(x) === 1 ? 0.045 : 0)];
    for (let i = 0; i < 3; i++) {
      for (const [y0, y1, a, b] of [[0.42, 0.66, 0.6, 0.95], [0.66, 0.85, 0.95, 1.05]]) {
        const [p0, p1, p2, p3] = [front(xs[i], y0), front(xs[i + 1], y0), front(xs[i + 1], y1), front(xs[i], y1)];
        quad(p0, p1, p2, p3, a, b);
        const rear = ([x, y, z]) => [x, y, z - 0.03];
        quad(rear(p1), rear(p0), rear(p3), rear(p2), a * 0.6, b * 0.75);
        // The edge all round has the thickness of the shell.
        if (!i) quad(rear(p0), p0, p3, rear(p3), a * 0.8, b * 0.95);
        if (i === 2) quad(p1, rear(p1), rear(p2), p2, a * 0.8, b * 0.95);
        if (y1 > 0.8) quad(p3, p2, rear(p2), rear(p3), 1.1);
      }
    }
    quad([-w, 0.41, -0.18], [-w, 0.3, 0.12], [-w, 0.43, 0.2], [-w, 0.43, 0], 0.5, 0.8);
    quad([w, 0.3, 0.12], [w, 0.41, -0.18], [w, 0.43, 0], [w, 0.43, 0.2], 0.5, 0.8);
    quad([-0.05, 0, -0.16], [0.05, 0, -0.16], [0.05, 0.4, -0.08], [-0.05, 0.4, -0.08], 0.2, 0.35);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(quads.flatMap(([v]) => v.flat()), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(quads.flatMap(([, c]) => c.flatMap((k) => [k, k, k])), 3));
  g.setIndex(quads.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4)));
  g.computeVertexNormals();
  return g;
}

// Dull plastic. Where a seat is only a few points wide, the gaps between seats close and their
// light and dark parts even out; as single points they would flicker.
function plastic(side) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.tall = tall;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GRAIN}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
  float small = smoothstep(0.035, 0.11, grain(vec3(0.0, 0.5, 0.0)));
  vColor.rgb *= mix(1.0, 0.78 / max(color.r, 0.1), 0.8 * small);`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = mix(objectNormal, vec3(0.0, 0.75, 0.66), 0.7 * small);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.x *= 1.0 + 0.22 * small;');
  };
  return m;
}

// Seats are drawn in chunks, each in the shape that fits its distance.
const REACH = [22, 60, Infinity];
const dim = new THREE.Color('#333A49');
export function instancedSeats(seats, group, { seatColor, tint }) {
  const solid = plastic(THREE.FrontSide);
  const shapes = [[seatGeometry(true, true), plastic(THREE.DoubleSide)], [seatGeometry(true), solid], [seatGeometry(false), solid]];
  const chunks = new Map();
  seats.forEach((s, i) => {
    const key = `${s.patch ?? `${s.level}${s.back}`}-${Math.floor(((s.t / (2 * Math.PI) + 1) % 1) * 18)}`;
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(i);
  });
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  const pairs = [...chunks.values()].map((list) => {
    const far = new THREE.InstancedMesh(...shapes[0], list.length);
    list.forEach((i, k) => {
      const s = seats[i];
      far.setMatrixAt(k, m.makeRotationY(s.ry).setPosition(s.x, s.y, s.z));
      far.setColorAt(k, seatColor(s, i, color));
    });
    far.computeBoundingSphere();
    const others = shapes.slice(1).map((shape) => {
      const mesh = new THREE.InstancedMesh(...shape, list.length);
      mesh.instanceMatrix = far.instanceMatrix;
      mesh.instanceColor = far.instanceColor;
      mesh.boundingSphere = far.boundingSphere;
      mesh.visible = false;
      return mesh;
    });
    const all = [far, ...others];
    all.forEach((mesh) => { mesh.receiveShadow = true; });
    group.add(...all);
    return all.reverse();
  });
  const lists = [...chunks.values()];
  const places = new Map();
  lists.forEach((list, n) => list.forEach((i, k) => places.set(seats[i], [pairs[n], k])));
  let marked = null;
  const tone = new THREE.Color();
  const set = (seat, value) => {
    const [[one], k] = places.get(seat);
    one.setColorAt(k, value);
    one.instanceColor.needsUpdate = true;
  };
  return {
    detail: (eye) => pairs.forEach((all) => {
      const away = all[0].boundingSphere.distanceToPoint(eye);
      const fit = REACH.findIndex((reach) => away < reach);
      all.forEach((mesh, i) => { mesh.visible = i === fit; });
    }),
    // One section in its own colour and all others dark; without a section, as built.
    // The seat under the pointer turns white.
    mark(seat) {
      if (seat === marked) return;
      if (marked) set(marked, tone);
      marked = seat;
      if (!seat) return;
      const [[one], k] = places.get(seat);
      one.getColorAt(k, tone);
      set(seat, color.set('#FFFFFF'));
    },
    // At night everything else goes black; by day it only steps back.
    spotlight(chosen, dark = 1) {
      marked = null;
      lists.forEach((list, n) => {
        const [one] = pairs[n];
        list.forEach((i, k) => {
          const s = seats[i];
          if (!chosen) seatColor(s, i, color);
          else if (chosen.has(s)) color.set(s.section ? tint[s.zone] : '#8E9BB5').multiplyScalar(0.75);
          else seatColor(s, i, color).multiplyScalar(0.72).lerp(dim, 0.25 + 0.75 * dark);
          one.setColorAt(k, color);
        });
        one.instanceColor.needsUpdate = true;
      });
    },
  };
}

// Section names, in the colours of the club's own map. Each is a sprite to point at; what is
// seen is one picture of them all, drawn at once, which `step` keeps in line with the sprites.
export function sectionLabels(labels, tint, dark = '') {
  const group = new THREE.Group();
  const [W, H, ROW] = [192, 96, 10];
  const rows = Math.ceil(labels.length / ROW);
  const draw = (c) => {
    c.clearRect(0, 0, W * ROW, H * rows);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    labels.forEach(({ text, zone }, i) => {
      const [x, y] = [(i % ROW) * W, Math.floor(i / ROW) * H];
      c.fillStyle = tint[zone];
      c.beginPath();
      c.roundRect(x + 4, y + 8, 184, 80, 26);
      c.fill();
      c.fillStyle = zone === dark ? '#1B1B1B' : '#FFFFFF';
      c.font = '700 58px "IBM Plex Sans KR", sans-serif';
      c.font = `700 ${Math.min(58, (58 * 164) / c.measureText(text).width)}px "IBM Plex Sans KR", sans-serif`;
      c.fillText(text, x + 96, y + 51);
    });
  };
  const map = canvas(W * ROW, H * rows, draw);
  typeface(labels.map(({ text }) => text).join('')).then(() => { draw(map.image.getContext('2d')); map.needsUpdate = true; }, () => {});
  labels.forEach(({ zone, section, at: position }) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
    sprite.position.copy(position);
    sprite.scale.set(5.2, 2.6, 1);
    sprite.userData = { zone, section };
    // Seen by the pointer, not by the camera.
    sprite.layers.set(1);
    group.add(sprite);
  });

  const sheet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { map: { value: map } },
    vertexShader: `attribute vec3 spot; attribute vec4 look; varying vec2 at; varying float clear;
void main() {
  at = (vec2(mod(look.w, ${ROW}.0), floor(look.w / ${ROW}.0)) + vec2(uv.x, 1.0 - uv.y)) / vec2(${ROW}.0, ${rows}.0);
  at.y = 1.0 - at.y;
  clear = look.z;
  vec4 p = viewMatrix * vec4(spot, 1.0);
  p.xy += position.xy * look.xy;
  gl_Position = projectionMatrix * p;
}`,
    fragmentShader: `uniform sampler2D map; varying vec2 at; varying float clear;
void main() {
  gl_FragColor = texture2D(map, at);
  gl_FragColor.a *= clear;
  #include <colorspace_fragment>
}`,
  }), labels.length);
  const [spot, look] = [3, 4].map((n) => new THREE.InstancedBufferAttribute(new Float32Array(labels.length * n), n));
  sheet.geometry.setAttribute('spot', spot);
  sheet.geometry.setAttribute('look', look);
  sheet.frustumCulled = false;
  sheet.renderOrder = 2;
  const away = new THREE.Vector3();
  const order = group.children.map((n, i) => ({ n, i, far: 0 }));
  const step = (eye) => {
    sheet.visible = group.visible && group.children[0].visible;
    if (!sheet.visible) return;
    // The far ones first, and the one pointed at over all others.
    order.forEach((o) => { o.far = o.n.renderOrder * -1e4 + away.copy(o.n.position).distanceTo(eye); });
    order.sort((a, b) => b.far - a.far).forEach(({ n, i }, k) => {
      spot.setXYZ(k, n.position.x, n.position.y, n.position.z);
      look.setXYZW(k, n.scale.x, n.scale.y, n.material.opacity, i);
    });
    spot.needsUpdate = look.needsUpdate = true;
  };
  return Object.assign(group, { sheet, step });
}

// Across the ground heads, trousers and folds come closer to the shirt, and shirts to each other,
// as single points would flicker.
const EVEN = {
  color: `
  float small = smoothstep(0.04, 0.12, grain(vec3(0.0, 0.8, 0.0)));
  vec3 shirt = instanceColor.rgb * shine * 0.85;
  if (color.r > 1.5) vColor.rgb = mix(color.r > 3.5 ? vColor.rgb : cloth, shirt, 0.6 * small); else vColor.rgb = mix(vColor.rgb, shirt, 0.8 * small);
  cloth = mix(cloth, shirt, 0.6 * small);
  vColor.rgb = mix(vColor.rgb, vec3(0.2) * shine, 0.35 * small);`,
  turn: 'objectNormal = mix(objectNormal, vec3(0.0, 0.7, 0.7), 0.75 * small);',
};
// People sit in a shuffled list of seats, so showing the first n of them fills
// the stands evenly. The vertex shader makes them bounce.
// `queues` lists who comes: [which seats, how many of them fill, share of all people].
// `side` is 1 on seats of home supporters, -1 with the away side, else 0; `loyal` is the
// share of people in team colours on those three kinds of seats. `light` draws the far
// crowd with fewer faces and `full` keeps the drawn-in-full places for whoever sits nearest
// to the viewer; both are for stands with hardly an empty seat.
export function crowd(seats, limit, { pool, queues: kinds, side, first, loyal: colours, light = false, full = false }) {
  const order = seats.map((_, i) => i).filter((i) => kinds.some(([test]) => test(seats[i])));
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  // Seats in the order they fill: the middle of every stand first.
  const wish = new Float32Array(seats.length);
  order.forEach((i) => { wish[i] = random() + first(seats[i]); });
  const line = (test, share = 1) => {
    const all = order.filter((i) => test(seats[i])).sort((p, q) => wish[p] - wish[q]);
    return all.slice(0, Math.floor(all.length * share));
  };
  const queues = kinds.map(([test, full, share]) => ({ list: line(test, full), share, used: 0 }));
  const people = [];
  while (people.length < limit) {
    const left = queues.filter((q) => q.used < q.list.length);
    if (!left.length) break;
    const next = left.reduce((p, q) => (p.used / p.share <= q.used / q.share ? p : q));
    people.push(next.list[next.used]);
    next.used += 1;
  }
  let present = people.length;
  let busy = new Set();
  const uniforms = { time: { value: 0 }, night: { value: 0 }, tall };
  const person = (far = { color: '', turn: '' }) => dress({
    uniforms,
    head: `attribute vec2 mood; uniform float time; uniform float night;\n${GRAIN}${pool}`,
    color: `float pick = fract(mood.x * 1.73) * 4.0;
  cloth = pick < 1.6 ? vec3(0.03, 0.04, 0.075) : pick < 2.7 ? vec3(0.02, 0.02, 0.024) : pick < 3.4 ? vec3(0.13, 0.14, 0.16) : vec3(0.36, 0.29, 0.2);
  float shine = mix(1.0, pool(instanceMatrix[3].xz), night);
  vColor.rgb *= shine; cloth *= shine;${far.color}`,
    turn: far.turn,
    move: '// Supporters bounce to the song; everyone else only shifts a little.\ntransformed.y += max(0.0, sin(time * 5.0 + mood.x * 0.25)) * mood.y * 0.16 + sin(time * 1.4 + mood.x * 3.0) * 0.012;',
  });
  const mood = new Float32Array(people.length * 2);
  people.forEach((i, k) => { mood[k * 2] = random() * 6.28; mood[k * 2 + 1] = seats[i].home || seats[i].away ? 1 : 0; });
  const g = speck();
  g.setAttribute('mood', new THREE.InstancedBufferAttribute(mood, 2));
  const all = new THREE.InstancedMesh(g, person(EVEN), people.length);
  all.frustumCulled = false;
  // Everyone within a few metres of the viewer is drawn in full, the next rows a little simpler.
  // Beyond them it is a plain body with a head, and across the ground a speck.
  const rings = [[4.5, full ? 90 : 70, true], [15, full ? 700 : 480, false], [36, 3200]].map(([reach, room, fine]) => {
    const mesh = (g) => {
      g.setAttribute('mood', new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2));
      const one = new THREE.InstancedMesh(g, person(), room);
      one.frustumCulled = false;
      one.count = 0;
      return one;
    };
    if (fine === undefined) {
      const { body, head } = distant(light);
      const plain = [mesh(body), mesh(head)];
      return { reach, room, n: 0, plain, meshes: plain };
    }
    const set = sitter(fine);
    const r = { reach, room, n: 0, bodies: set.bodies.map(mesh), hands: set.hands.map(mesh), face: mesh(set.face), hairs: set.hairs.map(mesh), scarf: mesh(set.scarf) };
    r.meshes = [...r.bodies, ...r.hands, r.face, ...r.hairs, r.scarf];
    return r;
  });
  const close = rings.flatMap((r) => r.meshes);
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  const skins = ['#F0C4A4', '#E8B998', '#DDA582', '#F4CDB0'];
  people.forEach((i, k) => {
    const s = seats[i];
    m.makeRotationY(s.ry + (random() - 0.5) * 0.5).setPosition(s.x, s.y, s.z);
    all.setMatrixAt(k, m);
  });
  const loyal = [];
  const casual = ['#F1F2F4', '#2B2F38', '#5C6675', '#D8CDBB', '#1C2333', '#8892A0'];
  const paint = (homeColor, awayColor) => {
    let n = 1;
    const next = () => { n = (n * 48271) % 2147483647; return n / 2147483647; };
    people.forEach((i, k) => {
      const team = side(seats[i]);
      const fan = colours[team + 1];
      const pick = next();
      loyal[k] = pick < fan;
      const shade = 0.82 + next() * 0.3;
      color.set(pick < fan ? (team < 0 ? awayColor : homeColor) : casual[Math.floor(next() * casual.length)]).multiplyScalar(shade);
      all.setColorAt(k, color);
    });
    all.instanceColor.needsUpdate = true;
  };
  let shown = true;
  // An empty set would still cost a call.
  const see = () => { all.visible = shown; close.forEach((mesh) => { mesh.visible = shown && mesh.count > 0; }); };
  return {
    meshes: [all, ...close],
    uniforms,
    paint,
    most: people.length,
    // Call `clear` afterwards, so the people near the viewer follow.
    fill(n) {
      present = Math.min(n, people.length);
      all.count = present;
    },
    show(on) { shown = on; see(); },
    // Seats whose people are drawn elsewhere. Call `clear` afterwards.
    spare(set) { busy = set; },
    // The viewer's own seat is empty, and everyone within a few metres is drawn in full.
    clear(seat) {
      rings.forEach((r) => { r.n = 0; r.meshes.forEach((mesh) => { mesh.count = 0; }); });
      const put = (mesh, k, c) => {
        const n = mesh.count;
        mesh.count += 1;
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, c);
        mesh.geometry.attributes.mood.setXY(n, mood[k * 2], mood[k * 2 + 1]);
      };
      const away = (k) => { const s = seats[people[k]]; return (s.x - seat.x) ** 2 + (s.y - seat.y) ** 2 + (s.z - seat.z) ** 2; };
      const turns = people.map((_, k) => k);
      if (full && seat) { const far = turns.map(away); turns.sort((a, b) => far[a] - far[b]); }
      turns.forEach((k) => {
        const s = seats[people[k]];
        const gap = seat ? Math.hypot(s.x - seat.x, s.y - seat.y, s.z - seat.z) : 99;
        // The seats right beside the viewer stay free, or a head would fill half the picture.
        const gone = gap <= 0.3 || busy.has(s) || (gap < 1.7 && Math.abs(s.y - seat.y) < 0.1);
        const ring = k < present && !gone && rings.find((r) => gap < r.reach && r.n < r.room);
        if (ring) {
          const turn = ((k * 0.618) % 1) * 0.6 - 0.3;
          const size = 0.93 + ((k * 0.37) % 1) * 0.12;
          m.makeRotationY(s.ry + turn).scale(new THREE.Vector3(size, size, size)).setPosition(s.x, s.y, s.z);
          ring.n += 1;
          color.set(skins[(k * 7) % skins.length]);
          if (ring.plain) {
            put(ring.plain[1], k, color);
            all.getColorAt(k, color);
            put(ring.plain[0], k, color);
          } else {
            const supports = mood[k * 2 + 1] > 0;
            const pose = supports ? [1, CHEER, 0, CHEER, 1][k % 5] : [0, 0, 1, 0, 2, 0, 0][k % 7];
            const style = (k * 5 + Math.floor(k / 9)) % 9;
            put(ring.hands[pose], k, color);
            put(ring.face, k, color);
            all.getColorAt(k, color);
            put(ring.bodies[pose], k, color);
            const fan = loyal[k];
            if (fan && k % (supports ? 2 : 3) === 0) put(ring.scarf, k, color);
            const hair = style < 3 ? 0 : style < 5 ? 1 : style < 8 ? 2 : 3;
            if (hair < 3 || !fan) color.set(hair < 3 ? ['#2A2321', '#3A2921', '#1F1C1D', '#53392A', '#77726D', '#2E2624'][(k * 7) % 6] : '#20252F');
            put(ring.hairs[hair], k, color);
          }
        }
        m.makeRotationY(s.ry).setPosition(s.x, ring || gone ? -50 : s.y, s.z);
        all.setMatrixAt(k, m);
      });
      all.instanceMatrix.needsUpdate = true;
      see();
      close.forEach((mesh) => {
        if (!mesh.instanceColor) return;
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = mesh.geometry.attributes.mood.needsUpdate = true;
      });
    },
  };
}

// Team benches: white ribs bent over clear panes, a white strip along the back, a row
// of bucket seats, and between them the fourth official's small one with a table.
// `x` is where their backs stand, `rows` the benches and `table` the middle of the table.
export function dugouts(group, { x: X, rows, table }) {
  const white = new THREE.MeshLambertMaterial({ color: '#F1F3F5' });
  const glass = new THREE.MeshStandardMaterial({ color: '#CFE3EC', transparent: true, opacity: 0.28, roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const profile = [[0, 0.12], [0, 0.95], [0.03, 1.45], [0.2, 1.85], [0.55, 2.12], [1, 2.25], [1.65, 2.3]];
  const [bars, thin] = [[], []];
  const put = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; group.add(mesh); return mesh; };
  const strip = (name) => new THREE.MeshLambertMaterial({ map: canvas(2048, 80, (c) => {
    c.fillStyle = '#FBFBFB';
    c.fillRect(0, 0, 2048, 80);
    c.fillStyle = '#17191E';
    c.font = '700 44px "IBM Plex Sans KR", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) c.fillText(name, 128 + i * 256, 42);
  }) });
  const plain = new THREE.MeshLambertMaterial({ color: '#F4F4F4', side: THREE.BackSide });
  const people = [];
  const seats = [];
  for (const { z, long, seat, bib, sign } of rows) {
    const from = z - long / 2;
    const spot = ([x, y], at) => new THREE.Vector3(X + x, y, at);
    for (let i = 0; i <= long; i++) {
      for (let k = 1; k < profile.length; k++) bars.push([spot(profile[k - 1], from + i), spot(profile[k], from + i)]);
      thin.push([spot([0, 0.12], from + i), spot([1.65, 0.12], from + i)]);
      if (i === 0 || i === long) bars.push([spot([1.65, 0.05], from + i), spot([1.65, 2.3], from + i)]);
    }
    for (const p of [[0, 0.12], [0, 0.95], [0.03, 1.45], [0.55, 2.12], [1.65, 2.3], [1.65, 0.12]]) thin.push([spot(p, from), spot(p, from + long)]);
    // Panes follow the ribs; the strip with the name fills the third bay.
    const pane = (a, b, material) => {
      const g = new THREE.PlaneGeometry(1, 1, 1, 1);
      const v = g.attributes.position;
      [[b, 0], [b, 1], [a, 0], [a, 1]].forEach(([p, e], i) => v.setXYZ(i, X + p[0], p[1], from + e * long));
      g.computeVertexNormals();
      group.add(new THREE.Mesh(g, material));
    };
    for (let k = 1; k < profile.length; k++) {
      pane(profile[k - 1], profile[k], k === 2 ? strip(sign) : glass);
      if (k === 2) pane(profile[1], profile[2], plain);
    }
    for (const end of [from, from + long]) {
      const side = new THREE.Shape([...profile, [1.65, 2.3], [1.1, 1.5], [0.75, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)));
      group.add(new THREE.Mesh(new THREE.ShapeGeometry(side).translate(X, 0, end), glass));
    }
    put(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, long), new THREE.MeshLambertMaterial({ color: '#8C939B' })), X + 0.82, 0.09, z);
    const n = Math.floor(long / 0.62);
    for (let i = 0; i < n; i++) {
      const at = z + (i - (n - 1) / 2) * 0.62;
      seats.push([X + 0.5, at, seat]);
      if ((i * 7) % 10 < 7) people.push([X + 0.5, at, bib]);
    }
  }
  group.add(tubes(bars, 0.032, white), tubes(thin, 0.02, white));
  const q = new THREE.Matrix4();
  const color = new THREE.Color();
  const face = Math.PI / 2;
  const chairs = new THREE.InstancedMesh(seatGeometry(false), new THREE.MeshLambertMaterial({ vertexColors: true }), seats.length);
  seats.forEach(([x, z, c], i) => {
    chairs.setMatrixAt(i, q.makeRotationY(face).scale(new THREE.Vector3(1.25, 1.1, 1.1)).setPosition(x, 0.14, z));
    chairs.setColorAt(i, color.set(c));
  });
  group.add(chairs);
  // Two officials sit at the table, next to the small bench.
  const crew = [...people, [X + 0.6, table - 0.4, '#2F3D55'], [X + 0.6, table + 0.4, '#E9EBEE']];
  const suit = dress();
  const drawn = [true, false].map((fine) => {
    const figure = sitter(fine);
    return [figure.bodies[0], figure.hands[0], figure.face, figure.hairs[0]].map((g, j) => {
      const mesh = new THREE.InstancedMesh(g, suit, crew.length);
      crew.forEach(([x, z, c], i) => {
        mesh.setMatrixAt(i, q.makeRotationY(face + Math.sin(i * 5) * 0.25).setPosition(x + 0.05, 0.14, z));
        mesh.setColorAt(i, color.set(j === 0 ? c : j < 3 ? ['#F0C4A4', '#DDA582', '#E8B998'][i % 3] : ['#2E2825', '#443026', '#332C2A'][i % 3]));
      });
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    });
  });
  put(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.78, 2), new THREE.MeshLambertMaterial({ color: '#1B2742' })), X + 1.55, 0.4, table);
  for (const z of [table - 0.4, table + 0.4]) put(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.46), new THREE.MeshLambertMaterial({ color: '#8B7B66' })), X + 0.55, 0.28, z);
  // People on the benches are drawn in full only for someone near.
  const detail = (eye) => {
    const near = crew.some(([x, z]) => Math.hypot(x - eye.x, eye.y, z - eye.z) < 16);
    drawn.forEach((meshes, i) => meshes.forEach((mesh) => { mesh.visible = near === !i; }));
  };
  detail({ x: 0, y: 99, z: 0 });
  return detail;
}

export function gateBoxes(gates, group, { at, facing }, colors) {
  const dark = new THREE.MeshBasicMaterial({ color: '#14171D' });
  const wall = new THREE.MeshLambertMaterial({ color: '#94979A' });
  for (const g of gates) {
    const off = g.tier.off + g.row * g.tier.tread;
    const y = g.tier.y + g.row * g.tier.rise;
    const depth = 5 * g.tier.tread;
    const box = new THREE.Group();
    const color = colors[g.zone];
    const paint = new THREE.MeshLambertMaterial({ color });
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.14, depth), wall);
    top.position.set(0, 2.05, -depth / 2);
    box.add(top);
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2, depth), wall);
      cheek.position.set(s * 1.62, 1, -depth / 2);
      box.add(cheek);
    }
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.5), dark);
    hole.position.set(0, 0.75, -0.5);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.72, 0.5), paint);
    lintel.position.set(0, 1.72, -0.24);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.72), new THREE.MeshLambertMaterial({
      map: canvas(330, 72, (c) => {
        c.fillStyle = color;
        c.fillRect(0, 0, 330, 72);
        c.fillStyle = '#fff';
        c.textBaseline = 'middle';
        c.font = '500 27px "IBM Plex Sans KR", sans-serif';
        // Some grounds number their gates; elsewhere the plate has the letter of the section.
        const letter = typeof g.number === 'string';
        if (!letter) c.fillText('GATE', 78, 43);
        c.font = `700 ${letter ? 66 : 56}px "IBM Plex Sans KR", sans-serif`;
        c.fillText(String(g.number), letter ? 148 : 166, 39);
      }),
    }));
    sign.position.set(0, 1.72, 0.03);
    sign.visible = g.number !== undefined;
    box.add(hole, lintel, sign);
    at(g.t, off, y, box.position);
    box.rotation.y = facing(g.t);
    group.add(box);
  }
}

// A metal handrail on a low wall: posts two metres apart and four bars.
export function handrail({ at }, bars, t0, t1, y, tall = 0.84) {
  const off = 0.05;
  const n = Math.max(1, Math.round((at(t0, off).distanceTo(at(lerp(t0, t1, 0.5), off)) + at(lerp(t0, t1, 0.5), off).distanceTo(at(t1, off))) / 2));
  for (let i = 0; i <= n; i++) {
    const t = lerp(t0, t1, i / n);
    bars.push([at(t, off, y), at(t, off, y + tall)]);
    if (i < n) for (const h of [0.25, 0.5, 0.75, 1].map((k) => k * tall)) bars.push([at(t, off, y + h), at(lerp(t0, t1, (i + 1) / n), off, y + h)]);
  }
}

// Stained concrete, laid over everything that people walk on.
export function concreteMap() {
  const grain = canvas(512, 512, (c) => {
    c.fillStyle = '#E4E3E0';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) {
      // Changing the colour takes longer than the dab itself.
      if (i % 1300 === 0) { const k = 150 + (i / 1300) * 4.7; c.fillStyle = `rgba(${k},${k},${k - 6},.22)`; }
      c.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 2);
    }
    for (let i = 0; i < 34; i++) {
      const x = Math.random() * 512;
      const g = c.createLinearGradient(x, 0, x + 18, 0);
      g.addColorStop(0, 'rgba(80,78,72,0)');
      g.addColorStop(0.5, 'rgba(80,78,72,.13)');
      g.addColorStop(1, 'rgba(80,78,72,0)');
      c.fillStyle = g;
      c.fillRect(x, 0, 18, 512);
    }
  });
  grain.wrapS = THREE.RepeatWrapping;
  grain.wrapT = THREE.RepeatWrapping;
  return grain;
}

// Blades of grass and grit of the track, too fine for the painted picture.
export function fineMap() {
  const fine = canvas(256, 256, (c) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},.2)`; c.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 2 + Math.random() * 5); }
  });
  fine.colorSpace = THREE.NoColorSpace;
  fine.wrapS = THREE.RepeatWrapping;
  fine.wrapT = THREE.RepeatWrapping;
  return fine;
}

// Printed cloth for seat covers: a hem with eyelets, and the soft shade of the rows underneath.
export function coverCloth(wide, h, base, ink, draw) {
  const map = print(wide, h, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, wide, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = ink;
    draw(c, h);
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.lineWidth = 5;
    c.strokeRect(22, 22, wide - 44, h - 44);
    c.fillStyle = 'rgba(255,255,255,.8)';
    for (let x = 11; x < wide; x += 84.75) for (const y of [11, h - 11]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,.05)';
    for (let y = 0; y < h; y += 114) c.fillRect(0, y, wide, 26);
  });
  return new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0.07 });
}
