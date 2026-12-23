// Everything that is said on this stage.
// The puppeteer speaks in the banner at the top; the prompter whispers from a paper slip below.

const pick = (a, not) => { const b = a.filter(x => x !== not); return b[Math.floor(Math.random() * b.length)]; };
export const pct = p => (p < 0.01 ? 1 : Math.round(p * 100)) + '%';

// The name of the show. One letter has hopped out of its lane.
export const NAME = 'Out of Character';
export const MARQUEE = '<span>Out of</span> <span>Char<i>a</i>cter</span>';

export const INTRO = ['Hello, puppet.', 'I don’t know you. Yet.', 'Give me a minute, and I’ll know your next move before you do.', 'Don’t believe me? Surprise me.'];
export const comeback = (moves, wins) => ['You’re back.', `I remember ${moves} of your moves. All of them.`, wins ? 'You’ve surprised me before. Not this time.' : 'Surprise me.'];
export const ACT_NAMES = ['Act One', 'Act Two', 'Last Act'];
export const ACT_NOTES = ['A march. He strikes on every fourth beat.', 'A waltz. He strikes on every third beat.', 'A gallop. He strikes on every second beat.'];
export const AGAIN = ['Again. Same puppet, same habits.', 'Still the same old you?', 'I only get better at this.'];
export const MASK = ['So that’s how it is.', 'Now you see what’s inside.', 'Nothing but strings.'];
export const LAST = ['Wait.', 'I have no guess.', 'You surprised me.'];
export const LOST = 'Predictable.';
export const NOTHING = 'I haven’t found your habit yet. I will.';

export const HINTS = {
  move: 'Tap a lane to hop there. Catch the rolling buttons.',
  moveAgain: 'Once more: be in the button’s lane when it reaches you.',
  strike: 'When the red thread reaches you, his hand falls on the lane he thinks you’ll pick. Tap another lane.',
  number: 'This number is the chance he gave your lane. The lower it is, the more strings snap. Snap them all. Tap to go on.',
  hit: 'He guessed right, and it costs you a heart. Three surprises in a row win one back. Tap to go on.',
  eyes: 'Watch his eyes just before he strikes. They glance at where the hand will fall. Tap to go on.',
  peek: 'Six buttons! Press the eye to stop time and see what he’s thinking.',
  peeking: 'These are the chances his network gives each lane. Pick the lowest.',
  gold: 'Gold doubles the strings you snap. He knows that too.',
  halo: 'The surer he is, the brighter his halo. When it blazes, break a habit.',
  shut: 'He’s caught you looking. Now he sometimes shuts his eyes.',
  both: 'Two hands, two dangerous lanes.',
  bare: 'Without the mask his eyes are quicker, and he strikes on every second beat.',
};

let last = '';
const once = s => (last = s);
// A reply to one strike. Every fact in it is taken from the record.
export function retort(r, log, streak) {
  const same = log.slice(-5, -1), golds = log.filter(e => e.gold >= 0).slice(-4);
  if (r.hit) {
    if (r.gold === r.lane && golds.length >= 3 && golds.filter(e => e.lane === e.gold).length >= 3) return once('Gold. Gold again.');
    if (r.aims.length > 1) return once(pick(['Two hands. Nowhere to run.', 'One of them was right.'], last));
    if (r.lane === r.cur && r.sure > 0.4) return once('You stayed put. I knew you would.');
    if (same.length > 2 && same.filter(e => e.lane === r.lane).length >= 3) return once('That lane again.');
    if (r.sure > 0.62) return once(`I was ${pct(r.sure)} sure.`);
    return once(pick(['I knew it.', 'Predictable.', 'Like clockwork.', 'Exactly where I aimed.', 'I was waiting for you there.', 'Perfectly in character.', 'I wasn’t even trying.'], last));
  }
  if (streak >= 5 && streak % 2) return once(`${streak} in a row. That’s no accident.`);
  if (r.p < 0.05) return once(pick([`I gave that ${pct(r.p)}!`, 'That makes no sense!', 'Who even are you?', 'All my weights are wrong!'], last));
  if (r.p < 0.14) return once(pick(['I didn’t see that coming.', 'Where did that come from?', `I only gave that ${pct(r.p)}.`, 'Wait, what?', 'That wasn’t in the data.'], last));
  if (r.p < 0.36) return once(pick(['Noted.', 'Luck.', 'Pure chance.', 'Interesting.', 'Weights adjusted.', 'That goes into training.', 'Next time.', 'I learn fast.'], last));
  return once(pick(['Almost.', 'That was close.'], last));
}

export function verdict(r) {
  if (r.hit) return 'He knew';
  if (r.p < 0.05) return r.gotGold ? 'Shock! Gold ×2' : 'Shock!';
  return (r.p < 0.14 ? 'Big surprise' : r.p < 0.36 ? 'Surprise' : 'Close call') + (r.gotGold ? ', gold ×2' : '');
}

export function rank(share) { // share of strikes he guessed
  if (share < 0.22) return 'free spirit';
  if (share < 0.3) return 'hard to read';
  if (share < 0.38) return 'half puppet';
  if (share < 0.48) return 'puppet with a mind of its own';
  return 'model puppet';
}
