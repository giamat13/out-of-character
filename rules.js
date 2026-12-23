// The rules of the duel. No drawing and no sound here: everything is measured in
// beats, and whatever happens is announced through emit(name, data).

export const LANES = 4;

// The same rule in three dances: a march in four, a waltz in three, a galop in two.
// Every bar ends with a strike, so the wind-up keeps getting shorter.
export const ACTS = [
  { name: 'march', meter: 4, bpm: 100, strings: 12, bothEvery: 0, gold: 0.5 },
  { name: 'waltz', meter: 3, bpm: 118, strings: 18, bothEvery: 6, gold: 0.55 },
  { name: 'galop', meter: 2, bpm: 112, strings: 24, bothEvery: 5, gold: 0.5 },
];
export const MAX_HEARTS = 6;
export const PEEK_COST = 6;   // buttons for one peek
export const MAX_PEEKS = 2;
export const STREAK_HEAL = 3; // surprises in a row that mend one heart
const LOCK = 0.15;            // seconds before the strike when the strings pull tight
const GRACE = 0.12;           // seconds around a beat in which a button can be caught

// How many strings snap, by the chance the rival gave to the lane you chose.
export function snapped(p) { return p < 0.05 ? 3 : p < 0.14 ? 2 : p < 0.36 ? 1 : 0; }

// The tune, as lanes: low notes on the left, high notes on the right. Eight bars.
const TUNE = [[1, 2, 3], [2, 1, 0], [1, 3, 2], [3, 2, 1], [1, 2, 3], [3, 2, 1], [0, 1, 3], [3, 2, 0]];

export class Duel {
  constructor(brain, emit) {
    this.brain = brain;
    this.emit = emit;
    this.log = [];       // every strike of this game
    this.hearts = MAX_HEARTS;
    this.buttons = 0;
    this.peeks = 0;
    this.lane = 1;
    this.streak = 0;
    this.bestStreak = 0;
    this.caught = 0;
    this.act = -1;
    this.live = false;
    this.items = [];
    this.random = Math.random;
  }

  // practice: bars with buttons only, until the player has caught two of them
  startAct(index, { practice = false, mercy = 0 } = {}) {
    const A = ACTS[index];
    this.act = index;
    this.A = A;
    this.need = Math.max(6, Math.round(A.strings * (1 - 0.18 * mercy)));
    this.strings = this.need;
    this.items = [];
    this.bar = 0;
    this.strikes = 0;
    this.practice = practice;
    this.practiceCaught = 0;
    this.locked = false;
    this.streak = 0;
    this.plan = null;       // what the rival decided for the coming strike
    this.peeking = false;
    this.mirror = false;
    this.now = -A.meter;
    this.live = true;
    this.cleared = false;
    this.fill(0);
  }

  get secPerBeat() { return 60 / this.A.bpm; }

  // Keep a few bars written ahead.
  fill(now) {
    const A = this.A, ahead = now + A.meter * 2 + 6;
    while (this.bar * A.meter < ahead) {
      const b = this.bar, at = b * A.meter, tune = TUNE[b % 8];
      if (b % 8 === 0) this.mirror = this.random() < 0.5;
      for (let i = 0; i < A.meter - 1; i++) {
        let lane = tune[A.meter === 2 ? b % 3 : i];
        if (this.mirror) lane = 3 - lane;
        this.items.push({ beat: at + i, type: 'note', lane, step: i, bar: b, state: 0 });
      }
      const s = { beat: at + A.meter - 1, type: 'strike', bar: b, gold: -1, state: 0 };
      if (b > 1 && this.random() < A.gold) s.gold = (this.random() * LANES) | 0;
      this.items.push(s);
      this.bar++;
    }
  }

  // The player moves. Returns false when the strings are holding him.
  go(lane) {
    lane = Math.max(0, Math.min(LANES - 1, lane));
    if (this.locked) { this.emit('held', { lane }); return false; }
    if (lane === this.lane) return true;
    const from = this.lane;
    this.lane = lane;
    this.emit('hop', { from, lane });
    return true;
  }

  peek() {
    if (!this.live || this.peeking || this.peeks < 1) return false;
    if (this.locked) return false;
    this.peeks--;
    this.peeking = true;
    this.emit('peek', { peeks: this.peeks });
    if (this.plan) this.emit('reveal', this.plan);
    return true;
  }

  update(beat) {
    if (!this.live) return;
    this.now = beat;
    const spb = this.secPerBeat;
    this.fill(beat);
    for (const it of this.items) {
      if (!this.live) return;
      if (it.beat - 1.2 > beat) break;
      if (it.type === 'note') this.note(it, beat, spb);
      else this.strike(it, beat, spb);
    }
    while (this.items.length && this.items[0].beat < beat - 3) this.items.shift();
  }

  note(it, beat, spb) {
    if (it.state === 0 && beat >= it.beat - GRACE / spb) it.state = 1;
    if (it.state === 1) {
      if (this.lane === it.lane) {
        it.state = 2;
        this.caught++;
        this.buttons++;
        if (this.practice) this.practiceCaught++;
        let ready = false;
        if (this.buttons >= PEEK_COST) {
          if (this.peeks < MAX_PEEKS) { this.buttons -= PEEK_COST; this.peeks++; ready = true; }
          else this.buttons = PEEK_COST;
        }
        this.emit('catch', { lane: it.lane, item: it, buttons: this.buttons, peeks: this.peeks, ready });
      } else if (beat > it.beat + GRACE / spb) {
        it.state = 3;
        this.emit('drop', { lane: it.lane, item: it });
      }
    }
  }

  strike(it, beat, spb) {
    if (this.practice) { // no strikes yet: the red thread is not even drawn
      it.hidden = true;
      if (it.state === 0 && beat >= it.beat) {
        it.state = 9;
        if (this.practiceCaught >= 2) { this.practice = false; this.buttons = this.peeks = 0; this.emit('practiceDone'); }
        else this.emit('practiceAgain', { caught: this.practiceCaught });
      }
      return;
    }
    if (it.hidden) return;
    if (it.state === 0 && beat >= it.beat - 1) { it.state = 1; this.decide(it); }
    if (it.state === 1 && beat >= it.beat - LOCK / spb) { it.state = 2; this.locked = true; this.emit('lock', this.plan); }
    if (it.state === 2 && beat >= it.beat) { it.state = 3; this.land(it); }
    if (it.state === 3 && beat >= it.beat + 0.12 / spb) { it.state = 4; this.locked = false; this.emit('unlock', {}); }
  }

  // One beat before the strike the rival makes up his mind. He sees where the
  // player stands now and where the gold is, never where the player is about to go.
  decide(it) {
    this.strikes++;
    const p = Array.from(this.brain.predict(this.lane, it.gold));
    const order = [0, 1, 2, 3].sort((a, b) => p[b] - p[a]);
    const both = !!this.A.bothEvery && this.strikes % this.A.bothEvery === 0;
    this.plan = { p, aims: both ? order.slice(0, 2) : order.slice(0, 1), order, both, sure: p[order[0]], gold: it.gold, cur: this.lane, beat: it.beat };
    this.emit('aim', this.plan);
    if (this.peeking) this.emit('reveal', this.plan);
  }

  land(it) {
    const plan = this.plan, lane = this.lane, p = plan.p[lane];
    const hit = plan.aims.includes(lane);
    const gold = plan.gold === lane;
    let cut = 0, healed = false;
    if (hit) { this.hearts--; this.streak = 0; }
    else {
      cut = snapped(p);
      if (gold) cut = Math.max(1, cut) * 2;
      cut = Math.min(cut, this.strings);
      this.strings -= cut;
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      if (this.streak % STREAK_HEAL === 0 && this.hearts < MAX_HEARTS) { this.hearts++; healed = true; }
    }
    // He does not know when you have peeked, so he cannot learn from it.
    if (!this.peeking) this.brain.learn(lane, plan.aims[0], hit);
    const rec = { act: this.act, lane, cur: plan.cur, gold: plan.gold, aims: plan.aims, p, all: plan.p, sure: plan.sure, hit, peek: this.peeking, cut };
    this.log.push(rec);
    this.peeking = false;
    this.plan = null;
    const over = this.hearts <= 0, clear = this.strings <= 0;
    this.emit('strike', { ...rec, gotGold: gold && !hit, healed, streak: this.streak, hearts: this.hearts, strings: this.strings, need: this.need, over, clear });
    if (over || clear) { this.live = false; this.cleared = clear; this.locked = false; this.emit(over ? 'over' : 'clear', { act: this.act }); }
  }
}
