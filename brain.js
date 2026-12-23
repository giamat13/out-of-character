// The rival's mind.
//
// A small neural network that guesses which of the four lanes the player will
// be standing in when the hand comes down. It is trained in two steps:
//   1. Before the game: on thousands of simulated players (prior.js holds the result),
//      so it starts out knowing how people tend to move.
//   2. During the game: after every single strike it runs a few steps of gradient
//      descent on what this player actually did.
//
// Its inputs are "memories": small tables that count what the player did in similar
// moments (after going left, after being hit, when gold was on the table...).

export const LANES = 4;
export const HIDDEN = 22;

const NONE = LANES; // "no lane yet"

// Each memory looks at the moment, picks a row, and keeps fading counts in it.
// "abs" memories count lanes; "rel" memories count steps relative to an anchor lane.
const MEMORIES = [
  { id: 'lane',      rows: 1,   kind: 'abs', row: () => 0 },
  { id: 'after1',    rows: 5,   kind: 'abs', row: m => m.l1 },
  { id: 'after2',    rows: 25,  kind: 'abs', row: m => m.l2 * 5 + m.l1 },
  { id: 'after3',    rows: 125, kind: 'abs', row: m => (m.l3 * 5 + m.l2) * 5 + m.l1 },
  { id: 'from',      rows: 5,   kind: 'abs', row: m => m.cur },
  { id: 'struck',    rows: 5,   kind: 'abs', row: m => m.struck },
  { id: 'hitAfter',  rows: 10,  kind: 'abs', row: m => m.hit * 5 + m.l1 },
  { id: 'step',      rows: 1,   kind: 'rel', anchor: m => m.cur, row: () => 0 },
  { id: 'stepAfter', rows: 6,   kind: 'rel', anchor: m => m.cur, row: m => m.hit * 3 + sign(m.s1) + 1 },
  { id: 'hop',       rows: 1,   kind: 'rel', anchor: m => m.l1,  row: () => 0 },
  { id: 'hopAfter',  rows: 7,   kind: 'rel', anchor: m => m.l1,  row: m => clampStep(m.l1, m.l2) + 3 },
];
const GOLD_MEMORY = MEMORIES.length;      // how often gold is taken when it is there
const MATCH_MEMORY = MEMORIES.length + 1; // "last time things went like this, you..."
const N_MEM = MEMORIES.length + 2;

const FLAGS = ['isCur', 'isGold', 'isLast1', 'isLast2', 'isStruck', 'dist', 'right', 'edge',
  'hit&cur', 'hit&struck', 'hit&right', 'gold&other', 'keepsDir', 'experience'];
export const INPUTS = N_MEM + FLAGS.length;
export const INPUT_NAMES = [...MEMORIES.map(m => m.id), 'gold', 'match', ...FLAGS];

function sign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
function clampStep(a, b) { return a === NONE || b === NONE ? 0 : a - b; }

export class Brain {
  constructor(prior) {
    this.prior = prior || null;
    this.reset();
  }

  // Forget the player completely.
  reset() {
    this.tables = MEMORIES.map(m => new Float32Array(m.rows * (m.kind === 'abs' ? LANES : 7)));
    this.gold = new Float32Array([0, 0]); // [taken, left]
    this.history = [];   // { lane, cur, gold, struck, hit, p }
    this.replay = [];    // recent training examples
    this.steps = 0;      // gradient steps taken on this player
    const n = INPUTS * HIDDEN + HIDDEN + HIDDEN + INPUTS;
    this.w = new Float32Array(n);
    if (this.prior) this.w.set(this.prior);
    else for (let i = 0; i < n; i++) this.w[i] = (Math.random() - 0.5) * 0.2;
    this.base = this.w.slice();
    this.last = null;
  }

  // Layout of the weight vector.
  static get at() {
    const W1 = 0, B1 = INPUTS * HIDDEN, W2 = B1 + HIDDEN, WS = W2 + HIDDEN;
    return { W1, B1, W2, WS, n: WS + INPUTS };
  }

  // Everything the rival can see before the strike.
  moment(cur, gold) {
    const h = this.history, n = h.length;
    const a = h[n - 1], b = h[n - 2], c = h[n - 3];
    return {
      cur, gold,
      l1: a ? a.lane : NONE, l2: b ? b.lane : NONE, l3: c ? c.lane : NONE,
      struck: a ? a.struck : NONE,
      hit: a && a.hit ? 1 : 0,
      s1: a ? a.lane - a.cur : 0,
      n,
    };
  }

  inputs(m) {
    const X = new Float32Array(LANES * INPUTS);
    const p = new Float32Array(LANES);
    let k = 0;
    const put = () => { // centred log-probabilities
      let mean = 0;
      for (let l = 0; l < LANES; l++) { p[l] = Math.log(p[l]); mean += p[l] / LANES; }
      for (let l = 0; l < LANES; l++) X[l * INPUTS + k] = p[l] - mean;
      k++;
    };
    for (let i = 0; i < MEMORIES.length; i++) {
      const M = MEMORIES[i], T = this.tables[i];
      if (M.kind === 'abs') {
        const r = M.row(m) * LANES;
        for (let l = 0; l < LANES; l++) p[l] = T[r + l] + 0.45;
      } else {
        const r = M.row(m) * 7, anchor = M.anchor(m);
        for (let l = 0; l < LANES; l++) p[l] = anchor === NONE ? 1 : T[r + l - anchor + 3] + 0.45;
      }
      put();
    }
    // gold
    if (m.gold >= 0) {
      const g = (this.gold[0] + 0.8) / (this.gold[0] + this.gold[1] + 2);
      for (let l = 0; l < LANES; l++) p[l] = l === m.gold ? g : (1 - g) / (LANES - 1);
    } else p.fill(1);
    put();
    // longest matching stretch of the past
    this.match(p);
    put();

    for (let l = 0; l < LANES; l++) {
      const o = l * INPUTS + N_MEM;
      const cur = l === m.cur ? 1 : 0, gold = l === m.gold ? 1 : 0;
      const struck = l === m.struck ? 1 : 0, right = (l - 1.5) / 1.5;
      X[o] = cur;
      X[o + 1] = gold;
      X[o + 2] = l === m.l1 ? 1 : 0;
      X[o + 3] = l === m.l2 ? 1 : 0;
      X[o + 4] = struck;
      X[o + 5] = Math.abs(l - m.cur) / 3;
      X[o + 6] = right;
      X[o + 7] = l === 0 || l === 3 ? 1 : 0;
      X[o + 8] = m.hit * cur;
      X[o + 9] = m.hit * struck;
      X[o + 10] = m.hit * right;
      X[o + 11] = m.gold >= 0 && !gold ? 1 : 0;
      X[o + 12] = m.s1 !== 0 && sign(l - m.cur) === sign(m.s1) ? 1 : 0;
      X[o + 13] = Math.min(1, m.n / 40);
    }
    return X;
  }

  match(p) {
    const h = this.history, n = h.length;
    p.fill(1);
    let best = 0, at = -1;
    for (let i = n - 1; i > 0; i--) {
      let k = 0;
      while (k < 8 && i - 1 - k >= 0 && h[i - 1 - k].lane === h[n - 1 - k].lane) k++;
      if (k > best) { best = k; at = i; }
    }
    if (best >= 2) p[h[at].lane] += best * 0.9;
  }

  forward(X) {
    const { W1, B1, W2, WS } = Brain.at, w = this.w;
    const H = new Float32Array(LANES * HIDDEN), y = new Float32Array(LANES);
    let max = -Infinity;
    for (let l = 0; l < LANES; l++) {
      const o = l * INPUTS;
      let out = 0;
      for (let i = 0; i < INPUTS; i++) out += w[WS + i] * X[o + i];
      for (let j = 0; j < HIDDEN; j++) {
        let s = w[B1 + j];
        const r = W1 + j * INPUTS;
        for (let i = 0; i < INPUTS; i++) s += w[r + i] * X[o + i];
        s = Math.tanh(s);
        H[l * HIDDEN + j] = s;
        out += w[W2 + j] * s;
      }
      y[l] = out;
      if (out > max) max = out;
    }
    let sum = 0;
    const P = new Float32Array(LANES);
    for (let l = 0; l < LANES; l++) { P[l] = Math.exp(y[l] - max); sum += P[l]; }
    for (let l = 0; l < LANES; l++) P[l] = P[l] / sum;
    return { H, P };
  }

  // Before the strike: four probabilities that sum to 1.
  predict(cur, gold = -1) {
    const m = this.moment(cur, gold);
    const X = this.inputs(m);
    const { H, P } = this.forward(X);
    // never claim absolute certainty
    for (let l = 0; l < LANES; l++) P[l] = P[l] * 0.98 + 0.005;
    this.last = { m, X, H, P };
    return P;
  }

  // One gradient step on one example. Returns the loss before the step.
  descend(ex, rate, grad) {
    const { W1, B1, W2, WS } = Brain.at, w = this.w, X = ex.X;
    const { H, P } = this.forward(X);
    const g = grad || null;
    const loss = -Math.log(Math.max(1e-6, P[ex.lane]));
    const w2 = grad ? w : w.slice(W2, W2 + HIDDEN); // old values while updating
    for (let l = 0; l < LANES; l++) {
      const d = (P[l] - (l === ex.lane ? 1 : 0)) * (ex.weight || 1);
      const o = l * INPUTS;
      for (let i = 0; i < INPUTS; i++) {
        const v = d * X[o + i];
        if (g) g[WS + i] += v; else w[WS + i] -= rate * v;
      }
      for (let j = 0; j < HIDDEN; j++) {
        const h = H[l * HIDDEN + j];
        const dh = d * (grad ? w2[W2 + j] : w2[j]) * (1 - h * h);
        if (g) { g[W2 + j] += d * h; g[B1 + j] += dh; }
        else { w[W2 + j] -= rate * d * h; w[B1 + j] -= rate * dh; }
        const r = W1 + j * INPUTS;
        for (let i = 0; i < INPUTS; i++) {
          if (g) g[r + i] += dh * X[o + i]; else w[r + i] -= rate * dh * X[o + i];
        }
      }
    }
    return loss;
  }

  // Write down what the player really did.
  remember(lane, struck, hit) {
    const { m, P } = this.last;
    for (let i = 0; i < MEMORIES.length; i++) {
      const M = MEMORIES[i], T = this.tables[i], width = M.kind === 'abs' ? LANES : 7;
      const r = M.row(m) * width;
      let slot = lane;
      if (M.kind === 'rel') {
        const a = M.anchor(m);
        if (a === NONE) continue;
        slot = lane - a + 3;
      }
      const fade = M.rows > 20 ? 0.8 : 0.92;
      for (let k = 0; k < width; k++) T[r + k] *= fade;
      T[r + slot] += 1;
    }
    if (m.gold >= 0) {
      this.gold[0] *= 0.88; this.gold[1] *= 0.88;
      this.gold[lane === m.gold ? 0 : 1] += 1;
    }
    this.history.push({ lane, cur: m.cur, gold: m.gold, struck, hit: !!hit, p: P[lane], conf: Math.max(...P) });
  }

  // After the strike: remember, then train on it (and on a few recent ones).
  learn(lane, struck, hit, { rate = 0.01, rounds = 3 } = {}) {
    const ex = { X: this.last.X, lane };
    this.remember(lane, struck, hit);
    this.replay.push(ex);
    if (this.replay.length > 24) this.replay.shift();
    let loss = 0;
    for (let r = 0; r < rounds; r++) {
      loss = this.descend(ex, rate);
      this.steps++;
      for (let k = 0; k < 3 && this.replay.length > 1; k++) {
        const i = (Math.random() * (this.replay.length - 1)) | 0;
        this.descend(this.replay[i], rate * 0.5);
        this.steps++;
      }
    }
    // a gentle pull back toward what it knew before the game
    for (let i = 0; i < this.w.length; i++) this.w[i] += (this.base[i] - this.w[i]) * 0.01;
    return loss;
  }

  save() {
    return {
      v: 1,
      w: pack(this.w),
      t: this.tables.map(t => Array.from(t, x => +x.toFixed(2))),
      g: Array.from(this.gold, x => +x.toFixed(2)),
      h: this.history.slice(-160).map(e => [e.lane, e.cur, e.gold, e.struck, e.hit ? 1 : 0, +e.p.toFixed(3), +e.conf.toFixed(3)]),
      s: this.steps,
    };
  }

  load(d) {
    if (!d || d.v !== 1) return false;
    const w = unpack(d.w);
    if (w.length !== this.w.length || d.t.length !== this.tables.length) return false;
    this.w.set(w);
    this.tables.forEach((t, i) => t.set(d.t[i]));
    this.gold.set(d.g);
    this.history = d.h.map(e => ({ lane: e[0], cur: e[1], gold: e[2], struck: e[3], hit: !!e[4], p: e[5], conf: e[6] }));
    this.steps = d.s | 0;
    return true;
  }
}

// Weights are stored as 16-bit integers in base64 (range ±8).
export function pack(w) {
  const b = new Uint8Array(w.length * 2), v = new DataView(b.buffer);
  for (let i = 0; i < w.length; i++) v.setInt16(i * 2, Math.round(Math.max(-7.99, Math.min(7.99, w[i])) * 4096), true);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}
export function unpack(str) {
  const s = atob(str), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  const v = new DataView(b.buffer), w = new Float32Array(s.length >> 1);
  for (let i = 0; i < w.length; i++) w[i] = v.getInt16(i * 2, true) / 4096;
  return w;
}
