// All the music and noises, made from arithmetic when the game starts.
// One tune in three dances. The buttons the player catches are its melody.

const SR = 32000;
const { sin, PI, exp, random, floor, min, max, pow, tanh, abs } = Math;
const hz = m => 440 * pow(2, (m - 69) / 12);

// Eight bars in D minor: chord (as MIDI notes) and the melody for each bar.
const BARS = [
  { bass: [38, 45], chord: [57, 62, 65], tune: [74, 77, 81] },   // Dm
  { bass: [45, 40], chord: [55, 61, 64], tune: [79, 76, 73] },   // A7
  { bass: [38, 45], chord: [57, 62, 65], tune: [74, 81, 77] },   // Dm
  { bass: [43, 38], chord: [55, 58, 62], tune: [79, 74, 70] },   // Gm
  { bass: [43, 46], chord: [58, 62, 67], tune: [70, 74, 79] },   // Gm
  { bass: [41, 38], chord: [57, 62, 65], tune: [81, 77, 74] },   // Dm
  { bass: [45, 49], chord: [57, 61, 67], tune: [69, 73, 79] },   // A7
  { bass: [38, 33], chord: [57, 62, 65], tune: [86, 81, 74] },   // Dm
];

// ---- building the instruments ------------------------------------------------
const make = (sec, f) => { const n = floor(sec * SR), a = new Float32Array(n); f(a, n); return a; };
function pluck(f, sec, bright, damp) { // a string that forgets
  return make(sec, (a, n) => {
    const p = floor(SR / f), step = f * (p + 0.5) / SR, b = new Float32Array(p); let y = 0; for (let i = 0; i < p; i++) { y += ((random() * 2 - 1) - y) * bright; b[i] = y; }
    let k = 0, now = 0, next = b[0], at = 0; const tick = () => { const j = (k + 1) % p, o = b[k]; b[k] = (b[k] + b[j]) * 0.5 * damp; k = j; return o; };
    for (let i = 0; i < n; i++) { at += step; while (at >= 1) { at--; now = next; next = tick(); } a[i] = (now + (next - now) * at) * min(1, (n - i) / 900); } // read between the samples, so it stays in tune
  });
}
function bell(f, sec) { // music box
  const P = [[1, 1, 3.2], [2.01, 0.42, 4.6], [3.02, 0.16, 7], [5.41, 0.2, 13], [8.9, 0.09, 24]];
  return make(sec, (a, n) => { for (const [r, g, d] of P) { const w = 2 * PI * f * r / SR; if (f * r > SR * 0.45) continue; for (let i = 0; i < n; i++) { const t = i / SR; a[i] += sin(w * i) * g * exp(-t * d) * min(1, i / 24); } } for (let i = 0; i < 260; i++) a[i] += (random() - 0.5) * 0.25 * (1 - i / 260); for (let i = 0; i < 600; i++) a[n - 1 - i] *= i / 600; });
}
function organ(fs, sec) { // fairground pipes, out of breath
  return make(sec, (a, n) => { for (const f of fs) for (const [h, g] of [[1, 1], [2, 0.42], [3, 0.5], [4, 0.12], [5, 0.2]]) for (const d of [-0.0022, 0.0022]) { const w = 2 * PI * f * h * (1 + d) / SR, ph = random() * 6; for (let i = 0; i < n; i++) a[i] += sin(w * i + ph + 0.02 * sin(i * 0.0012)) * g; } let y = 0; for (let i = 0; i < n; i++) { const t = i / SR; y += ((random() * 2 - 1) - y) * 0.3; a[i] = (a[i] * 0.4 / fs.length + y * 0.07) * min(1, t * 90) * min(1, (sec - t) * 26); } });
}
function brass(f, sec, cut = 5) { // tuba
  return make(sec, (a, n) => { let y = 0, z = 0; for (let i = 0; i < n; i++) { const t = i / SR, p = (f * t) % 1, s = 2 * p - 1; const env = min(1, t * 55) * exp(-t * 3.4) * min(1, (sec - t) * 22); const c = min(0.9, 2 * PI * f * (1.2 + cut * env) / SR); y += (s - y) * c; z += (y - z) * c; a[i] = tanh(z * 1.7) * env; } });
}
function bow(f, sec, trem = 0) { // a desk of violins
  return make(sec, (a, n) => { let y = 0, z = 0; const v = [-0.006, -0.002, 0.003, 0.007].map(d => ({ d, p: random() })); for (let i = 0; i < n; i++) { const t = i / SR; let s = 0; for (const o of v) { o.p = (o.p + f * (1 + o.d) * (1 + 0.0035 * sin(t * 36)) / SR) % 1; s += 2 * o.p - 1; } const c = 0.23; y += (s / 4 - y) * c; z += (y - z) * c; const e = min(1, t * (trem ? 8 : 40)) * min(1, (sec - t) * 18) * (trem ? 0.55 + 0.45 * sin(t * trem) : 2 * exp(-t * 3)); a[i] = z * e; } });
}
const noiseHit = (sec, dec, lp, hp) => make(sec, (a, n) => { let y = 0, z = 0; for (let i = 0; i < n; i++) { const x = random() * 2 - 1; y += (x - y) * lp; z += (y - z) * hp; a[i] = (y - z) * exp(-i / SR * dec); } });
function mix(...xs) { const n = max(...xs.map(([b, , at = 0]) => b.length + floor(at * SR))), a = new Float32Array(n); for (const [b, g, at = 0] of xs) { const o = floor(at * SR); for (let i = 0; i < b.length; i++) a[i + o] += b[i] * g; } return a; }
const thump = (f0, f1, sec, dec) => make(sec, (a, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += (f1 + (f0 - f1) * exp(-t * 26)) / SR; a[i] = tanh(sin(2 * PI * p) * 1.6) * exp(-t * dec) * min(1, i / 40); } });
const clack = (f, dec = 60) => make(0.09, (a, n) => { for (let i = 0; i < n; i++) { const t = i / SR; a[i] = (sin(2 * PI * f * t) + 0.6 * sin(2 * PI * f * 2.63 * t)) * exp(-t * dec) + (random() - 0.5) * exp(-t * 400); } });
function voices(sec, n0, f0, f1, vowel, spread = 0.12) { // a crowd, or one wooden giant
  return make(sec, (a, n) => {
    const V = Array.from({ length: n0 }, () => ({ p: random(), d: 1 + (random() - 0.5) * spread, o: random() * 0.07 * (n0 > 1 ? 1 : 0), g: 0.6 + random() * 0.6 })), src = new Float32Array(n);
    for (const v of V) for (let i = 0; i < n; i++) { const t = i / SR - v.o; if (t < 0) continue; const u = t / sec, f = (f0 + (f1 - f0) * sin(min(1, u * 1.4) * PI * 0.5)) * v.d * (1 + 0.01 * sin(t * 33 + v.p * 9)); v.p = (v.p + f / SR) % 1; src[i] += ((v.p < 0.12 ? 1 - v.p / 0.12 : 0) - 0.06 + (random() - 0.5) * 0.12) * v.g * sin(PI * min(1, u * 1.02)) ** 0.6; }
    for (const [f, bw, g] of vowel) { const r = exp(-PI * bw / SR), c = 2 * r * Math.cos(2 * PI * f / SR); let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const y = src[i] * (1 - r) + c * y1 - r * r * y2; y2 = y1; y1 = y; a[i] += y * g; } }
    let m = 0; for (const x of a) m = max(m, abs(x)); for (let i = 0; i < n; i++) a[i] /= m || 1;
  });
}
const OH = [[420, 90, 1], [820, 110, 0.6], [2500, 200, 0.12]], AH = [[720, 110, 1], [1150, 130, 0.7], [2600, 220, 0.2]], EE = [[300, 80, 1], [2100, 180, 0.4], [2900, 220, 0.2]], EH = [[540, 90, 1], [1700, 160, 0.45], [2500, 200, 0.2]];

function* build(b) {
  const notes = new Set(), bass = new Set();
  BARS.forEach(x => { x.tune.forEach(n => notes.add(n)); x.bass.forEach(n => bass.add(n)); });
  for (const n of notes) { b['bell' + n] = bell(hz(n), 1.5); yield; } [93, 98].forEach(n => { b['bell' + n] = bell(hz(n), 1.1); });
  for (const n of bass) { b['tuba' + n] = mix([brass(hz(n), 0.42), 0.75], [pluck(hz(n), 0.42, 0.5, 0.992), 0.35]); b['low' + n] = brass(hz(n), 0.2, 7); yield; }
  for (const [i, x] of BARS.entries()) { b['pipes' + i] = organ(x.chord.map(hz), 0.17); b['long' + i] = organ(x.chord.map(n => hz(n + 12)), 0.42); x.chord.forEach(n => { b['harp' + n] = b['harp' + n] || mix([pluck(hz(n + 12), 0.8, 0.8, 0.994), 1.9]); b['bow' + n] = b['bow' + n] || bow(hz(n + 12), 0.2); }); yield; }
  yield; b.tremolo = mix([bow(hz(69), 2.6, 74), 0.5], [bow(hz(73), 2.6, 80), 0.5], [bow(hz(76), 2.6, 77), 0.5], [bow(hz(57), 2.6, 71), 0.6]);
  b.snare = mix([noiseHit(0.16, 34, 0.9, 0.25), 1.2], [thump(260, 170, 0.1, 40), 0.45]); b.tick = noiseHit(0.05, 90, 0.95, 0.5); b.cymbal = mix([noiseHit(1.3, 3.6, 0.98, 0.72), 2]); b.kick = thump(130, 48, 0.3, 13);
  yield; b.timp = thump(120, 73, 0.9, 5); b.wood = clack(840); b.jaw = clack(410, 85); b.hop = mix([clack(560, 80), 0.6], [thump(300, 160, 0.06, 60), 0.3]);
  yield; b.slam = mix([thump(170, 38, 0.8, 7), 0.62], [noiseHit(0.5, 11, 0.35, 0.02), 0.7], [clack(180, 26), 0.3], [clack(236, 30), 0.25, 0.018]);
  yield; b.snap = mix([pluck(520, 0.35, 0.95, 0.975), 0.9], [make(0.14, (a, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / n; p += (900 + 3600 * t) / SR; a[i] = sin(2 * PI * p) * (1 - t) * 0.4; } }), 0.6], [noiseHit(0.05, 100, 0.95, 0.4), 0.8]);
  yield; b.swish = make(0.3, (a, n) => { let y = 0, z = 0; for (let i = 0; i < n; i++) { const t = i / n, c = 0.05 + 0.5 * t * t; y += ((random() * 2 - 1) - y) * c; z += (y - z) * 0.05; a[i] = (y - z) * sin(PI * t) * 1.3; } });
  yield; b.crack = mix(...Array.from({ length: 9 }, () => [bell(1900 + random() * 3600, 0.25), 0.1 + random() * 0.14, random() * 0.14]), [noiseHit(0.12, 45, 0.95, 0.5), 0.9]);
  yield; b.shatter = mix(...Array.from({ length: 46 }, () => [bell(1300 + random() * 4600, 0.35), 0.05 + random() * 0.12, pow(random(), 1.7) * 1.1]), [noiseHit(0.9, 6, 0.9, 0.3), 1], [thump(200, 36, 0.9, 5), 0.9]);
  yield; b.gasp = voices(0.75, 22, 250, 330, OH, 0.7); b.cheer = voices(1.5, 26, 260, 390, AH, 0.8); b.aww = voices(0.95, 18, 280, 180, AH, 0.7);
  yield; b.claps = make(3.4, (a, n) => { for (let k = 0; k < 620; k++) { const o = floor(pow(random(), 0.9) * (n - 2600)), g = (0.25 + random() * 0.75) * (1 - o / n * 0.75) * min(1, o / 4000), d = 260 + random() * 260, lp = 0.35 + random() * 0.4; let y = 0, z = 0; for (let i = 0; i < 700; i++) { y += ((random() * 2 - 1) - y) * lp; z += (y - z) * 0.2; a[o + i] += (y - z) * g * exp(-i / d * 2.4) * 1.3; } } });
  [AH, EH, OH, EE, AH, OH].forEach((v, i) => { b['say' + i] = voices(0.13, 1, 92 + i * 5, 80 + ((i * 13) % 26), v); });
  yield; b.laugh = mix(...[0, 1, 2, 3].map(i => [voices(0.15, 1, 112 - i * 6, 84 - i * 5, AH), 0.9 - i * 0.12, i * 0.17]));
  yield; b.stab = organ([50, 56, 59, 65].map(hz), 0.5); b.fan = organ([62, 66, 69, 74].map(hz), 0.7);
}

export class Sound {
  constructor() { this.ctx = null; this.on = true; this.off = 0; this.song = null; this.level = 0; this.raw = {}; this.work = build(this.raw); this.ready = false; }

  // Build a few instruments at a time while the title is on screen, so the first tap is instant.
  prepare(ms = 6) { if (this.ready) return; const t = performance.now(); while (performance.now() - t < ms) if (this.work.next().done) { this.ready = true; return; } }

  // Must be called from a tap.
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C({ latencyHint: 'interactive' });
      this.prepare(1e9); const c = this.ctx, raw = this.raw; this.b = {};
      for (const k in raw) { const buf = c.createBuffer(1, raw[k].length, SR); buf.copyToChannel(raw[k], 0); this.b[k] = buf; } this.raw = {};
      this.master = c.createGain(); this.master.gain.value = this.on ? 0.5 : 0;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
      const soft = c.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) curve[i] = tanh((i - 512) / 512 * 1.5) * 0.93; soft.curve = curve; // never clips
      this.music = c.createGain(); this.fx = c.createGain(); this.music.gain.value = 0.85; this.music.connect(this.master); this.fx.connect(this.master); this.master.connect(comp); comp.connect(soft); soft.connect(c.destination);
      // the hall
      const n = floor(1.5 * c.sampleRate), ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += ((random() * 2 - 1) - y) * (0.6 - 0.45 * t); d[i] = y * pow(1 - t, 3.2) * (i < 500 ? 0 : 1); } }
      const v = c.createConvolver(); v.buffer = ir; this.hall = c.createGain(); this.hall.gain.value = 0.55; this.hall.connect(v); v.connect(this.master);
      c.resume?.();
    } catch (e) { this.ctx = null; }
  }

  mute(m) { this.on = !m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.03); }

  // The clock everything runs on: audio time when there is audio, wall time when not.
  now() {
    const w = performance.now() / 1000; if (!this.ctx || this.ctx.state !== 'running') return w + this.off;
    const o = this.ctx.currentTime - w, d = o - this.off;
    if (!this.synced || abs(d) > 0.06) { // the audio clock started, stopped or jumped: carry the song along
      const s = this.song; if (s) { s.t0 += d; if (s.held) { s.held += d; s.heldAt += d; } } this.off = o; this.synced = true;
    } else this.off += d * 0.04;
    return w + this.off;
  }
  get lag() { const c = this.ctx; return c && c.state === 'running' ? min(0.25, c.outputLatency || c.baseLatency || 0) : 0; }

  play(name, { at = 0, gain = 1, rate = 1, pan = 0, hall = 0.25, out = 'fx' } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.b[name]) return;
    const s = c.createBufferSource(); s.buffer = this.b[name]; s.playbackRate.value = rate; const g = c.createGain(); g.gain.value = gain; s.connect(g); let o = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p; }
    o.connect(this[out]); if (hall) { const h = c.createGain(); h.gain.value = hall; o.connect(h); h.connect(this.hall); }
    s.start(max(c.currentTime, at)); return s;
  }

  // ---- the band ----------------------------------------------------------------
  // A song has a meter, a tempo and a moment t0 at which beat 0 falls.
  begin(act, bpm, meter, lead) { this.song = { act, spb: 60 / bpm, meter, t0: this.now() + 0.12 + lead * 60 / bpm, next: -lead, held: 0, drums: true, strike: () => true }; return this.song; }
  end() { this.song = null; }
  beat() { const s = this.song; if (!s) return 0; const t = s.held ? s.heldAt : this.now() - this.lag; return (t - s.t0) / s.spb; }
  timeOf(beat) { return this.song.t0 + beat * this.song.spb; }
  hold() { const s = this.song; if (!s || s.held) return; s.held = this.now(); s.heldAt = s.held - this.lag; this.trem = this.play('tremolo', { gain: 0.42, hall: 0.5, out: 'music' }); this.play('timp', { gain: 0.5, hall: 0.6 }); }
  release() { const s = this.song; if (!s || !s.held) return; s.t0 += this.now() - s.held; s.held = 0; try { this.trem?.stop(); } catch (e) { /* already over */ } }

  pump() {
    const s = this.song; if (!s || s.held) return;
    const horizon = this.now() + 0.16;
    while (this.timeOf(s.next) < horizon) { this.bar(s, s.next); s.next++; }
  }

  bar(s, k) {
    const M = s.meter, t = this.timeOf(k), h = s.spb, i = ((k % M) + M) % M, n = floor(k / M), B = BARS[((n % 8) + 8) % 8], bi = ((n % 8) + 8) % 8, L = this.level;
    const p = (name, dt, gain, o = {}) => this.play(name, { at: t + dt * h, gain, out: 'music', hall: 0.2, ...o });
    if (k < 0) { p('wood', 0, 0.55, { rate: i === 0 ? 1.35 : 1 }); if (k === -1) { p('tick', 0.5, 0.3); p('tick', 0.75, 0.4); } return; }
    const last = i === M - 1;
    if (s.act === 0) { // march in four
      if (i === 0) { p('tuba' + B.bass[0], 0, 0.54); p('kick', 0, 0.5); } if (i === 2) { p('tuba' + B.bass[1], 0, 0.48); p('kick', 0, 0.36); }
      p('pipes' + bi, 0.5, i % 2 ? 0.34 : 0.4, { pan: -0.3 }); if (i === 1 || last) p('pipes' + bi, 0, 0.36, { pan: -0.3 });
      p('tick', 0.5, 0.12); if (i === 1) p('snare', 0, 0.3); if (i === 2) { p('snare', 0.5, 0.18); p('snare', 0.75, 0.24); } if (last) { p('snare', 0, 0.42); if (n % 4 === 3) { p('snare', 0.5, 0.25); p('snare', 0.66, 0.28); p('snare', 0.83, 0.32); } }
      if (L > 0.35 && !last) { p('harp' + B.chord[i % 3], 0, 0.2, { pan: 0.4 }); p('harp' + B.chord[(i + 1) % 3], 0.5, 0.2, { pan: 0.4 }); }
      if (L > 0.65) { p('bow' + B.chord[(i + 2) % 3], 0, 0.3, { pan: 0.25 }); p('bow' + B.chord[(i + 1) % 3], 0.5, 0.26, { pan: 0.25 }); }
    } else if (s.act === 1) { // waltz in three
      if (i === 0) { p('tuba' + B.bass[n % 2], 0, 0.56); p('kick', 0, 0.42); p('long' + bi, 0, 0.16, { pan: 0.3 }); } else { p('pipes' + bi, 0, 0.42, { pan: -0.3 }); p('tick', 0, 0.16); }
      p('harp' + B.chord[(i * 2) % 3], 0, 0.24, { pan: 0.4 }); p('harp' + B.chord[(i * 2 + 1) % 3], 0.5, 0.22, { pan: 0.45 });
      if (last) { p('snare', 0, 0.36); if (n % 4 === 3) { p('snare', 0.5, 0.22); p('snare', 0.75, 0.28); } }
      if (L > 0.4) { p('bow' + B.chord[2 - i], 0, 0.3, { pan: 0.2 }); p('bow' + B.chord[2 - i], 0.33, 0.18, { pan: 0.2 }); p('bow' + B.chord[2 - i], 0.66, 0.2, { pan: 0.2 }); }
    } else { // galop in two
      p('low' + B.bass[i], 0, 0.5); p('low' + B.bass[i], 0.5, 0.32); p('kick', 0, i ? 0.3 : 0.55); p('pipes' + bi, 0.5, 0.42, { pan: -0.3 });
      for (let q = 0; q < 4; q++) p('bow' + B.chord[(q + i) % 3], q / 4, q ? 0.2 : 0.32, { pan: 0.25 });
      p('tick', 0.25, 0.12); p('tick', 0.5, 0.18); p('tick', 0.75, 0.12); if (last) { p('snare', 0, 0.46); p('snare', 0.5, 0.2); p('snare', 0.75, 0.26); }
      if (L > 0.5) { p('harp' + B.chord[(n + i) % 3], 0, 0.26, { pan: 0.45 }); p('harp' + B.chord[(n + i + 1) % 3], 0.5, 0.24, { pan: 0.45 }); }
      if (i === 0 && n % 4 === 0) p('cymbal', 0, 0.16);
    }
  }

  // the melody note that belongs to a button
  melody(item, meter) { const B = BARS[item.bar % 8], n = B.tune[meter === 2 ? item.bar % 3 : item.step], at = this.song ? this.timeOf(item.beat) : 0; this.play('bell' + n, { at, gain: 0.42, hall: 0.4, pan: (item.lane - 1.5) * 0.35 }); }

  // ---- speech --------------------------------------------------------------------
  // One clack of the jaw and one grunt per syllable; returns how long it takes.
  speak(text) { const n = min(26, max(2, (text.match(/[aeiouy]+|\d/gi) || []).length)); let t = 0.02; const t0 = this.ctx ? this.ctx.currentTime : 0; for (let i = 0; i < n; i++) { this.play('say' + floor(random() * 6), { at: t0 + t, gain: 0.5, rate: 0.86 + random() * 0.26 - (i === n - 1 ? 0.12 : 0), hall: 0.45 }); this.play('jaw', { at: t0 + t, gain: 0.16, rate: 0.9 + random() * 0.3, hall: 0.3 }); t += 0.078 + random() * 0.034 + (random() < 0.14 ? 0.07 : 0); } return t; }
}
