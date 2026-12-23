// Puts everything on the stage and moves it. The game tells the stage what happened;
// the stage decides how it looks.
import * as THREE from './three.module.min.js';
import { Giant, POSES } from './giant.js';
import { Theatre, studio, laneX } from './theatre.js';
import { Puppet, Threads } from './puppet.js';
import { ThreadFace, Net } from './mind.js';
import { Buttons, Dust, Scraps } from './fx.js';

const { sin, cos, PI, min, max, abs, exp, tan, atan, random } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (a, b, rate, dt) => a + (b - a) * (1 - exp(-rate * dt));
const smooth = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };
const PUPPET = 1.22, HEAD_Y = 13.2, HEAD_Z = -13;

// Which finger holds which thread, and where it is tied on the puppet.
const HOLD = [[0, 2], [1, 1], [0, 0], [0, 3], [1, 3], [0, 1], [1, 2], [0, 1], [1, 2], [0, 0], [1, 0], [1, 0]];

export class Stage {
  constructor(el) {
    this.el = el;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.04;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x041a17);
    this.cam = new THREE.PerspectiveCamera(57, 1, 0.5, 120);
    const env = studio(r);
    const g = this.giant = new Giant(env); g.group.position.set(0, HEAD_Y, HEAD_Z); s.add(g.group);
    g.hands.forEach(h => s.add(h.group, h.sleeve));
    this.theatre = new Theatre(s, env, g.gold);
    this.puppet = new Puppet(env); this.puppetRoot = new THREE.Group(); this.puppetRoot.scale.setScalar(PUPPET); this.puppetRoot.add(this.puppet.root); s.add(this.puppetRoot);
    this.threads = new Threads(12); s.add(this.threads.mesh);
    this.weave = new ThreadFace(); g.face.group.add(this.weave.mesh);
    this.net = new Net(); s.add(this.net.group);
    this.buttons = new Buttons(env, this.theatre.glowTex); s.add(this.buttons.group);
    this.dust = new Dust(); s.add(this.dust.mesh);
    this.scraps = new Scraps(); s.add(this.scraps.m);
    this.lights();
    this.ring = [0, 1, 2, 3].map(l => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1), new THREE.MeshBasicMaterial({ map: this.theatre.glowTex, color: 0xffc45a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(laneX(l), 0.03, 0); m.renderOrder = 1; s.add(m); return m; });
    this.freeze = 0; this.slowmo = 0; this.halo = 0;
    this.time = 0; this.act = 0; this.shown = 0; this.shake = 0; this.kick = V();
    this.view = { from: null, to: 'title', t: 1, dur: 1 };
    this.curtain = 0; this.curtainTo = 0; this.curtainRate = 1.6;
    // the giant's face
    this.look = { gx: 0, gy: -0.34, open: 0, openTo: 1, mood: 0.2, moodTo: 0.2, jaw: 0, pupil: 0.17, glow: 0.15, loose: 0, glance: null, talk: 0, shock: 0, gloat: 0 };
    this.head = { y: 0, z: 0, rx: 0, ry: 0, rz: 0, vy: 0, vrx: 0 };
    this.rise = 0;               // 0: he is below the scenery … 1: he towers over it
    this.hand = g.hands.map(h => ({ mode: 'idle', t: 0, lane: 0, from: V(), rot: new THREE.Euler(), shape: 'hang' }));
    this.netShow = 0; this.netTo = 0; this.broken = 0; this.fallen = 0; this.free = 0; this.sure = 0;
    this.slow = { n: 0, sum: 0 }; this.cap = 1.75; this.ratio = 0;
    this.calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._t = V(); this._tops = HOLD.map(() => V()); this._ends = HOLD.map(() => V());
    this.resize();
  }

  lights() {
    const s = this.scene;
    this.sky = new THREE.HemisphereLight(0xa6dccf, 0x3a2010, 0.55); s.add(this.sky); this.storm = 0;
    const k = this.key = new THREE.DirectionalLight(0xffe2b4, 2.35); k.position.set(-7, 17, 12); k.target.position.set(0, 0, -4); k.castShadow = true;
    k.shadow.mapSize.set(1536, 1536); Object.assign(k.shadow.camera, { left: -11, right: 11, top: 13, bottom: -8, near: 5, far: 48 }); k.shadow.bias = -0.0006; k.shadow.normalBias = 0.045; s.add(k, k.target);
    const u = this.foot = new THREE.SpotLight(0xff8a3c, 560, 60, 0.66, 0.8, 1.7); u.position.set(0, -1.6, 1.2); u.target.position.set(0, 14, HEAD_Z); s.add(u, u.target);
    const rim = this.rim = new THREE.DirectionalLight(0x6fe0cc, 1.3); rim.position.set(8, 18, -20); s.add(rim);
    const f = this.spot = new THREE.SpotLight(0xffefcc, 210, 40, 0.115, 0.55, 1.6); f.position.set(0, 21, 13); s.add(f, f.target);
    const cone = this.cone = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 2.5, 24, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, tint: { value: new THREE.Color(1, 0.8, 0.5) } }, vertexShader: 'varying vec3 n; varying vec3 e; varying float h; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-m.xyz); h=uv.y; gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform float k; uniform vec3 tint; varying vec3 n; varying vec3 e; varying float h; void main(){ float a=pow(abs(dot(n,e)),2.6)*smoothstep(0.,.25,h)*(.25+.75*h)*.115*k; gl_FragColor=vec4(tint,a); }' }));
    cone.renderOrder = 7; s.add(cone);
  }

  resize() {
    const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight, r = min(window.devicePixelRatio || 1, this.cap);
    if (w === this.w && h === this.h && r === this.ratio) return;
    this.w = w; this.h = h; this.ratio = r;
    this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false);
    const a = w / h; this.cam.aspect = a; this.half = max(0.252 / a, 0.485); // half the view's height at distance 1
    this.cam.fov = 2 * atan(this.half) * 180 / PI; this.cam.updateProjectionMatrix();
    this.dust.u.px.value = h * r / (2 * this.half);
    const across = 19 * this.half * a; this.theatre.curtains.forEach(c => { c.u.uEdge.value = min(9.5, max(4.4, across * 0.62)); c.u.uWide.value = max(12, across * 1.2); });
  }

  // Draw everything once, hidden behind the title, so nothing has to be prepared mid-show.
  warm() {
    const was = []; this.scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    this.giant.group.position.set(0, HEAD_Y, HEAD_Z); this.spot3 && this.cam.position.set(0, 8, 21); this.cam.lookAt(0, 7, 0); this.renderer.render(this.scene, this.cam);
    was.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; });
  }

  // ---- things the game can ask for ---------------------------------------------
  goto(view, dur = 1.6) { this.view = { from: this.at(this.view), to: view, t: 0, dur }; }
  setAct(i) { this.act = i; this.theatre.setAct(i); if (i === 2) this.theatre.setAct(-1); }
  curtains(open, rate = 1.5) { this.curtainTo = open; this.curtainRate = rate; }
  hop(from, to) { if (this.ring[to]) this.ring[to].material.opacity = 0.85; this.puppet.jump(laneX(from) / PUPPET, laneX(to) / PUPPET); }
  put(lane) { const p = this.puppet; p.x = p.from = p.to = laneX(lane) / PUPPET; p.hop = 1; }
  ready() { this.hand.forEach(h => { h.mode = 'rise'; h.t = 0; }); }
  rest() { this.hand.forEach(h => { if (h.mode !== 'down') h.mode = 'idle'; }); }
  glance(lane, dur, shut) { this.look.glance = { lane, t: 0, dur, shut }; }
  strikeAt(lanes, dur) { // hands fall so that they land exactly after dur seconds
    lanes.forEach((l, i) => { const side = lanes.length > 1 ? (lanes[i] === min(...lanes) ? 0 : 1) : (l < 2 ? 0 : 1); const H = this.hand[side], h = this.giant.hands[side]; H.mode = 'fall'; H.t = 0; H.dur = dur; H.lane = l; H.from.copy(h.pos); H.rot.copy(h.rot); });
  }
  landed(lanes, hit) {
    lanes.forEach(l => { this.dust.slam(laneX(l)); this.scraps.splinters(laneX(l)); });
    this.jolt(hit ? 1 : 0.62); if (hit) this.puppet.smash(); if (this.act === 1 && !this.calm) this.storm = 1;
    this.look.open = max(this.look.open, 0.5); this.look.glance = null;
  }
  jolt(k) { if (this.calm) k *= 0.25; this.shake = max(this.shake, k); }
  shock(k) { const L = this.look; L.shock = max(L.shock, 0.45 + k * 0.75); this.head.vrx -= 1.5 + 3.5 * k; this.head.vy += 1 + 5 * k; if (k > 0.6) { this.theatre.cheer = 1.6; this.scraps.confetti(k > 0.9 ? 70 : 34); } else this.theatre.cheer = max(this.theatre.cheer, 0.35 + k); }
  gloat() { this.look.gloat = 1.1; }
  point(on) { this.hand[1].mode = on ? 'point' : 'idle'; this.hand[1].t = 0; }
  stop(sec, slow = 0) { if (this.calm) return; this.freeze = sec; this.slowmo = slow; }
  caught(lane, gold) { this.dust.sparkle(laneX(lane), 1.0, 0.3, gold, gold ? 26 : 10); }
  say(on) { this.look.talk = on ? 1 : 0; }
  // Match the number of drawn threads to the number that is left.
  hold(share) {
    const want = share <= 0 ? 0 : max(1, Math.round(share * 12)), R = this.threads.ropes, order = [2, 0, 1, 3, 4, 5, 6, 9, 10, 7, 8, 11]; let cut = 0;
    order.forEach((i, k) => { const on = R[i].on && !R[i].cut; if (k < want && !on) this.threads.tie(i); if (k >= want && on) { this.threads.snap(i); this.scraps.snip(R[i].p[9]); cut++; } });
    this.shown = want; return cut;
  }
  think(brain, top) { this.net.read(brain, top); this.net.u.flow.value = 0; this.netTo = 1; this.net.group.visible = true; }
  forget() { this.netTo = 0; }
  breakMask() { this.broken = 0.0001; this.weave.mesh.visible = true; this.weave.u.show.value = 1; this.jolt(1.2); this.giant.face.inside.material.color.set(0x120302); this.giant.face.mouth.visible = false; this.giant.face.skin.userData.glow.value = 0.7; const f = this.giant.face; for (const o of [f.eyes[0].lid, f.eyes[0].low, f.eyes[0].rim, f.brows[0]]) o.visible = false; }
  mend() { this.broken = 0; this.fallen = 0; this.free = 0; this.weave.mesh.visible = false; this.weave.u.fall.value = 0; const f = this.giant.face; f.skin.userData.glow.value = 1; f.inside.material.color.set(0x5a0d05); this.giant.cap.visible = true; f.inside.visible = f.mouth.visible = f.jaw.visible = true; for (const e of f.eyes) { e.lid.visible = e.low.visible = e.rim.visible = true; e.g.visible = true; e.ball.material.uniforms.light.value = 1; } f.brows.forEach(b => { b.visible = true; }); f.pieces.forEach(m => { m.visible = true; m.userData.k = -1; }); this.look.loose = 0; this.giant.hands.forEach((h, i) => { h.group.visible = h.sleeve.visible = true; Object.assign(this.hand[i], { mode: 'idle', t: 0, v: 0 }); h.pos.set(h.side * 4.35, -6, -3.6); h.rot.set(0.5, 0, 0); }); this.look.gloat = this.look.shock = 0; this.look.moodTo = 0.2; }
  collapse() { this.fallen = 0.0001; this.hand.forEach(h => { h.mode = 'dead'; h.t = 0; }); }

  // ---- every frame ---------------------------------------------------------------
  at(v) {
    if (v.t < 1 && v.from) { const a = v.from, b = this.spot3(v.to), k = smooth(v.t); return { p: a.p.clone().lerp(b.p, k), l: a.l.clone().lerp(b.l, k) }; }
    return this.spot3(v.to);
  }
  spot3(n) {
    if (n === 'title') return { p: V(0, 5.4, 19.5), l: V(0, 5.9, 0) };
    if (n === 'puppet') return { p: V(0, 2.3, 11.5), l: V(0, 2.0, 0) };
    if (n === 'face') return { p: V(0, 9.6, 12.5), l: V(0, 12.3, -13) };
    if (n === 'bow') return { p: V(0, 4.0, 15.5), l: V(0, 4.4, -2) };
    return { p: V(0, 8.2, 21), l: V(0, 7.2, 0) };
  }

  frame(dt, s) {
    // s: { beat, spb, items, pulse, held, lane, playing }
    dt = min(0.05, dt); const real = dt; if (this.freeze > 0) { this.freeze -= dt; dt *= 0.04; } else if (this.slowmo > 0) { this.slowmo -= dt; dt *= 0.32; }
    const t = this.time += dt, L = this.look, P = this.puppet, g = this.giant, f = g.face;
    this.resize();
    this.curtain = this.curtainTo > this.curtain ? min(this.curtainTo, this.curtain + dt * this.curtainRate) : max(this.curtainTo, this.curtain - dt * this.curtainRate);
    this.theatre.open(smooth(this.curtain)); this.theatre.tick(t, dt);
    const inside = this.curtain > 0.01; g.group.visible = this.buttons.group.visible = this.threads.mesh.visible = inside; g.hands.forEach((h, i) => { h.group.visible = h.sleeve.visible = inside && this.rise > 0.02; });

    // puppet and follow spot
    P.tick(this.freeze > 0 ? dt : real, t, { pulse: s.pulse || 0, held: s.held || 0, strings: this.shown > 0 ? 1 : 0, dance: this.free });
    const px = P.root.position.x * PUPPET;
    this.spot.target.position.set(px, 0.9, P.root.position.z); this.spot.target.updateMatrixWorld();
    this.spot.position.x = ease(this.spot.position.x, px * 0.6, 6, dt); this.spot.position.y = 21 - 7 * P.sit; this.spot.position.z = 13 + 6 * P.sit; this.cone.visible = P.sit < 0.5;
    this.cone.position.set((this.spot.position.x + px) / 2, 11.2, 5.4); this.cone.lookAt(this.spot.position); this.cone.rotateX(PI / 2);

    // ---- the giant
    const talk = L.talk ? abs(sin(t * 15) * sin(t * 6.3 + 1)) * 0.75 : 0;
    L.shock = max(0, L.shock - dt * 1.15); L.gloat = max(0, L.gloat - dt * 1.0);
    let gx = px / 9.2, gy = -0.36, rate = 13, openTo = L.openTo, moodTo = L.moodTo, pupil = 0.18, glow = 0.12 + 0.35 * this.sure, jaw = talk;
    if (L.glance) { const G = L.glance; G.t += dt; if (!G.shut && G.t < G.dur) { gx = laneX(G.lane) / 5.4; gy = -0.44; rate = 42; glow = 1.5; pupil = 0.13; openTo = 1.12; } else { openTo = 0; rate = 20; } }
    if (L.shock > 0.02) { openTo = 1 + 0.38 * min(1, L.shock); moodTo = -1; pupil = 0.09; jaw = max(jaw, min(1, L.shock * 1.1)); }
    else if (L.gloat > 0.02) { openTo = min(openTo, 0.72); moodTo = 1; jaw = max(jaw, 0.35 * abs(sin(t * 16)) * min(1, L.gloat)); }
    L.gx = ease(L.gx, gx, rate, dt); L.gy = ease(L.gy, gy, rate, dt); L.open = ease(L.open, openTo, L.glance && !L.glance.shut && L.glance.t < L.glance.dur ? 40 : 17, dt); L.mood = ease(L.mood, moodTo, 9, dt); L.jaw = ease(L.jaw, jaw, 30, dt); L.pupil = ease(L.pupil, pupil, 14, dt); L.glow = ease(L.glow, glow, 16, dt);
    f.pose({ gx: L.gx, gy: L.gy, open: L.open, jaw: L.jaw, mood: L.mood, pupil: L.pupil, glow: L.glow, loose: this.broken ? 1 : L.loose, time: t });
    const H = this.head; // springs
    H.vrx += (-H.rx * 90 - H.vrx * 11) * dt; H.rx += H.vrx * dt * 0.35; H.vy += (-H.y * 70 - H.vy * 10) * dt; H.y += H.vy * dt;
    H.ry = ease(H.ry, px * 0.028, 4, dt); H.rz = ease(H.rz, -px * 0.012 + (L.gloat > 0 ? 0.05 * sin(t * 14) * L.gloat : 0), 6, dt);
    const lift = smooth(this.rise);
    g.group.position.set(0, HEAD_Y - (1 - lift) * 19 + 0.14 * sin(t * 1.1), HEAD_Z);
    g.head.position.set(px * 0.06, H.y * 0.5 + (s.pulse || 0) * -0.09, 0); g.head.rotation.set(H.rx + 0.06 + 0.014 * sin(t * 0.9), H.ry, H.rz);
    g.rays.rotation.z = t * 0.025; g.body.visible = this.fallen < 5.6; g.collar.rotation.z = 0.012 * sin(t * 0.8);
    if (this.broken) this.crumble(dt, t);

    // hands
    g.hands.forEach((h, i) => this.moveHand(h, this.hand[i], i, dt, t, s, lift, real));

    // threads
    this.scene.updateMatrixWorld();
    HOLD.forEach(([hi, fi], i) => { const h = g.hands[hi]; this._tops[i].copy(h.tips[fi]).applyMatrix4(h.group.matrixWorld); P.pins[i].getWorldPosition(this._ends[i]); });
    this.threads.tick(dt, this._tops, this._ends, s.held || 0, t);

    this.ring.forEach(m => { m.material.opacity = max(0, m.material.opacity - real * 2.6); m.visible = m.material.opacity > 0.01; });
    this.halo = ease(this.halo, s.sure ?? 0, s.sure ? 7 : 3, real); g.lit.value = this.halo;

    // the mind
    this.netShow = ease(this.netShow, this.netTo, this.netTo ? 14 : 9, dt); this.net.u.show.value = this.netShow; this.net.u.time.value = t; this.net.u.flow.value = min(1.6, this.net.u.flow.value + dt * 3.4); this.net.beadMat.opacity = this.netShow; this.net.veil.material.uniforms.k.value = this.netShow * 0.8; this.threads.mesh.material.uniforms.dim.value = 1 - 0.8 * this.netShow; this.net.group.visible = this.netShow > 0.01;
    const W = this.weave.u; W.time.value = t; W.jaw.value = L.jaw; W.heat.value = ease(W.heat.value, 0.2 + 0.7 * this.sure + L.shock, 6, dt);

    // items, dust, lamps
    if (s.items) this.buttons.draw(s.items, s.beat, s.spb, t); else this.buttons.draw([], 0, 1, t);
    this.dust.tick(dt); this.scraps.tick(dt);
    const T = this.theatre; T.lamps.forEach((m, l) => { const on = s.lamp ? s.lamp[l] : 0.35; const c = m.material.color; const red = s.red || 0; c.setRGB(1 * (0.25 + on), (0.45 * (1 - red) + 0.03) * (0.25 + on), (0.12 * (1 - red) + 0.01) * (0.25 + on)); });
    this.key.intensity = 2.35 * (1 - 0.35 * this.netShow) * (this.dim ?? 1); this.foot.intensity = 560 * (1 - 0.4 * this.netShow) * (this.dim ?? 1) * (1 + 0.25 * (s.pulse || 0)); T.back.material.uniforms.k.value = (1 - 0.6 * this.netShow) * (this.dim ?? 1) * (1 + 0.12 * (s.pulse || 0));

    this.storm = max(0, this.storm - real * 3.2); const fl = this.storm > 0 ? this.storm * (0.6 + 0.4 * sin(t * 70)) : 0; this.sky.intensity = 0.55 + 1.5 * fl; T.sets[1].bolts.forEach(b => { b.material.emissive.setRGB(fl, fl * 0.8, fl * 0.35); });

    // camera
    const v = this.view; if (v.t < 1) v.t = min(1, v.t + dt / v.dur); const c = this.at(v);
    this.shake = max(0, this.shake - dt * 2.6); const k = this.shake * this.shake;
    this.camX = ease(this.camX || 0, px * 0.09, 5, dt); this.push = ease(this.push || 0, this.netTo ? 1 : 0, 6, dt);
    this.cam.position.set(c.p.x + this.camX + k * 0.5 * sin(t * 61), c.p.y + k * 0.6 * sin(t * 47 + 1) + 0.05 * sin(t * 0.6), c.p.z - this.push * 0.7);
    this.cam.lookAt(c.l.x + this.camX * 0.5, c.l.y + k * 0.25 * sin(t * 53), c.l.z); this.cam.rotation.z += k * 0.018 * sin(t * 39);
    const pitch = atan((c.p.y - c.l.y) / (c.p.z - c.l.z)); T.valance.position.y = c.p.y + (c.p.z - 2.7) * tan(atan(this.half) - pitch) + 0.55;
    this.renderer.shadowMap.autoUpdate = inside || t < 1;
    this.renderer.render(this.scene, this.cam);
  }

  moveHand(h, H, i, dt, t, s, lift, real) {
    const side = h.side, pulse = s.pulse || 0; H.t += H.mode === 'fall' ? real : dt;
    const set = (x, y, z, rx, ry, rz, rate, shape) => { h.pos.set(ease(h.pos.x, x, rate, dt), ease(h.pos.y, y, rate, dt), ease(h.pos.z, z, rate, dt)); h.rot.set(ease(h.rot.x, rx, rate, dt), ease(h.rot.y, ry, rate, dt), ease(h.rot.z, rz, rate, dt)); this.shapeTo(h, shape, rate, dt); };
    const px = this.puppet.root.position.x * PUPPET, low = (1 - lift) * 15;
    if (H.mode === 'idle') set(side * 4.35 + px * 0.16, 8.5 + 0.3 * sin(t * 1.3 + i * 2.1) - pulse * 0.28 - low, -3.6 + 0.2 * sin(t * 0.9 + i), 0.5 + 0.06 * sin(t * 1.7 + i), -side * 0.25, side * 0.05 * sin(t), 9, 'hang');
    else if (H.mode === 'rise') set(side * 4.25 + px * 0.1, 11.3 + 0.12 * sin(t * 30) * min(1, H.t * 2), -2.6, -0.55, -side * 0.2, -side * 0.14, 11, 'rise');
    else if (H.mode === 'fall') {
      const k = min(1, H.t / H.dur), a = k < 0.5 ? k * 2 : 1, b = k < 0.5 ? 0 : (k - 0.5) * 2, x = laneX(H.lane), e = a * a * (3 - 2 * a);
      h.pos.set(H.from.x + (x - H.from.x) * e, (H.from.y + (7.2 - H.from.y) * e) * (1 - b * b) + 0.55 * b * b, H.from.z + (-0.95 - H.from.z) * e);
      h.rot.set(H.rot.x + (-0.5 - H.rot.x) * e + 0.53 * b * b, H.rot.y * (1 - e), H.rot.z * (1 - e)); this.shapeTo(h, 'slap', 60, dt);
      if (k >= 1) { H.mode = 'down'; H.t = 0; }
    } else if (H.mode === 'down') { h.pos.y = 0.55 + 0.1 * exp(-H.t * 18) * sin(H.t * 70); if (H.t > 0.3) { H.mode = 'lift'; H.t = 0; } }
    else if (H.mode === 'lift') { set(side * 4.35, 8.5, -3.6, 0.3, -side * 0.25, 0, 7, 'claw'); if (H.t > 0.5) H.mode = 'idle'; }
    else if (H.mode === 'point') set(side * 2.55, 7.7 + 0.12 * sin(t * 3), -1.2 + 0.35 * sin(t * 6) * exp(-H.t * 1.5), -0.02, -side * 0.12, side * 0.1, 8, 'point');
    else if (H.mode === 'dead') { H.v = (H.v || 0) + dt * 22; h.pos.y -= H.v * dt; h.rot.x += dt * 0.9; this.shapeTo(h, 'hang', 4, dt); if (h.pos.y < -9) { h.group.visible = h.sleeve.visible = false; } }
    if (H.mode !== 'dead') H.v = 0;
    h.bend(H.mode === 'idle' ? 0.1 + pulse * 0.1 : 0.02, t + i * 1.4);
    h.place(this._t.set(side * 6.6, 7.4 - low, -13));
  }
  shapeTo(h, name, rate, dt) { const q = POSES[name], s = h.shape; for (let j = 0; j < 3; j++) s.c[j] = ease(s.c[j], q.c[j], rate, dt); s.spread = ease(s.spread, q.spread, rate, dt); s.thumb = ease(s.thumb, q.thumb, rate, dt); if (q.index) s.index = q.index; s.mix = ease(s.mix, q.index ? 1 : 0, rate, dt); }

  crumble(dt, t) { // the left half of the mask is gone; the thread face looks out
    const f = this.giant.face; this.broken += dt; const b = this.broken;
    f.pieces.forEach((m, i) => {
      const d = m.userData; if (d.keep === undefined) d.keep = d.home.x > 0.06 + 0.1 * sin(i * 3.1); const v = d.v, out = 1 - exp(-3.2 * b);
      if (!d.keep) { const e = max(0, b - 0.25); m.position.copy(d.home).addScaledVector(d.out, out * (0.5 + 0.7 * v)); m.position.z += out * (0.5 + v); m.position.y -= e * e * 1.1; m.rotation.set(d.spin.x * 9 * out + e * 2 * d.spin.x, d.spin.y * 9 * out + e * 3 * d.spin.y, d.spin.z * 7 * out); m.visible = m.position.y > -5; }
      else { const pulse = exp(-2 * b) * 0.35; m.position.copy(d.home).addScaledVector(d.out, pulse * (0.4 + v) + 0.018 * v + 0.012 * sin(t * 1.4 + i)); m.rotation.set(d.spin.x * (0.05 + pulse), d.spin.y * (0.05 + pulse), 0); }
      if (this.fallen) { const e = max(0, this.fallen - 0.5 - v * 1.6); m.position.y -= e * e * 1.7; m.position.z += e * 0.25; m.rotation.x += e * d.spin.x * 5; m.rotation.z += e * d.spin.z * 5; if (m.position.y < -5) m.visible = false; }
    });
    if (this.fallen) {
      this.fallen += dt; this.weave.u.fall.value = max(0, this.fallen - 1.4) * 0.42; const e = max(0, this.fallen - 2.0);
      f.eyes.forEach((q, i) => { const w = max(0, 1 - max(0, e - 0.5 - i * 0.35) * 1.3); q.ball.material.uniforms.light.value = w; q.g.visible = w > 0.02; if (e > 0.05) q.lid.visible = q.low.visible = q.rim.visible = false; }); if (e > 0.1) f.brows.forEach(o => { o.visible = false; }); f.jaw.position.y -= max(0, this.fallen - 1.1) ** 2 * 1.4; if (this.fallen > 3.2) f.jaw.visible = false; if (e > 0.1) f.inside.visible = false;
      const d = max(0, this.fallen - 4.1); if (d > 0) { this.rise = max(0, 1 - d * d * 0.16); }
    }
  }

  // Frame times decide the resolution: smooth first, sharp second.
  adapt(ms) {
    const a = this.slow; a.sum += min(60, ms); if (++a.n < 45) return; const avg = a.sum / a.n; a.n = a.sum = 0;
    if (avg > 23 && this.cap > 0.9) this.cap = max(0.9, this.cap - 0.2);
    else if (avg > 30 && this.renderer.shadowMap.enabled && this.cap <= 0.9) { this.key.castShadow = false; }
    this.avg = avg;
  }

  // Where a point of the stage lands on the screen, in CSS pixels.
  project(x, y, z) { const v = this._t.set(x, y, z).project(this.cam); return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h }; }
}
