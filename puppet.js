// The player: a small wooden puppet with a folded-paper hat, and the red threads that hold him.
import * as THREE from './three.module.min.js';
import { canvas, texture } from './theatre.js';

const { sin, cos, PI, min, max, abs, exp } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function capsule(r0, r1, len) { // hangs down from its joint
  const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12, r = (r0 + (r1 - r0) * t) * Math.pow(sin(PI * (0.05 + 0.9 * t)), 0.32); p.push(new THREE.Vector2(i % 12 ? r : 0.001, -len * t)); }
  return new THREE.LatheGeometry(p.reverse(), 14);
}

function paperHat() {
  const paper = texture(canvas(512, 256, (g, W, H) => {
    g.fillStyle = '#f3ead6'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(40,34,28,.62)'; for (let c = 0; c < 6; c++) for (let y = 40; y < H; y += 11) { let x = 10 + c * 85; const e = x + 72; while (x < e - 8) { const w = 5 + ((x * 7 + y * 13) % 17); g.fillRect(x, y, min(w, e - x), 3.4); x += w + 4; } }
    g.fillStyle = 'rgba(40,34,28,.8)'; g.fillRect(10, 10, 240, 16); g.fillRect(268, 14, 220, 8);
    g.fillStyle = 'rgba(232,50,30,.9)'; g.fillRect(268, 60, 72, 50);
  }));
  const P = [], U = [], w = 0.66, h = 0.56, d = 0.3;
  const tri = (a, b, c) => { for (const v of [a, b, c]) { P.push(...v); U.push(v[0] / (2 * w) + 0.5, v[1] / h); } };
  for (const s of [1, -1]) {
    const L = [-w, 0.02, 0], R = [w, 0.02, 0], T = [0, h, 0], B = [0, -0.02, s * d];
    if (s > 0) { tri(L, B, T); tri(B, R, T); } else { tri(B, L, T); tri(R, B, T); }
    // turned-up brim
    const o = s * 0.03, L2 = [-w * 0.66, 0.2, s * 0.09 + o], R2 = [w * 0.66, 0.2, s * 0.09 + o], B2 = [0, 0.17, s * d * 0.92 + o], B1 = [0, -0.03, s * d + o], L1 = [-w, 0.0, o], R1 = [w, 0.0, o];
    if (s > 0) { tri(L1, B1, B2); tri(L1, B2, L2); tri(B1, R1, R2); tri(B1, R2, B2); } else { tri(B1, L1, B2); tri(L1, L2, B2); tri(R1, B1, R2); tri(B1, B2, R2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paper, roughness: 0.85, side: THREE.DoubleSide })); m.castShadow = true; return m;
}

export class Puppet {
  constructor(env) {
    const wood = new THREE.MeshStandardMaterial({ color: 0xe0a868, roughness: 0.48, envMap: env, envMapIntensity: 0.6 });
    const coat = new THREE.MeshStandardMaterial({ color: 0xffbe1f, roughness: 0.62, envMap: env, envMapIntensity: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x123f39, roughness: 0.5, envMap: env, envMapIntensity: 0.5 });
    const black = new THREE.MeshStandardMaterial({ color: 0x120a06, roughness: 0.15, envMap: env, envMapIntensity: 1.2 });
    const red = new THREE.MeshStandardMaterial({ color: 0xd8402a, roughness: 0.6 });
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    this.root = new THREE.Group();                         // stands on the lane
    this.body = new THREE.Group(); this.body.position.y = 0.62; this.root.add(this.body); // hips
    const bell = [[0.001, 0.62], [0.2, 0.6], [0.27, 0.5], [0.29, 0.3], [0.37, 0.04], [0.45, -0.12], [0.44, -0.15], [0.33, -0.1], [0.001, -0.06]].map(([r, y]) => new THREE.Vector2(r, y));
    add(this.body, new THREE.LatheGeometry(bell.reverse(), 26), coat);
    for (const y of [0.36, 0.17]) { const b = add(this.body, new THREE.CylinderGeometry(0.052, 0.052, 0.035, 14), dark, 0, y, 0.3 + (0.36 - y) * 0.28); b.rotation.x = PI / 2 - 0.2; }
    const scarf = add(this.body, new THREE.TorusGeometry(0.21, 0.085, 10, 24), dark, 0, 0.6, 0); scarf.rotation.x = PI / 2;
    const tail = add(this.body, capsule(0.08, 0.11, 0.42), dark, 0.17, 0.6, 0.18); tail.rotation.set(-0.35, 0, 0.35); this.tail = tail;
    // head
    this.head = new THREE.Group(); this.head.position.y = 0.72; this.body.add(this.head);
    const skull = add(this.head, new THREE.SphereGeometry(0.5, 32, 24), wood, 0, 0.42, 0); skull.scale.set(1, 0.94, 0.95);
    this.eyes = [-1, 1].map(s => { const e = add(this.head, new THREE.SphereGeometry(0.082, 16, 14), black, s * 0.185, 0.45, 0.425); e.scale.set(0.82, 1.25, 0.5); add(e, new THREE.SphereGeometry(0.026, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.028, 0.03, 0.07); return e; });
    for (const s of [-1, 1]) { const c = add(this.head, new THREE.CircleGeometry(0.095, 20), new THREE.MeshStandardMaterial({ color: 0xe0563a, roughness: 0.7, transparent: true, opacity: 0.75 }), s * 0.32, 0.285, 0.372); c.lookAt(s * 3.2, 0.1, 3.6); c.castShadow = false; }
    add(this.head, new THREE.SphereGeometry(0.062, 14, 10), new THREE.MeshStandardMaterial({ color: 0xc9803f, roughness: 0.4 }), 0, 0.36, 0.49);
    this.mouths = {};
    const curve = (pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 14, 0.017, 6);
    this.mouths.smile = add(this.head, curve([[-0.12, 0.25, 0.445], [-0.05, 0.205, 0.468], [0.05, 0.205, 0.468], [0.12, 0.25, 0.445]]), black);
    this.mouths.flat = add(this.head, curve([[-0.08, 0.225, 0.462], [0, 0.22, 0.472], [0.08, 0.225, 0.462]]), black);
    this.mouths.oh = add(this.head, new THREE.SphereGeometry(0.062, 14, 12), black, 0, 0.2, 0.455); this.mouths.oh.scale.z = 0.4;
    this.hat = paperHat(); this.hat.position.set(0, 0.7, 0.02); this.hat.rotation.set(-0.06, 0, 0.1); this.head.add(this.hat);
    // limbs
    const limb = (x, y, up, lo, matU, matL, end) => {
      const a = new THREE.Group(); a.position.set(x, y, 0); this.body.add(a); add(a, up, matU);
      const b = new THREE.Group(); b.position.y = -(up.parameters ? 0 : 0) - a.userData.len || 0; a.add(b); add(b, lo, matL); add(b, ...end); return { a, b };
    };
    const arm = s => { const l = limb(s * 0.27, 0.5, capsule(0.095, 0.085, 0.34), capsule(0.08, 0.068, 0.3), coat, wood, [new THREE.SphereGeometry(0.1, 14, 12), wood, 0, -0.34, 0]); l.b.position.y = -0.32; l.s = s; return l; };
    const leg = s => { const l = limb(s * 0.16, -0.05, capsule(0.1, 0.09, 0.3), capsule(0.085, 0.08, 0.26), dark, wood, [new THREE.SphereGeometry(0.125, 16, 12), dark, 0, -0.27, 0.05]); l.b.position.y = -0.28; l.b.children[1].scale.set(0.95, 0.72, 1.4); l.s = s; return l; };
    this.arms = [arm(-1), arm(1)]; this.legs = [leg(-1), leg(1)];
    this.sit = 0; this.x = 0; this.vx = 0; this.lean = 0; this.squash = 0; this.squashV = 0; this.hop = 1; this.from = 0; this.to = 0; this.flat = 0; this.mood = 'flat'; this.joy = 0; this.blink = 2;
    // where the threads are tied
    const pin = (o, x, y, z) => { const p = new THREE.Object3D(); p.position.set(x, y, z); o.add(p); return p; };
    const hand = i => this.arms[i].b, foot = i => this.legs[i].b;
    this.pins = [pin(hand(0), 0, -0.36, 0), pin(hand(1), 0, -0.36, 0), pin(this.hat, 0, 0.56, 0), pin(this.body, -0.27, 0.56, 0), pin(this.body, 0.27, 0.56, 0), pin(foot(0), 0, -0.05, 0.08), pin(foot(1), 0, -0.05, 0.08), pin(this.hat, -0.6, 0.05, 0), pin(this.hat, 0.6, 0.05, 0), pin(hand(0), 0, -0.02, 0), pin(hand(1), 0, -0.02, 0), pin(this.body, 0, 0.5, -0.25)];
  }

  jump(from, to) { this.from = this.x; this.to = to; this.hop = 0; this.squashV += 5; }
  smash() { this.flat = 1; }

  // beat: 0…1 pulse. held: threads pulled tight. free: no threads at all.
  tick(dt, t, { pulse = 0, held = 0, strings = 1, dance = 0 } = {}) {
    const dur = 0.17;
    if (this.hop < 1) { this.hop = min(1, this.hop + dt / dur); if (this.hop === 1) this.squashV -= 9; }
    const h = this.hop, e = h < 1 ? 1 - (1 - h) ** 2.2 : 1, px = this.x;
    this.x = this.from + (this.to - this.from) * e;
    const vx = dt > 0 ? (this.x - px) / dt : 0; this.vx += (vx - this.vx) * min(1, dt * 18);
    this.squashV += (-this.squash * 260 - this.squashV * 15) * dt; this.squash += this.squashV * dt; this.squash = max(-0.35, min(0.35, this.squash));
    this.flat = max(0, this.flat - dt * 1.5);
    const f = this.flat > 0.55 ? 1 : this.flat / 0.55 * this.flat / 0.55;
    const arc = sin(PI * h) * (h < 1 ? 1 : 0), bounce = pulse * 0.05 * (1 - held);
    const dj = dance * abs(sin(t * 6.4)) * 0.55;
    const q = this.sit; this.root.position.set(this.x, arc * 0.85 + bounce + held * 0.05 + dj - q * 0.52, q * 2.12);
    const sy = (1 + this.squash) * (1 - 0.82 * f), sx = 1 / Math.sqrt(max(0.3, 1 + this.squash)) * (1 + 0.55 * f);
    this.root.scale.set(sx, sy, sx);
    this.lean += (max(-0.55, min(0.55, -this.vx * 0.045)) - this.lean) * min(1, dt * 14);
    this.body.rotation.z = this.lean + 0.05 * sin(t * 1.7) * (1 - held) + dance * 0.18 * sin(t * 3.2);
    this.body.rotation.y = this.vx * 0.05 + dance * sin(t * 3.2) * 0.5;
    this.head.rotation.z = -this.lean * 0.55 + 0.07 * sin(t * 1.3 + 1); this.head.rotation.x = held * -0.12 + pulse * 0.07; this.head.rotation.y = 0.12 * sin(t * 0.8);
    this.tail.rotation.z = 0.35 - this.vx * 0.06 + 0.1 * sin(t * 2.2);
    for (const { a, b, s } of this.arms) { // thread pulls the hands up; without threads they hang
      const pull = strings * (0.75 + 0.25 * held);
      const up = 0.5 + pull * 1.05 + 0.13 * sin(t * 2.1 + s) + arc * 0.7 + dance * (0.9 + 0.5 * sin(t * 6.4 + s)) + f * 0.6;
      a.rotation.z = s * (up + (0.42 - up) * this.sit) + this.lean * 0.8; a.rotation.x = -0.25; b.rotation.z = s * (0.25 + pull * 0.95 + arc * 0.3 + dance * 0.5) * (1 - this.sit * 0.9); }
    for (const { a, b, s } of this.legs) { const k = arc * 0.9 + dance * 0.6 * max(0, sin(t * 6.4 + s * 1.57)); a.rotation.x = -k * (s > 0 ? 1.1 : 0.7); b.rotation.x = k * 1.5; a.rotation.z = s * (0.06 + arc * 0.35) - this.vx * 0.02;
      if (q > 0) { a.rotation.x += (-1.42 - a.rotation.x) * q; b.rotation.x += (1.2 + 0.32 * sin(t * 2.6 + s * 1.5) - b.rotation.x) * q; a.rotation.z += s * 0.12 * q; } }
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3;
    const lid = this.blink < 0 ? 0.12 : 1; this.eyes.forEach(o => { o.scale.y = 1.25 * lid * (this.mood === 'oh' ? 1.15 : 1); });
    for (const k in this.mouths) this.mouths[k].visible = k === this.mood;
  }
}

// ---- threads ----------------------------------------------------------------------
// Ropes made of points that remember where they were; drawn as thin ribbons facing the camera.
export class Threads {
  constructor(count, nodes = 13) {
    this.n = count; this.k = nodes;
    this.ropes = Array.from({ length: count }, () => ({ p: Array.from({ length: nodes }, () => V()), q: Array.from({ length: nodes }, () => V()), on: false, cut: 0, fade: 0, len: 1, pluck: 0, ready: false }));
    const verts = count * nodes * 2; this.pos = new Float32Array(verts * 3); this.dir = new Float32Array(verts * 3); this.info = new Float32Array(verts * 3);
    const idx = []; for (let r = 0; r < count; r++) for (let i = 0; i < nodes; i++) { const o = (r * nodes + i) * 2; this.info[o * 3] = -1; this.info[o * 3 + 3] = 1; if (i < nodes - 1) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('dir', new THREE.BufferAttribute(this.dir, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('info', new THREE.BufferAttribute(this.info, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, threadMaterial()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  tie(i) { const r = this.ropes[i]; r.on = true; r.cut = 0; r.fade = 0; r.ready = false; r.pluck = 1; }
  snap(i) { const r = this.ropes[i]; if (!r.on || r.cut) return; r.cut = 0.0001; for (let j = 0; j < this.k; j++) { const t = j / (this.k - 1); r.q[j].x -= (Math.random() - 0.5) * 0.5 * t; r.q[j].y -= 0.35 * t; r.q[j].z -= (Math.random() - 0.5) * 0.4 * t; } }
  // tops[i] → where the rope hangs from, ends[i] → where it is tied on the puppet
  tick(dt, tops, ends, tight, time) {
    const K = this.k, st = min(dt, 1 / 30);
    this.ropes.forEach((r, i) => {
      if (r.on) {
        const A = tops[i], B = ends[i];
        if (!r.ready) { for (let j = 0; j < K; j++) { r.p[j].lerpVectors(A, B, j / (K - 1)); r.q[j].copy(r.p[j]); } r.ready = true; }
        const free = r.cut > 0, L = (free ? r.len : A.distanceTo(B) * (1.022 - 0.022 * tight)) / (K - 1); if (!free) r.len = A.distanceTo(B);
        for (let j = 1; j < K; j++) { const p = r.p[j], q = r.q[j], vx = (p.x - q.x) * 0.965, vy = (p.y - q.y) * 0.965, vz = (p.z - q.z) * 0.965; q.copy(p); p.x += vx; p.y += vy - (free ? 26 : 7) * st * st; p.z += vz; }
        for (let it = 0; it < 7; it++) {
          r.p[0].copy(A); if (!free) r.p[K - 1].copy(B);
          for (let j = 0; j < K - 1; j++) { const a = r.p[j], b = r.p[j + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-5, k = (d - L) / d * 0.5; if (!free && d < L) continue; const wa = j === 0 ? 0 : 1, wb = !free && j === K - 2 ? 0 : 1, s = 2 / (wa + wb || 1); a.x += dx * k * wa * s; a.y += dy * k * wa * s; a.z += dz * k * wa * s; b.x -= dx * k * wb * s; b.y -= dy * k * wb * s; b.z -= dz * k * wb * s; }
        }
        r.p[0].copy(A); if (!free) r.p[K - 1].copy(B); else for (let j = 1; j < K; j++) if (r.p[j].y < 0.06 && r.p[j].z < 2.5) { r.p[j].y = 0.06; r.q[j].x = r.p[j].x; r.q[j].z = r.p[j].z; }
        if (free) { r.cut += dt; if (r.cut > 0.75) { r.fade += dt * 1.8; if (r.fade >= 1) r.on = false; } }
        r.pluck = max(0, r.pluck - dt * 1.6);
      }
      for (let j = 0; j < K; j++) {
        const o = (i * K + j) * 6, p = r.p[j], a = r.p[max(0, j - 1)], b = r.p[min(K - 1, j + 1)];
        const w = r.pluck * sin(time * 70 + i) * sin(PI * j / (K - 1)) * 0.16;
        for (const s of [0, 3]) { this.pos[o + s] = p.x + w; this.pos[o + s + 1] = p.y; this.pos[o + s + 2] = p.z; this.dir[o + s] = b.x - a.x; this.dir[o + s + 1] = b.y - a.y; this.dir[o + s + 2] = b.z - a.z; this.info[o + s + 1] = r.on ? 1 - r.fade : 0; this.info[o + s + 2] = r.pluck + (r.cut ? 1 : 0) + tight * 0.6; }
      }
    });
    for (const n of ['position', 'dir', 'info']) this.mesh.geometry.attributes[n].needsUpdate = true;
  }
}

export function threadMaterial(width = 0.03) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { width: { value: width }, dim: { value: 1 } },
    vertexShader: `attribute vec3 dir; attribute vec3 info; uniform float width; varying float vA; varying float vH; varying float vS;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vec3 d=mat3(modelViewMatrix)*dir; vec2 n=normalize(vec2(-d.y,d.x)+1e-5); float w=width*(1.+.5*info.z)*max(1.,-mv.z/24.); mv.xy+=n*info.x*w; vA=info.y; vH=info.z; vS=info.x; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float dim; varying float vA; varying float vH; varying float vS; void main(){ if(vA<.01) discard; float r=sqrt(max(0.,1.-vS*vS)); vec3 c=mix(vec3(.30,.008,.005),vec3(.80,.045,.018),r)*(1.+vH*.8); gl_FragColor=vec4(c,vA*dim*smoothstep(0.,.45,r));
      #include <colorspace_fragment>
    }` });
}
