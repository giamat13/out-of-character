// Buttons, the travelling red thread, dust and scraps.
import * as THREE from './three.module.min.js';
import { canvas, texture, laneX, LANE } from './theatre.js';

const { sin, cos, PI, min, max, random } = Math;

export class Buttons {
  constructor(env, glowTex) {
    const face = (base, rim, hole) => texture(canvas(256, 256, g => {
      const q = g.createRadialGradient(100, 90, 10, 128, 128, 140); q.addColorStop(0, base[0]); q.addColorStop(1, base[1]); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = rim; g.lineWidth = 16; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.strokeStyle = 'rgba(60,20,0,.35)'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 92, 0, 7); g.stroke();
      g.fillStyle = hole; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(128 + x * 27, 128 + y * 27, 14, 0, 7); g.fill(); }
      g.strokeStyle = '#d8301c'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(101, 101); g.lineTo(155, 155); g.moveTo(155, 101); g.lineTo(101, 155); g.stroke();
    }));
    const geo = new THREE.CylinderGeometry(0.5, 0.5, 0.16, 30); geo.rotateX(PI / 2); // stands up, facing the house
    const mk = (f, side, n) => { const s = new THREE.MeshStandardMaterial({ color: side, roughness: 0.35, metalness: 0.35, envMap: env, envMapIntensity: 0.9 }), c = new THREE.MeshStandardMaterial({ map: f, roughness: 0.38, metalness: 0.2, envMap: env, envMapIntensity: 0.8 }); const m = new THREE.InstancedMesh(geo, [s, c, c], n); m.castShadow = true; m.frustumCulled = false; return m; };
    this.plain = mk(face(['#fffaf0', '#e4d3b2'], '#c9b184', '#3b2412'), 0xeadcbf, 12);
    this.gold = mk(face(['#ffe58a', '#e09a1c'], '#ffd35a', '#5a2c05'), 0xf0b030, 4);
    this.group = new THREE.Group(); this.group.add(this.plain, this.gold);
    const h = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.7, 2.7), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb02e, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }), 4); h.frustumCulled = false; h.renderOrder = 3; this.halo = h; this.group.add(h);
    // the strike line: a taut red thread that rides the boards toward the puppet
    this.lines = Array.from({ length: 4 }, () => {
      const g = new THREE.Group(), w = LANE * 4 + 0.3;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, w, 8), new THREE.MeshBasicMaterial({ color: 0xff3a1c })); core.rotation.z = PI / 2;
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.6, 1.25), new THREE.MeshBasicMaterial({ map: this.band(), color: 0xff2a10, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); gl.rotation.x = -PI / 2; gl.position.y = -0.14;
      const pins = [-1, 1].map(s => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.6, envMap: env })); p.position.x = s * w / 2; return p; });
      g.add(core, gl, ...pins); g.visible = false; this.group.add(g); return g;
    });
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3();
  }
  band() { return this._band || (this._band = texture(canvas(8, 64, (g) => { const q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 8, 64); }))); }

  // items come from the rules; beat is the time in the song
  draw(items, beat, spb, time) {
    let a = 0, b = 0, c = 0; const speed = 5.4;
    const put = (m, i, x, z, s, lift = 0, k = 0) => { this.E.set(-0.3, 0.42 * sin(time * 3.4 + k), 0.16 * sin(time * 2.3 + k)); this.Q.setFromEuler(this.E); this.P.set(x, 0.56 * s + lift + 0.05 * sin(time * 5 + k), z); this.S.setScalar(s); m.setMatrixAt(i, this.M.compose(this.P, this.Q, this.S)); };
    for (const it of items) {
      const dt = (it.beat - beat) * spb, z = -dt * speed; if (z < -9.4 || it.hidden) continue;
      if (it.type === 'note') {
        if (it.state === 2 || a > 11) continue;
        const gone = it.state === 3 ? max(0, z) : 0; if (z > 2.1) continue;
        put(this.plain, a++, laneX(it.lane), z, min(1, (z + 9.4) * 0.8), gone * -0.25, it.beat);
      } else {
        if (it.state >= 3) continue;
        if (c < 4) { const L = this.lines[c++]; L.visible = true; L.position.set(0, 0.17 + 0.012 * sin(time * 60), z); }
        if (it.gold >= 0 && b < 4) { const s = 1.22 + 0.06 * sin(time * 8); put(this.gold, b, laneX(it.gold), z + 0.02, s * min(1, (z + 9.4) * 0.8)); this.P.set(laneX(it.gold), 0.7, z - 0.25); this.S.setScalar(1 + 0.12 * sin(time * 6)); this.Q.identity(); this.halo.setMatrixAt(b, this.M.compose(this.P, this.Q, this.S)); b++; }
      }
    }
    this.plain.count = a; this.gold.count = b; this.halo.count = b; for (; c < 4; c++) this.lines[c].visible = false;
    this.plain.instanceMatrix.needsUpdate = this.gold.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = true;
  }
}

export class Dust {
  constructor(n = 170) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ t: 1, l: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 1, r: 1, g: 1, b: 1, a: 1, k: 1 }));
    const g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.u = { px: { value: 800 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 tint; attribute float size; uniform float px; varying vec4 vC; void main(){ vC=tint; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=size*px/-mv.z; }`, fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=vC.a*pow(max(0.,1.-d),1.4); if(a<.004) discard; gl_FragColor=vec4(vC.rgb,a);
      #include <colorspace_fragment>
    }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  add(o) { Object.assign(this.d[this.i = (this.i + 1) % this.n], { t: 0, l: 0.7, vx: 0, vy: 0, vz: 0, s: 1, r: 1, g: 1, b: 1, a: 0.5, k: 2.5, grow: 1.6, w: 0 }, o); }
  tick(dt) {
    this.d.forEach((o, i) => { o.t += dt / o.l; if (o.t >= 1) { this.s[i] = 0; this.p[i * 3 + 1] = -99; return; } const f = Math.exp(-o.k * dt); o.vx *= f; o.vy = o.vy * f - (o.w || 0) * dt; o.vz *= f; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; this.p.set([o.x, max(0.05, o.y), o.z], i * 3); this.c.set([o.r, o.g, o.b, o.a * (1 - o.t) * min(1, o.t * 12)], i * 4); this.s[i] = o.s * (1 + o.grow * o.t); });
    for (const k in this.mesh.geometry.attributes) this.mesh.geometry.attributes[k].needsUpdate = true;
  }
  slam(x) { for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2, v = 5 + random() * 5; this.add({ x: x + cos(a) * 0.9, y: 0.25, z: -0.3 + sin(a) * 1.0, vx: cos(a) * v, vz: sin(a) * v * 0.7, vy: 0.6 + random() * 1.6, s: 0.9 + random() * 0.9, r: 0.72, g: 0.56, b: 0.4, a: 0.42, l: 0.65 + random() * 0.5, k: 4 }); } }
  sparkle(x, y, z, gold, n = 12) { for (let i = 0; i < n; i++) { const a = random() * PI * 2, v = 2 + random() * 5; this.add({ x, y, z, vx: cos(a) * v, vy: sin(a) * v + 1.5, vz: 1 + random() * 2, s: 0.22 + random() * 0.24, r: 1.0, g: gold ? 0.62 : 0.86, b: gold ? 0.10 : 0.55, a: 1, l: 0.35 + random() * 0.35, k: 3, grow: -0.6, w: 7 }); } }
}

export class Scraps { // splinters, thread ends and confetti
  constructor(n = 260) {
    this.n = n; this.i = 0; this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); this.m.frustumCulled = false; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.d = Array.from({ length: n }, () => ({ t: 1 })); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3(); this.C = new THREE.Color();
    for (let i = 0; i < n; i++) { this.M.makeScale(0, 0, 0); this.m.setMatrixAt(i, this.M); this.m.setColorAt(i, this.C.set(0xffffff)); }
  }
  add(o) { this.i = (this.i + 1) % this.n; this.d[this.i] = { t: 0, l: 1.4, x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, w: 14, k: 0.6, sx: 0.1, sy: 0.1, a: random() * 6, b: random() * 6, wa: (random() - 0.5) * 16, wb: (random() - 0.5) * 16, ...o }; this.m.setColorAt(this.i, this.C.set(o.c || 0xffffff)); this.m.instanceColor.needsUpdate = true; }
  tick(dt) {
    let live = false;
    for (let i = 0; i < this.n; i++) { const o = this.d[i]; if (o.t >= 1) continue; live = true; o.t += dt / o.l; const f = Math.exp(-o.k * dt); o.vx *= f; o.vz *= f; o.vy = o.vy * f - o.w * dt; o.x += o.vx * dt + (o.sway ? sin(o.a) * o.sway * dt : 0); o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < 0.04 && o.z < 2.3) { o.y = 0.04; o.vy *= -0.25; o.vx *= 0.7; o.vz *= 0.7; o.wa *= 0.6; o.wb *= 0.6; } o.a += o.wa * dt; o.b += o.wb * dt; const s = o.t >= 1 ? 0 : min(1, (1 - o.t) * 5); this.E.set(o.a, o.b, 0); this.Q.setFromEuler(this.E); this.P.set(o.x, o.y, o.z); this.S.set(o.sx * s, o.sy * s, 1); this.m.setMatrixAt(i, this.M.compose(this.P, this.Q, this.S)); }
    if (live || this.was) this.m.instanceMatrix.needsUpdate = true; this.was = live;
  }
  splinters(x) { for (let i = 0; i < 16; i++) { const a = random() * PI * 2, v = 2 + random() * 5; this.add({ x: x + cos(a) * 0.6, y: 0.2, z: sin(a) * 0.6, vx: cos(a) * v, vz: sin(a) * v * 0.6 + 1, vy: 4 + random() * 6, sx: 0.05 + random() * 0.05, sy: 0.2 + random() * 0.25, c: [0x8a5530, 0xb07a45, 0x5b3520][i % 3], w: 20, l: 1.1 }); } }
  snip(p, n = 10) { for (let i = 0; i < n; i++) { const a = random() * PI * 2, v = 1.5 + random() * 5; this.add({ x: p.x, y: p.y, z: p.z, vx: cos(a) * v, vy: sin(a) * v + 2, vz: random() * 3, sx: 0.035, sy: 0.22 + random() * 0.3, c: 0xe8321e, w: 11, l: 1.1 }); } }
  confetti(n = 90) { const C = [0xffc42e, 0xf1e9dc, 0xe8321e, 0x2f8f7c, 0xc39237]; for (let i = 0; i < n; i++) this.add({ x: (random() - 0.5) * 11, y: 15 + random() * 7, z: -3 + random() * 5, vy: -1, w: 2.2, k: 0.9, sway: 1.4, sx: 0.16, sy: 0.24, c: C[i % 5], l: 5 + random() * 2 }); }
}
