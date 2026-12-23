// The rest of the puppeteer: skull cap, pleated collar, golden rays, and two
// ball-jointed porcelain hands that do the hitting.
import * as THREE from './three.module.min.js';
import { Face, S, depth } from './face.js';

const { sin, cos, PI, min, max, sqrt, abs, exp } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function velvet(color, env, rough = 0.85) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, envMap: env, envMapIntensity: 0.25, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { // cloth catches light at its edges
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rimv=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.6); outgoingLight+=diffuseColor.rgb*rimv*1.5;\n#include <opaque_fragment>');
  };
  return m;
}
export { velvet };

function cap(env) {
  // follows the skull; the front edge dips to a point on the forehead
  const NU = 72, NV = 40, p = [], idx = [];
  for (let i = 0; i <= NV; i++) for (let j = 0; j <= NU; j++) {
    const a = (j / NU) * PI * 2;                      // around the crown
    const front = max(0, cos(a));                     // 1 = straight ahead
    const edge = 1.02 + 0.42 * (1 - front) - 0.2 * exp(-((a > PI ? a - 2 * PI : a) ** 2) / 0.05);
    const th = (i / NV) * (front > 0 ? 0.62 + 0.75 * (1 - front) : 1.9) ;
    const x = sin(th) * sin(a) * 1.05, z0 = sin(th) * cos(a), y = cos(th) * 1.34;
    let z = z0 * (z0 > 0 ? 0.9 : 0.8);
    p.push(x, y, z);
  }
  for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) { const a = i * (NU + 1) + j, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, velvet(0x0b322d, env));
}

function ruff(R0, R1, N, amp, env, tone = 1) {
  const NA = N * 10, NR = 9, p = [], c = [], idx = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) {
    const s = i / NR, a = j / NA * PI * 2, w = sin(a * N);
    const r = R0 + (R1 - R0) * s + 0.12 * cos(a * N * 2) * s;
    p.push(sin(a) * r, w * amp * (0.25 + 0.75 * s) - 0.35 * s * s * amp, cos(a) * r);
    let k = (0.45 + 0.55 * (0.5 + 0.5 * w)) * (0.62 + 0.38 * s) * tone;
    const trim = s > 0.86 && s < 0.97 ? 1 : 0;
    c.push(trim ? 0.05 : k, trim ? 0.17 : k * 0.95, trim ? 0.15 : k * 0.87);
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + 1, d = a + NA + 1; idx.push(a, d, b, b, d, d + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xf2eadb, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.35 }));
}

function rays(gold, lit) { // lit: how much of the halo burns, from the top down both sides
  const p = [], q = [], n = 44;
  for (let i = 0; i < n; i++) {
    const a = i / n * PI * 2, long = i % 4 === 0 ? 1 : i % 2 ? 0.62 : 0.8, w = i % 2 ? 0.035 : 0.05;
    const r0 = 1.02, r1 = 1.36 + 0.62 * long;
    const L = (r, b, z) => p.push(sin(b) * r, cos(b) * r, z);
    L(r0, a - w, 0); L(r1, a, 0); L(r0, a, 0.05); L(r0, a, 0.05); L(r1, a, 0); L(r0, a + w, 0);
    const k = Math.min(i, n - i) / (n / 2); for (let j = 0; j < 6; j++) q.push(k, j === 1 || j === 4 ? 1 : 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('halo', new THREE.Float32BufferAttribute(q, 2)); g.computeVertexNormals();
  const m = gold.clone(); m.onBeforeCompile = s => {
    s.uniforms.lit = lit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 halo; varying vec2 vHalo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHalo=halo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vHalo; uniform float lit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat on=smoothstep(.03,-.03,vHalo.x-lit*1.06)*step(.001,lit); diffuseColor.rgb*=1.-.6*on; totalEmissiveRadiance+=mix(vec3(1.,.13,.03),vec3(1.,.42,.07),1.-vHalo.y)*on*1.25;');
  };
  return new THREE.Mesh(g, m);
}

// ---- hands -------------------------------------------------------------------
const FINGERS = [ // x on the palm, length, spread
  { x: -0.8, l: 0.86, s: -0.17 }, { x: -0.28, l: 1.03, s: -0.05 }, { x: 0.27, l: 1.08, s: 0.05 }, { x: 0.8, l: 0.97, s: 0.17 },
];
const SEG = [0.98, 0.74, 0.62];

export const POSES = {
  hang:  { c: [0.75, 0.7, 0.5], spread: 1.0, thumb: 0.5 },   // resting, fingers hanging
  rise:  { c: [-0.25, 0.2, 0.25], spread: 1.7, thumb: 0.1 },  // about to hit
  slap:  { c: [-0.05, 0.05, 0.1], spread: 1.4, thumb: 0.0 },
  point: { c: [1.35, 1.2, 0.8], spread: 0.5, thumb: 0.9, index: [0.02, 0.05, 0.05] },
  claw:  { c: [0.25, 0.95, 0.75], spread: 1.6, thumb: 0.6 },
};

export class Hand {
  constructor(side, porcelain, brass, cloth, env) {
    this.side = side;                         // -1 on the player's left, 1 on the right
    this.group = new THREE.Group();
    const palm = new THREE.SphereGeometry(1, 28, 20), pp = palm.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      let x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
      const sq = v => Math.sign(v) * Math.pow(abs(v), 0.72);
      x = sq(x) * (1.12 + 0.1 * z); z = sq(z) * 1.18; y = sq(y) * (0.36 + 0.07 * cos(x * 2.4) - 0.04 * z);
      if (y < 0) y *= 0.8 - 0.25 * exp(-(x * x + z * z) * 2);
      pp.setXYZ(i, x, y, z);
    }
    palm.computeVertexNormals();
    this.palm = new THREE.Mesh(palm, porcelain); this.palm.castShadow = true; this.group.add(this.palm);
    const prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14, r = 0.255 * Math.pow(sin(PI * min(1, max(0, 0.06 + t * 0.88))), 0.35) * (1.06 - 0.2 * t); prof.push(new THREE.Vector2(i === 0 || i === 14 ? 0.001 : r, 0.05 + t * 0.9)); }
    const seg = new THREE.LatheGeometry(prof, 16); seg.rotateX(PI / 2);
    this.segs = new THREE.InstancedMesh(seg, porcelain, 14); this.segs.castShadow = true; this.segs.frustumCulled = false;
    this.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.205, 16, 12), brass, 14); this.balls.frustumCulled = false; this.balls.castShadow = true;
    this.group.add(this.segs, this.balls);
    const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), brass); wrist.position.z = -1.32; this.group.add(wrist);
    const cuff = ruff(0.55, 1.75, 13, 0.3, env); cuff.rotation.x = PI / 2; cuff.position.z = -1.75; this.group.add(cuff);
    const cuff2 = ruff(0.6, 1.45, 11, 0.26, env, 0.86); cuff2.rotation.x = PI / 2; cuff2.position.z = -2.1; this.group.add(cuff2);
    // sleeve: a cone redrawn between wrist and shoulder every frame
    const sg = new THREE.CylinderGeometry(1, 1, 1, 26, 12, true), sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) { const t = sp.getY(i) + 0.5, a = Math.atan2(sp.getZ(i), sp.getX(i)); const r = (0.95 + 1.5 * t) * (1 + 0.07 * sin(a * 7 + t * 9) + 0.05 * sin(t * 26 + a * 2)); sp.setXYZ(i, cos(a) * r, t, sin(a) * r); }
    sg.computeVertexNormals();
    this.sleeve = new THREE.Mesh(sg, cloth); this.sleeve.castShadow = true;
    this.pos = V(side * 5.4, 9, -3); this.rot = new THREE.Euler(0.35, 0, 0);
    this.shape = { ...POSES.hang, c: [...POSES.hang.c], index: null, mix: 0 };
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = V(1, 1, 1);
  }

  // Lay out the finger bones for the current shape.
  bend(wave = 0, time = 0) {
    const s = this.shape, m = this._m; let k = 0; this.tips = this.tips || [V(), V(), V(), V()];
    const put = (base, dir, up, len, rad) => {
      const z = dir, x = V().crossVectors(up, z).normalize(), y = V().crossVectors(z, x);
      m.makeBasis(x.multiplyScalar(rad), y.clone().multiplyScalar(rad), z.clone().multiplyScalar(len)); m.setPosition(base);
      this.segs.setMatrixAt(k, m); m.makeScale(rad, rad, rad); m.setPosition(base); this.balls.setMatrixAt(k, m); k++;
    };
    FINGERS.forEach((f, i) => {
      const isIndex = (this.side < 0 ? 3 : 0) === i;
      const yaw = f.s * s.spread; let bend = 0; const base = V(f.x * 0.98, 0.02, 1.02 - 0.12 * abs(f.x));
      const w = wave * sin(time * 2.2 + i * 0.8);
      for (let j = 0; j < 3; j++) {
        let c = s.c[j]; if (isIndex && s.index) c += (s.index[j] - c) * s.mix;
        bend += c + w * (j ? 0.6 : 1);
        const d = V(sin(yaw) * cos(bend), -sin(bend), cos(yaw) * cos(bend)), up = V(sin(yaw) * sin(bend), cos(bend), cos(yaw) * sin(bend));
        const len = SEG[j] * f.l; put(base, d, up, len, 1.05 - j * 0.1); base.addScaledVector(d, len);
      }
      this.tips[i].copy(base);
    });
    { // thumb, on the inner side
      const o = -this.side, base = V(o * 0.98, -0.05, -0.1); let yaw = o * (1.0 - s.thumb * 0.5), bend = 0.15 + s.thumb * 0.5;
      for (let j = 0; j < 2; j++) { const d = V(sin(yaw) * cos(bend), -sin(bend), cos(yaw) * cos(bend)), up = V(0, 1, 0); const len = [0.9, 0.72][j]; put(base, d, up, len, 1.12 - j * 0.1); base.addScaledVector(d, len); yaw -= o * (0.35 + s.thumb * 0.3); bend += 0.1; }
    }
    this.segs.count = this.balls.count = k;
    this.segs.instanceMatrix.needsUpdate = this.balls.instanceMatrix.needsUpdate = true;
  }

  place(shoulder) {
    this.group.position.copy(this.pos); this.group.rotation.copy(this.rot);
    const w = V(0, 0, -1.9).applyEuler(this.rot).add(this.pos), d = shoulder.clone().sub(w), len = d.length();
    this.sleeve.position.copy(w); this.sleeve.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); this.sleeve.scale.set(1, len, 1);
  }
}

export class Giant {
  constructor(env) {
    this.group = new THREE.Group();
    this.head = new THREE.Group(); this.group.add(this.head);
    this.face = new Face(env); this.head.add(this.face.group);
    const c = cap(env); c.scale.setScalar(S); c.position.z = -0.12; this.cap = c; this.head.add(c);
    const gold = new THREE.MeshStandardMaterial({ color: 0xd59f3c, roughness: 0.36, metalness: 0.68, envMap: env, envMapIntensity: 1.25, side: THREE.DoubleSide });
    this.gold = gold;
    this.lit = { value: 0 }; this.rays = rays(gold, this.lit); this.rays.scale.setScalar(6.1); this.rays.position.set(0, 0.6, -3.2); this.group.add(this.rays);
    this.collar = new THREE.Group();
    const a = ruff(1.6, 7.0, 25, 0.85, env), b = ruff(1.4, 5.4, 21, 0.75, env, 0.92); b.position.y = 0.95; this.collar.add(a, b);
    this.collar.position.set(0, -6.9, 0.4); this.collar.rotation.x = 0.62; this.group.add(this.collar);
    const cloth = velvet(0x0f423b, env); this.cloth = cloth;
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), cloth); body.scale.set(8.4, 6.5, 3.6); body.position.set(0, -12.6, -1.8); this.group.add(body); this.body = body;
    const skin = new THREE.MeshStandardMaterial({ color: 0xeee4d5, roughness: 0.28, envMap: env, envMapIntensity: 0.95 }); this.skin = skin;
    this.hands = [new Hand(-1, skin, gold, cloth, env), new Hand(1, skin, gold, cloth, env)];
  }
}
export { S, depth };
