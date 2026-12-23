// The players on this device, each with a separate memory, and how they merge with an account's.
export const KEY = 'taftia-oti-1';
const LIST = KEY + ':players', FIRST = 'Player 1', MAX_NAME = 24;
const newId = () => Math.random().toString(36).slice(2, 12);
const clean = name => String(name).trim().slice(0, MAX_NAME);

export class Players {
  constructor(box) {
    this.box = box; this.mem = {}; // mem stands in when storage is off or full
    let d = null; try { d = JSON.parse(this.read(LIST)); } catch (e) { /* start a new list */ }
    this.list = d?.list?.length ? d.list : [{ id: newId(), name: FIRST, k: KEY, at: this.read(KEY) ? 1 : 0 }];
    this.now = this.list.find(p => p.id === d?.cur) || this.list[0];
    this.signedIn = !!d?.signedIn; this.save();
  }
  read(k) { if (k in this.mem) return this.mem[k]; try { return this.box.getItem(k); } catch (e) { return null; } }
  write(k, v) { try { this.box.setItem(k, v); delete this.mem[k]; } catch (e) { this.mem[k] = v; } }
  save() { this.write(LIST, JSON.stringify({ cur: this.now.id, signedIn: this.signedIn, list: this.list })); }

  data(p = this.now) { try { const s = JSON.parse(this.read(p.k)); return s && typeof s === 'object' ? s : null; } catch (e) { return null; } }
  moves(p) { return this.data(p)?.moves | 0; }
  put(text) { this.write(this.now.k, text); this.now.at = Date.now(); this.save(); }

  add(name) { const id = newId(), p = { id, name: clean(name) || `Player ${this.list.length + 1}`, k: `${KEY}:${id}`, at: Date.now() }; this.list.push(p); this.save(); return p; }
  rename(p, name) { if (!clean(name)) return; p.name = clean(name); p.at = Date.now(); this.save(); }
  drop(p) {
    delete this.mem[p.k]; try { this.box.removeItem(p.k); } catch (e) { /* nothing stored */ }
    this.list = this.list.filter(q => q !== p);
    if (!this.list.length) this.add(FIRST);
    if (!this.list.includes(this.now)) this.now = this.list[0];
    this.save();
  }

  // Take in the account's players: [{ id, name, at, data }]. Returns the ones the account still needs.
  // `playing` protects the player in the middle of a game from being swapped.
  // shortcut: the newest save of a player wins, merge the memories if people play one player on two devices at once.
  merge(cloud, uid, playing) {
    const left = new Map(cloud.map(c => [c.id, c])), push = [], gone = [];
    for (const p of this.list) {
      const c = left.get(p.id), busy = playing && p === this.now;
      if (!c) {
        if (p.uid === uid && !busy) gone.push(p); // deleted on another device
        else if (p.uid && p.uid !== uid) continue; // belongs to another account
        else if (cloud.length && !busy && p.name === FIRST && !this.moves(p)) gone.push(p); // never used
        else push.push(p);
      } else if (c.at > p.at && busy) { // keep both
        const text = this.read(p.k); p.id = newId(); p.k = `${KEY}:${p.id}`; p.name = p.name.slice(0, MAX_NAME - 2) + ' 2'; delete p.uid;
        this.write(p.k, text); push.push(p);
      } else {
        if (c.at > p.at) { p.name = clean(c.name); p.at = c.at; this.write(p.k, c.data); } else if (c.at < p.at) push.push(p);
        p.uid = uid; left.delete(p.id);
      }
    }
    for (const c of left.values()) { const k = `${KEY}:${c.id}`; this.list.push({ id: c.id, name: clean(c.name), at: c.at, k, uid }); this.write(k, c.data); }
    gone.forEach(p => this.drop(p)); this.save();
    return push;
  }
  // Signing out leaves nothing of the account on this device.
  forget(uid) { this.list.filter(p => p.uid === uid).forEach(p => this.drop(p)); }
}
