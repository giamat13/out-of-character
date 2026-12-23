// A log of everything that happens in a visit, saved in Firestore ("logs"). Only the project's owner can read it.
// Each document is one batch: visit, n (batch number), at, and lines (one JSON event per line, t = seconds into the visit).
// Player names and emails are never logged.
const URL_ = 'https://firestore.googleapis.com/v1/projects/out-of-character-giamat13/databases/(default)/documents/logs?key=AIzaSyDBtGEZRMLeaLD7kfi-xZ73NuaKk1mBnWg';
const LIVE = location.hostname === 'outofcharacter.giamat13.com'; // no logs from local runs
const visit = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), FULL = 15000;
let lines = [], size = 0, n = 0, errors = 0;

const plain = v => typeof v === 'number' ? +v.toFixed(3) : typeof v === 'string' ? v.slice(0, 300) : typeof v === 'boolean' ? v : undefined;
export function log(event, data) {
  if (!LIVE) return;
  const o = { t: +(performance.now() / 1000).toFixed(1), event };
  for (const [k, v] of Object.entries(data || {})) o[k] = Array.isArray(v) || ArrayBuffer.isView(v) ? Array.from(v, plain) : plain(v);
  const s = JSON.stringify(o); lines.push(s); size += s.length + 1; if (size > FULL) flush();
}
// shortcut: a batch that fails to send is lost, keep a queue in local storage if gaps in the logs ever matter.
export function flush() {
  if (!lines.length) return;
  const fields = { visit: { stringValue: visit }, n: { integerValue: String(n++) }, at: { timestampValue: new Date().toISOString() }, lines: { stringValue: lines.join('\n') } };
  lines = []; size = 0;
  fetch(URL_, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) }).catch(() => {});
}

const oops = (text, stack) => { if (errors++ < 10) { log('error', { text: String(text), where: String(stack || '') }); flush(); } };
addEventListener('error', e => { if (e.message) oops(e.message, e.error?.stack || `${e.filename}:${e.lineno}`); });
addEventListener('unhandledrejection', e => oops(e.reason?.message || e.reason, e.reason?.stack));
// Which button was pressed, for the log and for Google Analytics. Buttons that show a player's name have an id or data-ga.
document.addEventListener('click', e => {
  const b = e.target.closest?.('button,summary'); if (!b) return; const button = b.dataset.ga || b.id || b.textContent.trim().slice(0, 40);
  log('click', { button }); window.gtag?.('event', 'button_click', { button });
}, true);
document.addEventListener('visibilitychange', () => { log(document.hidden ? 'hidden' : 'visible'); if (document.hidden) flush(); });
addEventListener('pagehide', flush);
