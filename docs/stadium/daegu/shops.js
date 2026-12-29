// The ground floor under the stands of 대구iM뱅크PARK, open to the street on days without a
// match: the club's shop beside gate 5 in the east, a cafe on its other side, and places to eat
// along the rest. These three are where photos of October 2026 show them; the kinds of the other
// shops, and where gates 4 and 6 are, are guesses, so they carry no names.
import * as THREE from '../three.js';
import { tubes } from '../shape.js';
import { ticket } from '../field.js';
import { print } from '../parts.js';
import { sheets } from './ring.js';

const both = { side: THREE.DoubleSide };
const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });
const chance = (i, k = 1) => { const n = Math.sin(i * 12.9898 * k + k * 4.1) * 43758.5453; return n - Math.floor(n); };
const FACE = '"IBM Plex Sans KR", sans-serif';
const [FRONT, HIGH] = [20.8, 4.2];
const PX = 72;

const write = (c, words, x, y, size, ink, align = 'center', wide = 9999) => { c.fillStyle = ink; c.font = `700 ${size}px ${FACE}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(words, x, y, wide); };
// A sign that shines: a soft glow under sharp letters.
const neon = (c, words, x, y, size, ink, wide) => { c.save(); c.shadowColor = ink; c.shadowBlur = size * 0.5; write(c, words, x, y, size, ink, 'center', wide); c.shadowBlur = 0; c.restore(); };
const shirt = (c, x, y, s, paper, ink) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = paper; c.strokeStyle = ink; c.lineWidth = 0.05; c.beginPath(); [[-0.2, 0], [-0.5, 0.14], [-0.62, 0.52], [-0.42, 0.58], [-0.36, 0.38], [-0.36, 1.15], [0.36, 1.15], [0.36, 0.38], [0.42, 0.58], [0.62, 0.52], [0.5, 0.14], [0.2, 0]].forEach(([p, q]) => c.lineTo(p, q)); c.closePath(); c.fill(); c.stroke(); c.restore(); };
const room = (c, w, h, top, low) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, low); c.fillStyle = g; c.fillRect(0, 0, w, h); };
// Panes in thin frames over what is inside, with a pair of doors.
function glazing(c, w, y, h, pane, frame, doors, start = 0) {
  c.fillStyle = 'rgba(190,215,235,.1)';
  for (let x = 0; x < w; x += pane) { c.beginPath(); c.moveTo(x + pane * 0.5, y); c.lineTo(x + pane * 0.85, y); c.lineTo(x + pane * 0.35, h); c.lineTo(x, h); c.fill(); }
  c.fillStyle = frame;
  for (let x = start; x <= w; x += pane) c.fillRect(x - 3, y, 6, h - y);
  c.fillRect(0, y - 4, w, 8);
  c.fillRect(0, h - 10, w, 10);
  for (const x of doors) { c.strokeStyle = frame; c.lineWidth = 9; c.strokeRect(x - 66, h - 172, 132, 172); c.fillRect(x - 3, h - 172, 6, 172); c.fillStyle = '#E8ECEF'; c.fillRect(x - 16, h - 104, 4, 40); c.fillRect(x + 12, h - 104, 4, 40); c.fillStyle = frame; }
}

function clubShop(kit) {
  return (c, w, h) => {
    room(c, w, h, '#F4F6F8', '#8E979F');
    // Light strips, shirts on the back wall, scarves, and tables with folded clothes.
    c.fillStyle = '#FFFFFF';
    for (let x = 40; x < w; x += 190) c.fillRect(x, 74, 120, 6);
    c.fillStyle = '#D9E4EC';
    c.fillRect(0, 96, w, 108);
    for (let i = 0; i * 47 < w - 40; i++) { const n = i % 9; if (n > 6) { for (let k = 0; k < 4; k++) { c.fillStyle = [kit, '#1C3C74', '#FFFFFF', kit][k]; c.fillRect(i * 47 + 12 + k * 9, 106, 7, 84); } } else shirt(c, i * 47 + 34, 108, 38, n < 4 ? kit : n < 6 ? '#F6F8FA' : '#1C3C74', '#2C4258'); }
    for (let x = 60; x < w - 120; x += 210) { c.fillStyle = '#C49A6A'; c.fillRect(x, 238, 130, 9); c.fillStyle = '#6E5339'; c.fillRect(x + 6, 247, 5, 50); c.fillRect(x + 119, 247, 5, 50); for (let k = 0; k < 4; k++) { c.fillStyle = [kit, '#F6F8FA', '#1C3C74', kit][k]; c.fillRect(x + 8 + k * 30, 224, 26, 14); } }
    for (const x of [w * 0.37, w * 0.44, w * 0.73]) { c.fillStyle = '#E6DCD2'; c.beginPath(); c.arc(x, 166, 10, 0, 7); c.fill(); shirt(c, x, 178, 48, kit, '#2C4258'); c.fillStyle = '#25364E'; c.fillRect(x - 16, 233, 13, 56); c.fillRect(x + 3, 233, 13, 56); }
    glazing(c, w, 62, h, 118, '#1D2126', [w * 0.25, w * 0.86]);
    c.fillStyle = '#121418';
    c.fillRect(0, 0, w, 58);
    write(c, 'DAEGU FC TEAM STORE', w * 0.81, 30, 38, '#FFFFFF', 'center', w * 0.36);
    ticket(c, 56, 30, 30, '#FFFFFF', '#121418');
    write(c, '또직관', 92, 31, 30, '#FFFFFF', 'left');
    // A line of blue light round the front.
    c.save();
    c.strokeStyle = '#5FB4FF';
    c.lineWidth = 5;
    c.shadowColor = '#3E9BFF';
    c.shadowBlur = 14;
    c.strokeRect(5, 56, w - 10, h - 58);
    c.restore();
  };
}
function cafe(c, w, h) {
  room(c, w, h, '#4A3A2A', '#241A12');
  for (let x = 40; x < w; x += 96) { c.save(); c.shadowColor = '#FFD48A'; c.shadowBlur = 22; c.fillStyle = '#FFE2A8'; c.beginPath(); c.arc(x, 108 + (x % 3) * 6, 8, 0, 7); c.fill(); c.restore(); c.fillStyle = '#17120D'; c.fillRect(x - 1, 60, 2, 42); }
  // The counter with its machine, red sofas and tables.
  c.fillStyle = '#6B4A2C';
  c.fillRect(w * 0.36, 206, w * 0.26, 90);
  c.fillStyle = '#D8DCDE';
  c.fillRect(w * 0.4, 176, 62, 30);
  c.fillStyle = '#F3E9D2';
  for (let k = 0; k < 4; k++) c.fillRect(w * 0.37 + k * 78, 130, 66, 34);
  for (const x of [0.05, 0.2, 0.68, 0.84]) { c.fillStyle = '#A8322A'; c.fillRect(w * x, 226, 128, 26); c.fillRect(w * x, 200, 128, 22); c.fillStyle = '#8C6A45'; c.fillRect(w * x + 24, 262, 80, 7); c.fillRect(w * x + 60, 262, 7, 36); }
  c.fillStyle = '#2C5B37';
  for (const x of [0.025, 0.33, 0.64, 0.97]) for (let k = 0; k < 9; k++) { c.beginPath(); c.ellipse(w * x + Math.cos(k * 2.4) * 17, 232 + Math.sin(k * 2.4) * 22, 17, 7, k, 0, 7); c.fill(); }
  glazing(c, w, 62, h, 156, '#14231A', [w * 0.5]);
  c.fillStyle = '#0E2116';
  c.fillRect(0, 0, w, 58);
  neon(c, 'GOVA SON', w * 0.27, 31, 48, '#37E36B', w * 0.4);
}
// A place to eat: [name, colour of the sign, ink, dishes].
const eatery = (name, paper, ink, menu) => (c, w, h) => {
  room(c, w, h, '#F1D9AA', '#8A6236');
  c.fillStyle = '#FFF4D6';
  for (let x = 30; x < w; x += 130) c.fillRect(x, 74, 84, 7);
  // The menu over the kitchen, then tables with stools.
  menu.forEach((dish, i) => { const x = w * 0.08 + i * w * 0.23; c.fillStyle = '#FFFDF6'; c.fillRect(x, 96, w * 0.19, 44); write(c, dish, x + w * 0.095, 119, 24, '#3A2A1C', 'center', w * 0.17); });
  c.fillStyle = '#C9CED1';
  c.fillRect(0, 168, w, 36);
  for (let x = 24; x < w - 60; x += 112) { c.fillStyle = '#5E3F25'; c.fillRect(x, 236, 82, 8); c.fillRect(x + 37, 244, 8, 50); c.fillStyle = '#B23A2E'; c.fillRect(x - 6, 262, 20, 7); c.fillRect(x + 68, 262, 20, 7); c.fillStyle = '#2E2A28'; c.fillRect(x + 2, 269, 4, 26); c.fillRect(x + 76, 269, 4, 26); }
  glazing(c, w, 66, h, w * 0.23, '#2A2522', [w * 0.75], w * 0.06);
  c.fillStyle = paper;
  c.fillRect(0, 0, w, 62);
  neon(c, name, w * 0.5, 33, 46, ink, w * 0.86);
};
const gate = (name, left, right, kit) => (c, w, h) => {
  c.fillStyle = '#B9B4A8';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#23272A';
  c.fillRect(34, 66, w - 68, h - 66);
  // A rolling shutter of thin bars.
  c.fillStyle = '#6F767A';
  for (let y = 72; y < h; y += 9) c.fillRect(34, y, w - 68, 3);
  c.fillStyle = '#8C9397';
  for (let x = 34; x < w - 30; x += (w - 68) / 6) c.fillRect(x - 2, 66, 5, h - 66);
  c.fillStyle = kit;
  c.fillRect(w * 0.2, 12, w * 0.6, 44);
  c.fillStyle = '#14283F';
  for (const [x, n, s] of [[0.235, left, -1], [0.765, right, 1]]) { c.beginPath(); c.moveTo(w * x - 16, 18); c.lineTo(w * x + 16, 18); c.lineTo(w * x + 16 + (s > 0 ? 8 : 0), 34); c.lineTo(w * x + 16, 50); c.lineTo(w * x - 16, 50); c.lineTo(w * x - 16 - (s < 0 ? 8 : 0), 34); c.fill(); write(c, n, w * x, 35, 24, '#FFFFFF'); c.fillStyle = '#14283F'; }
  write(c, name, w * 0.5, 35, 32, '#14283F', 'center', w * 0.42);
};
const plain = (c, w, h) => {
  c.fillStyle = '#C6C0B2';
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(60,60,60,.18)';
  for (let x = 0; x < w; x += 158) c.fillRect(x, 0, 2, h);
  c.fillStyle = '#8D9496';
  c.fillRect(w * 0.42, h - 160, 84, 160);
  c.fillStyle = '#5B6165';
  c.fillRect(w * 0.42 + 66, h - 84, 8, 8);
};

export function buildShops(group, { there, bay, bays, open, kit }) {
  const own = [];
  const add = (mesh, cast = false) => { mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  // A front over `n` bays from bay `i`; the picture reads from the left of who looks at it.
  const front = (places, wide, draw, glow) => {
    const list = [];
    const uv = [];
    for (const i of places) {
      const parts = wide * 3;
      for (let k = 0; k < parts; k++) {
        const [a, b] = [k, k + 1].map((n) => (i + (n * wide) / parts) * bay);
        list.push([there(b, FRONT, 0), there(a, FRONT, 0), there(a, FRONT, HIGH), there(b, FRONT, HIGH)]);
        uv.push([1 - (k + 1) / parts, 0], [1 - k / parts, 0], [1 - k / parts, 1], [1 - (k + 1) / parts, 1]);
      }
    }
    const w = Math.round(wide * bay * PX);
    const map = print(w, Math.round(HIGH * PX), (c, x, y) => { c.save(); draw(c, x ?? w, y ?? Math.round(HIGH * PX)); c.restore(); });
    const material = lambert('#FFFFFF', { ...both, map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0 });
    material.userData.glow = glow;
    own.push(material);
    const g = sheets(list);
    uv.forEach(([u, v], k) => g.attributes.uv.setXY(k, u, v));
    add(new THREE.Mesh(g, material));
  };
  const all = new Set(Array.from({ length: bays }, (_, i) => i).filter((i) => open((i + 0.5) * bay)));
  const take = (i, wide, draw, glow = 1) => { for (let k = 0; k < wide; k++) all.delete((i + k + bays) % bays); front([i], wide, draw, glow); };
  take(0, 1, gate('GATE 5 (E)', '4', '6', kit), 0.25);
  take(-2, 2, clubShop(kit));
  take(1, 2, cafe);
  take(-6, 1, gate('GATE 6', '5', '7', kit), 0.25);
  take(5, 1, gate('GATE 4', '3', '5', kit), 0.25);
  take(-4, 1, eatery('치킨 · 맥주', '#13251A', '#46E070', ['후라이드', '양념', '생맥주', '감자튀김']));
  take(-5, 1, eatery('고깃집', '#2A1211', '#FF5A46', ['삼겹살', '목살', '막창', '볶음밥']));
  take(3, 1, eatery('분식', '#FFC93C', '#7A2413', ['떡볶이', '납작만두', '순대', '김밥']));
  take(4, 1, eatery('국밥', '#F4EEE0', '#1F2D4A', ['돼지국밥', '순대국', '수육', '소주']));
  take(6, 1, eatery('카페', '#2A3B52', '#FFFFFF', ['아메리카노', '라떼', '에이드', '케이크']));
  take(8, 1, eatery('편의점', '#1D6FC4', '#FFFFFF', ['김밥', '라면', '음료', '간식']));
  front([...all], 1, plain, 0.12);

  // Round columns carry the white band; the club's cloth is wrapped round those in the east.
  const [columns, wraps] = [[], []];
  for (let i = 0; i < bays; i++) if (open(i * bay)) { columns.push([there(i * bay, 24.7), there(i * bay, 24.7, HIGH)]); if (Math.min(i, bays - i) < 8) wraps.push([there(i * bay, 24.7, 0.35), there(i * bay, 24.7, 3.3)]); }

  // Paving with dark bands, and beds of grass with trees at the kerb.
  const paved = print(256, 256, (c) => {
    c.fillStyle = '#A9A8A4';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(70,72,76,.22)';
    for (let i = 0; i < 16; i++) { c.fillRect(0, i * 16, 256, 1); c.fillRect(i * 16, 0, 1, 256); }
    c.fillStyle = '#6D6E70';
    c.fillRect(0, 0, 20, 256);
    c.fillRect(128, 0, 12, 256);
  });
  paved.wrapS = paved.wrapT = THREE.RepeatWrapping;
  const ground = lambert('#FFFFFF', { ...both, map: paved, emissive: '#2E2E2D' });
  const post = lambert('#D3D5D6', { emissive: '#333333' });
  const wrapped = lambert(kit, { emissive: '#17384C' });
  const [street, beds] = [[], []];
  for (let i = 0; i < bays; i++) if (open((i + 0.5) * bay)) for (let k = 0; k < 2; k++) { const [a, b] = [(i + k / 2) * bay, (i + (k + 1) / 2) * bay]; street.push([there(b, 31.4, 0.04), there(a, 31.4, 0.04), there(a, 15.5, 0.04), there(b, 15.5, 0.04)]); }
  add(tubes(columns, 0.46, post), true);
  add(tubes(wraps, 0.49, wrapped));
  add(new THREE.Mesh(sheets(street), ground));
  const [trunks, tops] = [[], []];
  for (const i of [-6, -4, -3, 0, 1, 3, 4, 6]) {
    const [a, b] = [(i - 0.32) * bay, (i + 0.32) * bay];
    beds.push([there(b, 34, 0.1), there(a, 34, 0.1), there(a, 31.6, 0.1), there(b, 31.6, 0.1)]);
    const p = there(i * bay, 32.8);
    const crown = p.clone().setY(3.4);
    trunks.push([p, crown]);
    for (let k = 0; k < 4; k++) { const a1 = k * 1.6 + i; const tip = crown.clone().add(new THREE.Vector3(Math.cos(a1) * 1.4, 1.3, Math.sin(a1) * 1.4)); trunks.push([crown, tip]); }
    for (let k = 0; k < 7; k++) { const a1 = k * 0.9 + i; tops.push([p.x + (k ? Math.cos(a1) * 1.5 : 0), 4.9 + (k % 3) * 0.55 + (k ? 0 : 0.7), p.z + (k ? Math.sin(a1) * 1.5 : 0), 1.15 + chance(i * 7 + k) * 0.5]); }
  }
  add(new THREE.Mesh(sheets(beds), lambert('#7E9A4C', both)));
  add(tubes(trunks, 0.11, lambert('#6E5B49')), true);
  const m = new THREE.Matrix4();
  const tone = new THREE.Color();
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lambert('#FFFFFF'), tops.length);
  tops.forEach(([x, y, z, s], i) => { leaves.setMatrixAt(i, m.makeScale(s, s * 0.8, s).setPosition(x, y, z)); leaves.setColorAt(i, tone.set(['#7F9A3E', '#94A545', '#6C8B3A', '#B08A3C'][i % 4])); });
  add(leaves, true);

  // Tables of the cafe under the white band.
  const [discs, stems, seats] = [[], [], []];
  for (let k = 0; k < 5; k++) {
    const d = (1.25 + k * 0.38) * bay;
    const p = there(d, 23.2);
    discs.push(p);
    stems.push([p, p.clone().setY(0.72)]);
    for (const s of [-0.75, 0.75]) seats.push(there(d + s, 23.2));
  }
  const put = (g, color, list) => { const mesh = new THREE.InstancedMesh(g, lambert(color), list.length); list.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(p.x, 0, p.z))); return add(mesh, true); };
  put(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14).translate(0, 0.74, 0), '#2B2F33', discs);
  put(new THREE.BoxGeometry(0.42, 0.06, 0.42).translate(0, 0.45, 0), '#2B2F33', seats);
  put(new THREE.BoxGeometry(0.42, 0.45, 0.05).translate(0, 0.68, 0.2), '#2B2F33', seats);
  add(tubes(stems, 0.04, lambert('#2B2F33')));

  const night = (dark) => own.forEach((material) => { material.emissiveIntensity = material.userData.glow * (0.32 + 0.6 * dark); });
  const outer = [ground, post, wrapped];
  night(0);
  return { own: [...own, ...outer], night: (dark) => { night(dark); outer.forEach((material) => { material.emissiveIntensity = 1 - 0.5 * dark; }); } };
}
