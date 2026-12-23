// Turns the player's record into true sentences about the player.
// Every number shown comes straight from counting his own moves.

const LANE = ['The far left lane', 'The second lane from the left', 'The second lane from the right', 'The far right lane'];
const pct = x => Math.round(x * 100) + '%';

// history: [{ lane, cur, gold, struck, hit }]
export function insights(history, sure = 1.5) {
  const h = history, out = [];
  // k of n happened, against what blind chance would give
  const add = (id, k, n, chance, text) => {
    if (n < 5) return;
    const sd = Math.sqrt(n * chance * (1 - chance));
    const z = (k - n * chance) / (sd || 1);
    out.push({ id, k, n, rate: k / n, z, text });
  };
  const count = f => h.reduce((s, e, i) => s + (f(e, i) ? 1 : 0), 0);
  if (h.length < 6) return out;

  // gold
  const withGold = count(e => e.gold >= 0), tookGold = count(e => e.gold >= 0 && e.lane === e.gold);
  add('gold+', tookGold, withGold, 0.25, `When there’s gold on stage, you go for it ${pct(tookGold / withGold)} of the time.`);
  add('gold-', withGold - tookGold, withGold, 0.75, `You run from gold. You took ${tookGold} of ${withGold} chances.`);

  // staying
  const stay = count(e => e.lane === e.cur);
  add('stay+', stay, h.length, 0.25, `On ${pct(stay / h.length)} of my strikes you simply stayed where you were.`);
  add('stay-', h.length - stay, h.length, 0.75, `You can hardly stand still. You stayed put on ${stay} of ${h.length} strikes.`);

  // favourite and forgotten lanes
  const lanes = [0, 1, 2, 3].map(l => count(e => e.lane === l));
  const top = lanes.indexOf(Math.max(...lanes)), low = lanes.indexOf(Math.min(...lanes));
  add('lane+', lanes[top], h.length, 0.25, `${LANE[top]} is your home. You were there for ${pct(lanes[top] / h.length)} of my strikes.`);
  add('lane-', h.length - lanes[low], h.length, 0.75, `${LANE[low]} hardly exists for you: ${lanes[low]} of ${h.length} strikes.`);

  // after being hit
  const afterHit = (e, i) => i > 0 && h[i - 1].hit;
  const nh = count(afterHit);
  const hr = count((e, i) => afterHit(e, i) && e.lane > e.cur), hl = count((e, i) => afterHit(e, i) && e.lane < e.cur);
  const hs = nh - hr - hl;
  add('hitR', hr, nh, 0.38, `After I hit you, you move right: ${hr} times out of ${nh}.`);
  add('hitL', hl, nh, 0.38, `After I hit you, you move left: ${hl} times out of ${nh}.`);
  add('hitS', hs, nh, 0.25, `After I hit you, you freeze: ${hs} times out of ${nh}.`);

  // the lane where the hand just landed
  const same = count((e, i) => i > 0 && e.lane === h[i - 1].struck);
  add('struck+', same, h.length - 1, 0.25, `You think I never strike the same place twice. You went back there on ${same} of ${h.length - 1} strikes.`);
  add('struck-', h.length - 1 - same, h.length - 1, 0.75, `You’re afraid of the spot I just struck. You went back there on ${same} of ${h.length - 1} strikes.`);

  // repeating yourself
  const rep = count((e, i) => i > 0 && e.lane === h[i - 1].lane);
  add('rep+', rep, h.length - 1, 0.25, `On ${pct(rep / (h.length - 1))} of my strikes you picked the same lane again.`);
  add('rep-', h.length - 1 - rep, h.length - 1, 0.75, `You almost never pick the same lane twice in a row: ${rep} of ${h.length - 1} strikes.`);

  // near and far
  const near = count(e => Math.abs(e.lane - e.cur) === 1), moved = h.length - stay;
  add('near', near, moved, 0.5, `When you move, it’s only one step ${pct(near / Math.max(1, moved))} of the time.`);
  add('far', moved - near, moved, 0.5, `You like a long jump: ${pct((moved - near) / Math.max(1, moved))} of your moves were two lanes or more.`);

  const seen = new Set(), key = id => id.replace(/[+\-RLS]$/, '');
  return out.filter(o => o.z > sure).sort((a, b) => b.z - a.z)
    .filter(o => { const k = key(o.id); if (seen.has(k)) return false; seen.add(k); return true; });
}

// How the rival did, in equal parts of the game.
export function accuracy(log, parts = 4) {
  const s = log.filter(e => !e.peek), n = s.length, r = [];
  for (let i = 0; i < parts; i++) {
    const a = s.slice(Math.floor(i * n / parts), Math.floor((i + 1) * n / parts));
    r.push(a.length ? a.filter(e => e.all.indexOf(Math.max(...e.all)) === e.lane).length / a.length : 0);
  }
  return r;
}
