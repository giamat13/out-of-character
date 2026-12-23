// Runs the show: listens to the rules, moves the stage, plays the band, talks to the page.
import { Stage } from './stage.js';
import { Sound } from './sound.js';
import { Brain, unpack } from './brain.js';
import { PRIOR } from './prior.js';
import { Duel, ACTS, MAX_HEARTS, PEEK_COST } from './rules.js';
import { insights, accuracy } from './insights.js';
import { laneX } from './theatre.js';
import * as say_ from './lines.js';
import { Players } from './players.js';
import * as account from './account.js';
import { log, flush } from './log.js';

const $ = id => document.getElementById(id);
const el = { game: $('game'), title: $('title'), go: $('go'), voice: $('voice'), slip: $('slip'), card: $('card'), hud: $('hud'), hearts: $('hearts'), peek: $('peek'), strings: $('strings'), odds: $('odds'), pops: $('pops'), flash: $('flash'), report: $('report'), pause: $('pause'), mute: $('mute') };
const { HINTS, pct } = say_;

// ---- what is remembered between visits, for each player ---------------------------
let box = null; try { box = localStorage; } catch (e) { /* storage is off: play on without memory */ }
const players = new Players(box), prior = unpack(PRIOR), brain = new Brain(prior);
let store, kept = '', user = null;
const pack_ = () => { store.brain = store.moves ? brain.save() : null; return JSON.stringify(store); };
const keep = () => { const s = pack_(); if (s === kept) return; kept = s; players.put(s); upload(players.now); };
function recall() {
  const s = players.data(); store = { games: 0, wins: 0, moves: 0, hits: 0, seen: {}, brain: null, quiet: false, ...s, seen: { ...s?.seen } };
  brain.reset(); let ok = false; try { ok = !!store.brain && brain.load(store.brain); } catch (e) { brain.reset(); /* damaged save */ }
  if (!ok) { store.moves = 0; store.brain = null; }
  kept = pack_();
}
recall();

const sound = new Sound(); if (store.quiet) sound.on = false;
let stage, duel;
const G = { mode: 'boot', run: 0, act: 0, mercy: 0, timers: [], tweens: [], tap: null, held: 0, beat: 0, talkUntil: 0, lastTalk: -9, time: 0, sure: 0, first: !store.seen.done };
const view = { beat: 0, spb: 0.6, items: null, pulse: 0, held: 0, lamp: [0.35, 0.35, 0.35, 0.35], red: 0 };

// ---- time ------------------------------------------------------------------------
const after = (sec, fn) => { const o = { t: sec, fn, run: G.run }; G.timers.push(o); return o; };
const wait = sec => new Promise(r => after(sec, r));
const tap = sec => new Promise(r => { const o = after(sec, () => { if (G.tap === hit) G.tap = null; r(false); }); const hit = () => { o.t = 1e9; o.dead = true; G.tap = null; r(true); }; G.tap = hit; });
const tween = (dur, fn) => new Promise(r => G.tweens.push({ t: 0, dur, fn, r }));

function tick(dt) {
  G.time += dt;
  for (const o of G.timers.slice()) { o.t -= dt; if (o.t <= 0 || o.dead) { G.timers.splice(G.timers.indexOf(o), 1); if (!o.dead && o.run === G.run) o.fn(); } }
  for (const o of G.tweens.slice()) { o.t = Math.min(1, o.t + dt / o.dur); o.fn(o.t); if (o.t >= 1) { G.tweens.splice(G.tweens.indexOf(o), 1); o.r(); } }
}

let prev = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const ms = now - prev; prev = now; if (G.mode === 'paused' || G.mode === 'boot') return;
  const dt = Math.min(0.05, Math.max(0.001, ms / 1000)); tick(dt);
  if (!sound.ready) sound.prepare(5);
  const s = sound.song;
  if (s) {
    sound.pump(); const b = sound.beat(); view.beat = b; view.spb = s.spb; duel.update(b); view.items = duel.items;
    const k = b - Math.floor(b), i = ((Math.floor(b) % s.meter) + s.meter) % s.meter, live = b >= 0 && !s.held;
    view.pulse = s.held ? 0.25 : Math.exp(-k * 5.5); view.red = live && i === s.meter - 1 && !duel.practice ? 1 - k * 0.5 : 0; view.lamp.fill(0.2 + 0.8 * view.pulse);
  } else { view.items = null; view.pulse *= 0.9; view.red = 0; view.lamp.fill(0.32); }
  view.held += (G.held - view.held) * Math.min(1, dt * 40);
  view.sure = s && duel.live && !duel.practice ? Math.max(0, (G.sure - 0.27) / 0.63) : 0; stage.frame(dt, view); if (ms < 400 && G.mode === 'show' && sound.ready) stage.adapt(ms);
  if (G.oddsOn) placeOdds();
}

// ---- words -----------------------------------------------------------------------
function speak(text, extra = 0.55) {
  el.voice.textContent = text; el.voice.classList.add('on'); stage.say(true);
  const d = sound.speak(text); G.lastTalk = G.time; const id = G.voiceId = (G.voiceId || 0) + 1;
  after(d, () => { if (G.voiceId === id) stage.say(false); }); const up = Math.max(1.25, d + extra, text.length * 0.055); after(up, () => { if (G.voiceId === id) el.voice.classList.remove('on'); });
  return up + 0.1;
}
function hush() { G.voiceId = (G.voiceId || 0) + 1; el.voice.classList.remove('on'); stage.say(false); }
// Each hint is given once. One that was cut short before it could be read will come back later.
function whisper(key, sec) { if (store.seen[key]) return false; store.seen[key] = 1; slip(HINTS[key], sec); G.slipKey = key; return true; }
function slip(text, sec) { dropped(); el.slip.textContent = text; el.slip.classList.add('on'); G.slipAt = G.time; G.slipFor = sec || 0; const id = G.slipId = (G.slipId || 0) + 1; if (sec) after(sec, () => { if (G.slipId === id) { G.slipKey = ''; unslip(); } }); }
function dropped() { if (G.slipKey && G.slipFor && G.time - G.slipAt < 2.4) store.seen[G.slipKey] = 0; G.slipKey = ''; }
function unslip() { dropped(); G.slipId = (G.slipId || 0) + 1; el.slip.classList.remove('on'); }
const slipping = () => el.slip.classList.contains('on');
function card(h, p, q) { const [a, b, c] = el.card.children; a.textContent = h; b.textContent = p || ''; c.textContent = q || ''; el.card.classList.add('on'); }

// ---- the bottom of the stage -------------------------------------------------------
const HEART = '<svg viewBox="0 0 30 28" aria-hidden="true"><path d="M15 26C4 18 1 13 1 8.200 1 4 4.200 1.200 8 1.200c3 0 5.500 1.700 7 4.300 1.500-2.600 4-4.300 7-4.300 3.800 0 7 2.800 7 7C29 13 26 18 15 26Z" fill="#ff4a2b"/><path d="M6 8c.3-1.800 1.500-2.800 3.200-3" stroke="#ffc9b6" stroke-width="2.200" fill="none" stroke-linecap="round"/></svg>';
el.hearts.innerHTML = HEART.repeat(MAX_HEARTS);
el.odds.innerHTML = '<div class="odd"></div>'.repeat(4);
function hud(change) {
  [...el.hearts.children].forEach((h, i) => { h.classList.toggle('off', i >= duel.hearts); if ((change === 'hurt' && i === duel.hearts) || (change === 'heal' && i === duel.hearts - 1)) { h.classList.remove('beat'); void h.getBoundingClientRect(); h.classList.add('beat'); } });
  el.hearts.setAttribute('aria-label', `Hearts: ${duel.hearts} of ${MAX_HEARTS}`);
  el.strings.querySelector('b').textContent = duel.strings;
  const n = duel.peeks; el.peek.style.setProperty('--f', n ? 1 : duel.buttons / PEEK_COST); el.peek.classList.toggle('ready', n > 0 && !duel.peeking); el.peek.classList.toggle('two', n > 1); el.peek.querySelector('b').textContent = n; el.peek.classList.toggle('using', duel.peeking);
}
function pop(lane, r) {
  const o = document.createElement('div'), at = stage.project(laneX(lane), 3.25, 0); o.className = 'pop' + (r.hit ? ' hit' : r.p < 0.05 ? ' big' : r.p < 0.14 ? ' mid' : '');
  const b = document.createElement('b'), i = document.createElement('i'); b.textContent = pct(r.p); i.textContent = say_.verdict(r); const w = document.createElement('div'); w.append(b, i); o.append(w);
  el.pops.textContent = ''; o.style.transform = `translate(${Math.max(84, Math.min(stage.w - 84, at.x))}px,${at.y}px)`; el.pops.append(o); setTimeout(() => o.remove(), 1300);
}
function showOdds(plan) {
  G.oddsOn = true; const lo = Math.min(...plan.p), hi = Math.max(...plan.p);
  [...el.odds.children].forEach((o, l) => { o.textContent = pct(plan.p[l]); o.className = 'odd on' + (plan.p[l] === lo ? ' low' : plan.p[l] === hi ? ' high' : ''); }); placeOdds();
}
function placeOdds() { el.odds.style.setProperty('--odd', Math.max(22, Math.min(64, (stage.project(laneX(1), 3, -1.2).x - stage.project(laneX(0), 3, -1.2).x) * 0.66)) + 'px'); [...el.odds.children].forEach((o, l) => { const a = stage.project(laneX(l), 3.05, -1.2); o.style.transform = `translate(${a.x}px,${a.y}px)`; }); }
function hideOdds() { G.oddsOn = false; [...el.odds.children].forEach(o => { o.className = 'odd'; }); stage.forget(); }

// ---- the duel speaks, the stage answers ----------------------------------------------
const MOODS = { catch(e) {
    stage.caught(e.lane); sound.melody(e.item, ACTS[duel.act].meter);
    if (e.ready) sound.play('fan', { gain: 0.5, hall: 0.5 }); if (duel.peeks && !slipping()) whisper('peek', 7); hud();
  },
  hop(e) { stage.hop(e.from, e.lane); sound.play('hop', { gain: 0.42, rate: 0.95 + e.lane * 0.07, pan: (e.lane - 1.5) * 0.4, hall: 0.12 }); },
  held() { sound.play('tick', { gain: 0.25 }); },
  practiceAgain(e) { if (e.caught < 2) slip(HINTS.moveAgain); },
  practiceDone() { unslip(); hud(); },
  aim(plan) {
    stage.ready(); stage.sure = plan.sure; G.sure = plan.sure; sound.play('swish', { gain: 0.4, hall: 0.3 });
    const n = duel.strikes, act = duel.act, slow = G.first && act === 0 ? 0.42 : [0.3, 0.2, 0.15][act];
    const look = () => { const shut = act > 0 && Math.random() < [0, 0.42, 0.34][act]; if (!duel.peeking) stage.glance(plan.aims[0], slow, shut); };
    if (!store.seen.strike) { whisper('strike'); look(); freeze('lane'); return; }
    if (act === 0 && !store.seen.eyes && n >= 4 && !duel.peeking) { whisper('eyes'); freeze('any', look); return; }
    look();
    if (slipping()) return; if (plan.both) whisper('both', 3.5); else if (plan.gold >= 0 && n > 5) whisper('gold', 4.5); else if (n > 7 && plan.sure > 0.42) whisper('halo', 5.5);
  },
  peek() { hud(); sound.play('fan', { gain: 0.45, rate: 1.12, hall: 0.6 }); store.seen.peek = 1; G.slipKey = ''; unslip(); },
  reveal(plan) { stage.think(brain, plan.order[0]); showOdds(plan); if (!store.seen.peeking) whisper('peeking'); freeze('peek'); },
  lock(plan) { G.held = 1; const left = (plan.beat - duel.now) * duel.secPerBeat; stage.strikeAt(plan.aims, Math.max(0.06, left)); sound.play('slam', { at: sound.timeOf(plan.beat), gain: 0.82, hall: 0.4, pan: (plan.aims[0] - 1.5) * 0.3 }); },
  strike(r) {
    const share = r.strings / r.need; hideOdds(); G.held = 0; stage.sure *= 0.3; stage.landed(r.aims, r.hit); pop(r.lane, r); if (r.hit) stage.stop(0.07); else if (r.p < 0.14) stage.stop(0.06, r.p < 0.05 ? 0.42 : 0.2);
    store.moves++; if (!r.peek && r.all.indexOf(Math.max(...r.all)) === r.lane) store.hits++;
    if (r.hit) {
      stage.gloat(); stage.puppet.mood = 'oh'; after(0.9, () => { stage.puppet.mood = 'flat'; }); el.flash.classList.remove('hit'); void el.flash.offsetWidth; el.flash.classList.add('hit');
      sound.play('aww', { gain: 0.34, hall: 0.5 }); after(0.12, () => sound.play('laugh', { gain: 0.5, hall: 0.5 })); buzz([60, 40, 90]);
    } else {
      const k = r.p < 0.05 ? 1 : r.p < 0.14 ? 0.65 : r.p < 0.36 ? 0.3 : 0; if (r.cut) { stage.shock(k); stage.puppet.mood = 'smile'; }
      stage.hold(share); for (let i = 0; i < Math.min(5, r.cut); i++) after(0.03 + i * 0.07, () => sound.play('snap', { gain: 0.6, rate: 0.9 + i * 0.12, hall: 0.35 }));
      if (r.gotGold) { stage.caught(r.lane, true); sound.play('bell93', { gain: 0.3, hall: 0.5 }); sound.play('bell98', { at: sound.now() + 0.08, gain: 0.3, hall: 0.5 }); }
      if (k > 0.6) { sound.play(k > 0.9 ? 'cheer' : 'gasp', { gain: 0.5, hall: 0.6 }); sound.play('claps', { gain: k > 0.9 ? 0.5 : 0.3, hall: 0.4 }); } if (r.healed) sound.play('fan', { gain: 0.3, rate: 1.25, hall: 0.5 });
      buzz(12 + r.cut * 14);
    }
    if (duel.act < 2) { stage.look.loose = Math.max(stage.look.loose, duel.act * 0.4 + (1 - share) * (duel.act ? 0.6 : 0.4)); if (r.cut > 1) sound.play('crack', { gain: 0.4, hall: 0.4 }); }
    sound.level = 1 - share; hud(r.hit ? 'hurt' : r.healed ? 'heal' : ''); if (r.cut) { el.strings.classList.remove('cut'); void el.strings.offsetWidth; el.strings.classList.add('cut'); }
    if (slipping() && !G.slipFor) unslip();
    if (r.over || r.clear) return;
    if (!store.seen.number && !r.hit) after(0.62, () => { whisper('number'); freeze('any'); });
    else if (!store.seen.hit && r.hit) after(0.62, () => { whisper('hit'); freeze('any'); });
    else if (G.time - G.lastTalk > (r.p < 0.05 ? 1 : 3.4) && (r.p < 0.14 || Math.random() < 0.62)) after(0.16, () => speak(say_.retort(r, duel.log, duel.streak), 0.35));
  },
  unlock() { after(0.2, () => stage.rest()); },
  clear() { sound.end(); scene(cleared); },
  over() { sound.end(); scene(lost); },
};
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* not allowed here */ } };

// The orchestra holds its breath until the player answers.
function freeze(kind, then) {
  if (!sound.song || sound.song.held) return; sound.hold(); const t0 = G.time;
  const go = () => { G.answer = null; if (kind !== 'peek') unslip(); else if (slipping()) unslip(); sound.release(); then && then(); };
  G.answer = { kind, t0, go }; const limit = kind === 'peek' ? 5 : 40; after(limit, () => { if (G.answer && G.answer.go === go) go(); });
}

// ---- scenes ----------------------------------------------------------------------
async function scene(fn, ...a) { G.run++; G.timers = []; G.tap = null; G.answer = null; const id = G.run; try { await fn(id, ...a); } catch (e) { if (e !== 'cut') throw e; } }
const alive = id => { if (id !== G.run) throw 'cut'; };

async function opening(id) {
  G.mode = 'show'; store.games++; const back = store.moves > 12; log('game', { games: store.games, wins: store.wins, moves: store.moves });
  el.title.classList.add('gone'); $('mute').hidden = false; duel = window.game.duel = new Duel(brain, (n, x) => { log(n, x); MOODS[n] && MOODS[n](x); }); G.act = 0; G.mercy = 0;
  stage.mend(); stage.free = 0; stage.look.openTo = 0; stage.look.open = 0; stage.rise = 0; stage.setAct(0); stage.puppet.mood = 'oh'; stage.sure = 0;
  sound.play('claps', { gain: 0.4, hall: 0.5 }); await tween(0.55, k => { stage.puppet.sit = 1 - k; stage.puppet.x = stage.puppet.from = stage.puppet.to = (laneX(1.5 - 0.5 * k)) / 1.22; }); alive(id);
  stage.goto('play', 1.8); stage.curtains(1, 0.75); await wait(1.1); alive(id);
  sound.play('timp', { gain: 0.8, hall: 0.7 }); sound.play('tremolo', { gain: 0.34, hall: 0.6 }); stage.goto('face', 2.4); await tween(2.0, k => { stage.rise = k; }); alive(id);
  sound.play('stab', { gain: 0.6, hall: 0.8 }); stage.look.openTo = 1; stage.jolt(0.4); await wait(0.45); alive(id);
  const talk = back ? say_.comeback(store.moves, store.wins) : say_.INTRO;
  for (const [i, line] of talk.entries()) { if (i === talk.length - 1) stage.point(true); await tap(speak(line)); alive(id); }
  stage.point(false); hush(); await begin(id, 0);
}

async function begin(id, act) {
  log('act', { act, mercy: G.mercy }); G.act = act; stage.goto('play', 1.1); stage.look.openTo = 1; stage.puppet.mood = 'flat'; stage.look.moodTo = 0.2; duel.lane = 1; stage.put(1);
  await wait(0.35); alive(id); stage.hold(1); for (let i = 0; i < 4; i++) after(i * 0.07, () => sound.play('snap', { gain: 0.35, rate: 0.6 + i * 0.05, hall: 0.4 })); await wait(0.75); alive(id);
  duel.startAct(act, { practice: act === 0 && !store.seen.move, mercy: G.mercy }); hud(); el.hud.classList.add('on'); sound.level = 0;
  if (act === 0) whisper('move'); if (act === 1) whisper('shut', 5); if (act === 2) whisper('bare', 5);
  const A = ACTS[act]; sound.begin(act, A.bpm, A.meter, A.meter);
}

async function cleared(id) {
  hideOdds(); G.held = 0; stage.rest(); hush(); unslip(); stage.hold(0); stage.shock(1); stage.puppet.mood = 'smile'; sound.play('fan', { gain: 0.6, hall: 0.7 }); sound.play('cheer', { gain: 0.55, hall: 0.6 }); sound.play('claps', { gain: 0.6, hall: 0.5 }); keep();
  if (G.act === 2) return finale(id);
  tween(1.9, k => { stage.free = Math.sin(Math.PI * Math.min(1, k * 1.15)); }); await wait(1.7); alive(id); stage.free = 0;
  el.hud.classList.remove('on'); stage.curtains(0, 1.9); await wait(0.75); alive(id);
  const n = G.act + 1, know = insights(brain.history, 1.2)[0]; G.mercy = 0; duel.hearts = Math.min(MAX_HEARTS, duel.hearts + 2); stage.setAct(n); stage.rest();
  card(say_.ACT_NAMES[n], say_.ACT_NOTES[n], `“${know ? know.text : say_.NOTHING}”`); sound.speak((know ? know.text : say_.NOTHING).slice(0, 36)); await tap(7); alive(id);
  el.card.classList.remove('on'); stage.look.shock = 0; stage.curtains(1, 1.2); sound.play('claps', { gain: 0.3, hall: 0.5 }); await wait(0.9); alive(id);
  if (n === 2) { // the porcelain gives way
    stage.goto('face', 1.2); await wait(1.0); alive(id); await tap(speak(say_.MASK[0])); alive(id);
    sound.play('shatter', { gain: 0.62, hall: 0.7 }); sound.play('gasp', { gain: 0.5, hall: 0.6 }); stage.breakMask(); stage.look.shock = 0.7; buzz(120); await wait(1.5); alive(id);
    await tap(speak(say_.MASK[1])); alive(id); await tap(speak(say_.MASK[2])); alive(id); hush();
  }
  await begin(id, n);
}

async function lost(id) {
  hideOdds(); G.held = 0; stage.rest(); unslip(); stage.gloat(); stage.puppet.mood = 'oh'; sound.play('stab', { gain: 0.7, rate: 0.75, hall: 0.8 }); keep();
  await wait(0.7); alive(id); stage.goto('face', 1.3); stage.look.gloat = 2; await wait(speak(say_.LOST, 1)); alive(id);
  el.hud.classList.remove('on'); stage.curtains(0, 1.4); await wait(0.85); alive(id); stage.goto('title', 1); report(false);
}

async function finale(id) {
  el.hud.classList.remove('on'); G.mode = 'show'; store.wins++; keep(); stage.look.moodTo = -1; await wait(0.9); alive(id); stage.goto('face', 1.8); await wait(1.5); alive(id);
  for (const [i, line] of say_.LAST.entries()) { stage.look.shock = i < 2 ? 0.25 : 0; const d = speak(line, 0.9); if (i === 2) stage.look.moodTo = 0; await wait(d + 0.15); alive(id); }
  stage.goto('play', 2.6); stage.collapse(); sound.play('shatter', { gain: 0.42, rate: 0.7, hall: 0.8 }); sound.play('tremolo', { gain: 0.3, rate: 0.75, hall: 0.7 }); await wait(2.4); alive(id); sound.play('slam', { gain: 0.6, rate: 0.7, hall: 0.8 }); await wait(2.4); alive(id);
  stage.goto('bow', 1.8); stage.hop(duel.lane, 1.5); stage.puppet.mood = 'smile'; stage.scraps.confetti(120); stage.theatre.cheer = 3; sound.play('fan', { gain: 0.7, hall: 0.7 }); sound.play('claps', { gain: 0.8, hall: 0.6 }); sound.play('cheer', { gain: 0.6, hall: 0.6 });
  await tween(0.6, k => { stage.free = k; }); await wait(1.5); alive(id); stage.scraps.confetti(90); sound.play('claps', { gain: 0.6, hall: 0.6 }); await tap(3.2); alive(id); report(true);
}

// ---- the report ---------------------------------------------------------------------
function report(won) {
  G.mode = 'report'; store.seen.done = 1; keep();
  const L = duel.log, s = L.filter(e => !e.peek), right = s.filter(e => e.all.indexOf(Math.max(...e.all)) === e.lane).length, share = s.length ? right / s.length : 0;
  const q = accuracy(L).map(x => x * 100), top = Math.max(50, ...q) * 1.12, best = L.filter(e => !e.hit).sort((a, b) => a.p - b.p)[0], know = insights(brain.history).slice(0, 3);
  log('report', { won, act: G.act, strikes: s.length, share, steps: brain.steps }); flush();
  const R = el.report; R.hidden = false; R.scrollTop = 0; R.textContent = '';
  const add = (tag, text, parent = R, cls) => { const o = document.createElement(tag); if (text) o.textContent = text; if (cls) o.className = cls; parent.append(o); return o; };
  const top_ = add('h2', won ? '' : 'Predictable'); if (won) { top_.className = 'marquee'; top_.setAttribute('aria-label', say_.NAME); top_.innerHTML = say_.MARQUEE; }
  add('p', `In ${s.length} strikes without a peek, I was right ${Math.round(share * 100)}% of the time. Blind guessing would get 25%.`);
  add('p', `Your rank: ${say_.rank(share)}.`);
  const acts = add('div', '', R, 'acts');
  if (!won) { const b = add('button', 'Try this act again', acts, 'go'); b.onclick = () => { R.hidden = true; scene(retry); }; }
  const again = add('button', won ? 'Play again' : 'Start over', acts, won ? 'go' : 'link'); again.onclick = () => { R.hidden = true; reset(); scene(opening); };
  if (s.length >= 8) {
    add('h3', 'How often I was right, quarter by quarter'); const bars = add('div', '', R); bars.id = 'bars'; bars.style.setProperty('--base', 25 / top * 100 + '%');
    q.forEach(v => { const d = add('div', '', bars); d.style.setProperty('--v', v / top * 100); add('b', Math.round(v) + '%', d); }); const ax = add('div', '', R); ax.id = 'axis'; ['Start', '', '', 'End'].forEach(t => add('span', t, ax)); add('p', 'The dashed line is blind guessing.');
  }
  add('h3', 'What I learned about you'); const ol = add('ol', '', R); if (know.length) know.forEach(k => add('li', k.text, ol)); else add('li', 'I haven’t found a single habit I can count on. That doesn’t happen often.', ol);
  if (best) add('li', `My biggest surprise: I gave the lane you picked ${pct(best.p)}.`, ol);
  const more = add('div', '', R, 'acts'), cp = add('button', 'Copy result for a friend', more, 'link'); cp.onclick = async () => { const t = `I played “${say_.NAME}” against a neural network that learned my habits as I played. It guessed ${Math.round(share * 100)}% of my moves (blind guessing: 25%). My rank: ${say_.rank(share)}. How many of yours would it guess? ${location.origin + location.pathname}`; try { await navigator.clipboard.writeText(t); cp.textContent = 'Copied'; } catch (e) { cp.textContent = t; cp.style.userSelect = 'text'; } };
  const w = add('button', 'Wipe his memory', more, 'link'); w.onclick = () => { wipe(); w.textContent = 'Wiped. Next game, he won’t know you.'; w.disabled = true; };
  const c = add('button', 'Change player', more, 'link'); c.id = 'change'; c.onclick = showPanel;
  const d = add('details', '', R); add('summary', 'How does he do it?', d);
  add('p', `The puppeteer is a small neural network, ${brain.w.length} weights, running inside your browser. Before the game it trained on thousands of simulated players. During the game it trains on you: after every strike it corrects its weights to match what you actually did. So far it has taken ${brain.steps} training steps on you.`, d);
  add('p', 'He locks his guess one beat before the strike. He can see where you’re standing and where the gold is, but not the lane you pick after that. When you peek, he doesn’t know it, and he learns nothing from that move.', d);
  add('p', 'The idea is old. In 1953 Claude Shannon, the father of information theory, described a “mind-reading machine” that looked for patterns in the moves of its human opponent.', d);
}
async function retry(id) { G.mode = 'show'; G.mercy++; duel.hearts = MAX_HEARTS; duel.buttons = 0; if (G.act < 2) stage.look.loose = G.act * 0.4; stage.look.gloat = 0; stage.goto('face', 0.9); stage.curtains(1, 1.3); await wait(1); alive(id); await tap(speak(say_.AGAIN[(G.mercy - 1) % 3])); alive(id); hush(); await begin(id, G.act); }
function reset() { stage.curtains(0, 9); stage.curtain = 0; stage.hold(0); stage.mend(); stage.rise = 0; stage.goto('title', 0.01); stage.puppet.sit = 1; stage.free = 0; stage.put(1.5); G.first = false; }
function wipe() { brain.reset(); store.moves = 0; store.hits = 0; store.wins = 0; store.brain = null; keep(); memory(); }
function memory() { $('who').textContent = `Player: ${players.now.name}`; const m = $('memory'); m.hidden = !store.moves; if (store.moves) $('remembers').textContent = `He remembers ${store.moves} move${store.moves === 1 ? '' : 's'}.`; }

// ---- players and accounts -----------------------------------------------------------
const panel = $('panel'), status = text => { $('status').textContent = text; };
// Uploads run one at a time, in order. One that fails is retried at the next sync, because the local copy is newer.
let line = Promise.resolve();
function upload(p) { const u = user; if (!u || (p.uid && p.uid !== u.uid)) return line; const go = line.then(async () => { if (user !== u || !players.list.includes(p)) return; await account.push(u.uid, p, players.read(p.k) || '{}'); p.uid = u.uid; players.save(); }); line = go.catch(() => {}); return go.catch(e => { status(account.explain(e)); return 'failed'; }); }
function change(p) { keep(); players.now = p; players.save(); refresh(); }
function refresh() { const quiet = store.quiet; recall(); store.quiet = quiet; kept = pack_(); G.first = !store.seen.done; memory(); drawPanel(); }
async function onUser(u) {
  if (!!u !== !!user) log(u ? 'signed_in' : 'signed_out'); user = u; players.signedIn = !!u; players.save(); drawPanel(); if (!u) return;
  try {
    const cloud = await account.pull(u.uid); if (user !== u) return;
    keep(); const p = players.now, at = p.at, todo = players.merge(cloud, u.uid, G.mode === 'show' || G.mode === 'paused');
    if (players.now !== p || p.at !== at) refresh(); else { memory(); drawPanel(); }
    todo.forEach(upload);
  } catch (e) { status(account.explain(e)); }
}
function drawPanel() {
  const L = $('list'); L.textContent = '';
  for (const p of players.list) {
    const b = document.createElement('button'), n = document.createElement('b'), m = document.createElement('span'), k = p === players.now ? store.moves : players.moves(p);
    n.textContent = p.name; n.dir = 'auto'; m.textContent = `${k} move${k === 1 ? '' : 's'}`; b.dataset.ga = 'choose_player'; b.setAttribute('aria-pressed', p === players.now); b.append(n, m); b.onclick = () => change(p); L.append(b);
  }
  $('drop').textContent = 'Delete player'; $('out').hidden = !user; $('in').hidden = !!user; $('mail').textContent = user ? `Signed in as ${user.email}` : '';
}
function showPanel() { status(''); $('name').value = ''; drawPanel(); panel.showModal(); account.load(onUser).catch(() => status('Accounts can’t be reached right now. Players on this device still work.')); }
const attempt = fn => async () => { status(''); try { await account.load(onUser); await fn(); } catch (e) { status(account.explain(e)); } };
const mail = () => $('email').value.trim(), pass = () => $('pass').value;
$('who').onclick = showPanel; $('close').onclick = () => panel.close();
$('add').onclick = () => { if (!$('name').value.trim()) return $('name').focus(); const p = players.add($('name').value); $('name').value = ''; change(p); keep(); upload(p); };
$('rename').onclick = () => { if (!$('name').value.trim()) return $('name').focus(); players.rename(players.now, $('name').value); $('name').value = ''; upload(players.now); memory(); drawPanel(); };
$('drop').onclick = async e => {
  const p = players.now; if (e.target.textContent === 'Delete player') { e.target.textContent = `Delete ${p.name} and his memory of them?`; return; }
  if (p.uid && p.uid === user?.uid) { try { await line; await account.remove(user.uid, p); } catch (x) { return status(account.explain(x)); } }
  else if (p.uid) return status('Sign in to the account this player belongs to, then delete it.');
  players.drop(p); refresh();
};
// Called straight from the click: browsers block a sign-in window that opens later.
$('google').onclick = () => { status(''); account.google().catch(e => status(account.explain(e))); };
$('in').onsubmit = e => { e.preventDefault(); attempt(async () => { await account.signIn(mail(), pass()); $('pass').value = ''; })(); };
$('up').onclick = attempt(async () => { await account.signUp(mail(), pass()); $('pass').value = ''; });
$('forgot').onclick = attempt(async () => { await account.reset(mail()); status('If that email has an account, a reset link is on its way.'); });
$('leave').onclick = async () => {
  const u = user; if (!u) return; keep(); const done = await Promise.all(players.list.filter(p => !p.uid || p.uid === u.uid).map(upload));
  if (done.includes('failed')) return status('Not signed out: some players could not be saved to your account. Check your connection and try again.');
  try { await account.signOut(); } catch (e) { return status(account.explain(e)); }
  players.forget(u.uid); refresh();
};
if (players.signedIn) account.load(onUser).catch(() => { /* offline: play on with this device's copy */ });

// ---- hands on the page ------------------------------------------------------------
const laneAt = x => { let b = 0, d = 1e9; for (let l = 0; l < 4; l++) { const k = Math.abs(stage.project(laneX(l), 0.6, 0).x - x); if (k < d) { d = k; b = l; } } return b; };
function press(lane) {
  if (G.tap) { G.tap(); return; }
  if (!sound.song || !duel || !duel.live) return;
  const a = G.answer; if (a) {
    if (G.time - a.t0 < (a.kind === 'peek' ? 0.3 : 0.45)) return;
    if (a.kind === 'any') { a.go(); return; }
    duel.go(lane); a.go(); return;
  }
  duel.go(lane);
}
el.game.addEventListener('pointerdown', e => { if (e.target.closest('button,#report,#pause,#title:not(.gone)')) return; e.preventDefault(); if (stage && G.mode === 'show') press(laneAt(e.clientX)); });
el.peek.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); usePeek(); });
el.peek.addEventListener('click', e => { if (e.detail === 0) usePeek(); });
function usePeek() { if (G.mode === 'show' && duel && !G.answer && duel.peek()) hud(); }
addEventListener('keydown', e => {
  if ($('panel').open) return;
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code, i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(k), j = ['KeyA', 'KeyS', 'KeyD', 'KeyF'].indexOf(k), lane = i >= 0 ? i : j;
  if (k === 'KeyM') return el.mute.click(); if (G.mode !== 'show') return;
  if (lane >= 0) press(lane); else if (k === 'ArrowLeft') press(Math.max(0, (duel?.lane ?? 1) - 1)); else if (k === 'ArrowRight') press(Math.min(3, (duel?.lane ?? 1) + 1)); else if (k === 'Space' || k === 'Enter' || k === 'ArrowUp') { if (document.activeElement?.tagName === 'BUTTON' && k !== 'ArrowUp' && document.activeElement !== el.peek) return; e.preventDefault(); if (G.tap || G.answer?.kind === 'any') press(duel ? duel.lane : 1); else usePeek(); } else return; e.preventDefault();
});
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) el.game.addEventListener(n, e => { if (!e.target.closest('#report')) e.preventDefault(); });
el.game.addEventListener('touchmove', e => { if (!e.target.closest('#report')) e.preventDefault(); }, { passive: false });

const drawMute = () => { el.mute.querySelector('.w').toggleAttribute('hidden', !sound.on); el.mute.querySelector('.x').toggleAttribute('hidden', sound.on); el.mute.setAttribute('aria-label', sound.on ? 'Mute' : 'Unmute'); };
el.mute.onclick = () => { sound.mute(sound.on); store.quiet = !sound.on; drawMute(); keep(); }; drawMute();
$('wipe').onclick = wipe;
el.go.onclick = () => { if (G.mode !== 'title') return; sound.start(); scene(opening); };

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (G.mode !== 'show') return; keep(); G.wasMode = G.mode; G.ownHold = !!(sound.song && !sound.song.held); if (G.ownHold) sound.hold(); try { sound.ctx?.suspend(); } catch (e) { /* nothing to suspend */ } G.mode = 'paused'; el.pause.hidden = false; }
});
$('resume').onclick = async () => { try { await sound.ctx?.resume(); } catch (e) { /* silent then */ } el.pause.hidden = true; prev = performance.now(); G.mode = G.wasMode; if (G.ownHold) { sound.now(); sound.release(); } };
addEventListener('pagehide', keep);
$('view').addEventListener('webglcontextlost', e => { e.preventDefault(); keep(); G.mode = 'paused'; el.pause.hidden = false; el.pause.querySelector('h2').textContent = 'The stage went dark'; const b = $('resume'); b.textContent = 'Reload'; b.onclick = () => location.reload(); });
// The host may swap in a new version of the page: hand over what he has learned.
const hot = window.claude?.hot; hot?.snapshot?.(() => { keep(); return { brain: store.brain, moves: store.moves, wins: store.wins }; });

// ---- raise the stage --------------------------------------------------------------
function raise(d) {
  if (d && d.brain && !store.moves && brain.load(d.brain)) { store.brain = d.brain; store.moves = d.moves | 0; store.wins = d.wins | 0; }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    try { stage = new Stage($('view')); } catch (e) { log('no_3d', { text: e.message, browser: navigator.userAgent }); flush(); $('title').querySelector('p').textContent = 'This browser can’t show 3D, and the stage needs it. Try opening the page in another browser.'; el.go.hidden = true; window.stageReady = true; return; }
    window.game = { G, stage, sound, brain, duel, get store() { return store; }, press, usePeek, view, insights };
    stage.warm(); stage.puppet.sit = 1; stage.puppet.mood = 'smile'; stage.put(1.5); G.mode = 'title'; prev = performance.now(); stage.frame(0.016, view); el.game.classList.add('lit');
    el.go.disabled = false; el.go.textContent = 'Play'; memory(); log('ready', { width: innerWidth, height: innerHeight, touch: matchMedia('(pointer:coarse)').matches, browser: navigator.userAgent, players: players.list.length, moves: store.moves }); window.stageReady = true; requestAnimationFrame(loop);
  }));
}
if (hot?.ready) hot.ready(raise); else raise(hot?.data);
