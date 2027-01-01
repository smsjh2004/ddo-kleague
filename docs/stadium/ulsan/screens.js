// The two big screens of 문수축구경기장. The one in the north is newer: wider, with a wing bent
// inward on each side and a clock on top.
import * as THREE from '../three.js';
import { tubes } from '../shape.js';
import { RING } from './ring.js';
import { roofAt } from './roof.js';
import { floorOf, GATE, SCREEN, TOP } from './seats.js';

const FACE = '"IBM Plex Sans KR", sans-serif';

export function buildScreens() {
  const group = new THREE.Group();
  const paint = (w, h) => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [w, h];
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return { c, map, material: new THREE.MeshBasicMaterial({ map, toneMapped: false }) };
  };
  const [face, wing, clock] = [paint(1024, 440), paint(200, 440), paint(256, 72)];
  const dark = new THREE.MeshLambertMaterial({ color: '#1A1D22' });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // South first, as the page hides the nearer one by its number.
  [[SCREEN.S, 21.4, 9.2, false], [SCREEN.N, 21, 10, true]].forEach(([u, w, h, wings]) => {
    const one = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.9), dark);
    box.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), face.material);
    screen.position.z = 0.47;
    one.add(box, screen);
    if (wings) {
      for (const s of [-1, 1]) {
        const side = new THREE.Group();
        side.add(new THREE.Mesh(new THREE.BoxGeometry(5, h + 0.5, 0.5).translate(s * 2.5, 0, 0), dark), new THREE.Mesh(new THREE.PlaneGeometry(4.8, h).translate(s * 2.5, 0, 0.27), wing.material));
        side.position.set(s * (w / 2 + 0.2), 0, 0.2);
        side.rotation.y = -s * 0.9;
        one.add(side);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(4, 1.2, 0.5).translate(0, h / 2 + 0.55, 0.5), dark);
      one.add(top, new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.05).translate(0, h / 2 + 0.55, 0.77), clock.material));
    }
    // Over the cheeks of the two gates under it.
    const foot = floorOf(TOP, GATE.rows) + 1.3;
    const off = TOP.off + 4.6 * TOP.tread;
    const middle = foot + h / 2 + 0.3;
    const roof = roofAt(off) - middle;
    one.add(tubes([-0.38, -0.13, 0.13, 0.38].flatMap((k) => [[V(k * w, -h / 2 - 1.4, -0.7), V(k * w, roof, -0.7)], [V(k * w, h / 2, -0.7), V(k * w, -h / 2 + 2.6, -5.2)]]), 0.14, dark));
    one.position.copy(RING.spot(u, off, middle));
    one.rotation.y = RING.turnOf(u);
    group.add(one);
  });
  const write = ({ c, map }, paper, draw) => {
    const x = c.getContext('2d');
    x.fillStyle = paper;
    x.fillRect(0, 0, c.width, c.height);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#FFFFFF';
    draw(x);
    map.needsUpdate = true;
  };
  const show = () => {
    write(face, '#0B2C86', (x) => {
      x.fillStyle = '#1246C4';
      for (let i = -1; i < 6; i += 2) { x.beginPath(); x.moveTo(i * 200, 440); x.lineTo(i * 200 + 200, 440); x.lineTo(i * 200 + 400, 0); x.lineTo(i * 200 + 200, 0); x.fill(); }
      x.fillStyle = '#FFFFFF';
      x.font = `700 118px ${FACE}`;
      x.fillText('문수축구경기장', 512, 228, 900);
    });
    write(wing, '#0B2C86', (x) => { x.fillStyle = '#FFD400'; x.translate(100, 220); x.rotate(-Math.PI / 2); x.font = `700 104px ${FACE}`; x.fillText('ULSAN', 0, 6); x.setTransform(1, 0, 0, 1, 0, 0); });
    const now = new Date();
    write(clock, '#0A0C10', (x) => { x.fillStyle = '#FFB13B'; x.font = `700 58px ${FACE}`; x.fillText(`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, 128, 39); });
  };
  return { group, show };
}
