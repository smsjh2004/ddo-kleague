// Neon tubes: every seat of the chosen section gets its own glowing outline.
import * as THREE from './three.js';
import { seatGeometry } from './parts.js';

// Round the back of the seat and along the front of the pan.
const side = [[0.2, 0.44, 0.21], [0.205, 0.44, -0.1], [0.205, 0.62, -0.18], [0.185, 0.8, -0.21], [0.1, 0.87, -0.25]];
const outline = new THREE.CatmullRomCurve3(
  [...side, ...side.map(([x, y, z]) => [-x, y, z]).reverse()].map((p) => new THREE.Vector3(...p)), true, 'centripetal');

// `colors` has one glow for each zone; `thick` widens the tubes for sections seen from
// across the pitch.
export function buildNeon(group, colors, thick = 1) {
  const shapes = [new THREE.TubeGeometry(outline, 18, 0.014 * thick, 3, true), new THREE.TubeGeometry(outline, 18, 0.13 * Math.sqrt(thick), 6, true)];
  const tube = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true });
  // Brightest where the eye looks straight into the tube, nothing at its rim.
  const halo = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color() }, power: { value: 0 } },
    vertexShader: `varying vec3 n; varying vec3 eye;
void main() {
  vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  n = normalMatrix * mat3(instanceMatrix) * normal;
  eye = -p.xyz;
  gl_Position = projectionMatrix * p;
}`,
    fragmentShader: `uniform vec3 tint; uniform float power; varying vec3 n; varying vec3 eye;
void main() {
  float k = max(dot(normalize(n), normalize(eye)), 0.0);
  gl_FragColor = vec4(tint * k * k * k * power, 1.0);
  #include <colorspace_fragment>
}`,
  });
  let lit = [];
  let order = [];
  let marked = -1;
  const tone = new THREE.Color();
  const white = new THREE.Color('#FFFFFF');
  const m = new THREE.Matrix4();
  // The seat under the pointer: white light on it that keeps its shape, and a soft glow around.
  const shape = seatGeometry(false);
  const shade = shape.attributes.color;
  for (let i = 0; i < shade.count; i++) { const k = 0.12 + 0.88 * Math.min(1, shade.getX(i)); shade.setXYZ(i, k, k, k); }
  const sheen = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const aura = halo.clone();
  aura.uniforms.tint.value.set('#FFFFFF');
  const pointed = [new THREE.Mesh(shape, sheen), new THREE.InstancedMesh(shapes[1], aura, 1)];
  pointed[0].scale.setScalar(1.02);
  pointed[1].setMatrixAt(0, m.identity());
  pointed[1].frustumCulled = false;
  pointed.forEach((mesh) => { mesh.visible = false; group.add(mesh); });
  let shine = 0;
  return {
    light(seats) {
      lit.forEach((mesh) => { group.remove(mesh); mesh.dispose(); });
      lit = [];
      pointed.forEach((mesh) => { mesh.visible = false; });
      if (!seats) return;
      const list = [...seats];
      order = list;
      marked = -1;
      const glow = list[0].section ? colors[list[0].zone] : '#9FB4DC';
      halo.uniforms.tint.value.set(glow);
      tone.set(glow).lerp(white, thick > 1 ? 0.12 : 0.45);
      lit = [tube, halo].map((material, n) => {
        const mesh = new THREE.InstancedMesh(shapes[n], material, list.length);
        list.forEach((s, i) => {
          mesh.setMatrixAt(i, m.makeRotationY(s.ry).setPosition(s.x, s.y, s.z));
          if (!n) mesh.setColorAt(i, tone);
        });
        mesh.computeBoundingSphere();
        group.add(mesh);
        return mesh;
      });
    },
    // The white light takes the place of its outline.
    mark(seat) {
      const next = seat ? order.indexOf(seat) : -1;
      if (next === marked || !lit.length) return;
      for (const [i, size] of [[marked, 1], [next, 0]]) {
        if (i < 0) continue;
        const s = order[i];
        m.makeRotationY(s.ry).scale(new THREE.Vector3(size, size, size)).setPosition(s.x, s.y, s.z);
        lit.forEach((mesh) => mesh.setMatrixAt(i, m));
      }
      marked = next;
      lit.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
      pointed.forEach((mesh) => { mesh.visible = next >= 0; });
      shine = 0.35;
      if (next < 0) return;
      const { x, y, z, ry } = order[next];
      pointed.forEach((mesh) => { mesh.position.set(x, y, z); mesh.rotation.y = ry; });
    },
    // From off (0) to on (1), stuttering on the way like a real tube.
    power(k, steady = false) {
      const on = steady || k >= 1 ? k : k * (Math.sin(k * 46) > -0.2 ? 1 : 0.25);
      tube.opacity = on;
      halo.uniforms.power.value = on * 0.6;
      // It comes up softly under the pointer.
      shine += (1 - shine) * 0.2;
      sheen.opacity = 0.62 * shine;
      aura.uniforms.power.value = 0.15 * shine;
    },
  };
}
