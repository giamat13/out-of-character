// Run with: node players.test.mjs
import assert from 'node:assert';
import { Players, KEY } from './players.js';

const box = start => { const m = new Map(Object.entries(start || {})); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k), m }; };
const save = moves => JSON.stringify({ moves });
const names = P => P.list.map(p => p.name).sort().join();

{ // a memory from before there were players is kept, and survives a reload
  const b = box({ [KEY]: save(40) }), P = new Players(b); assert.equal(P.moves(P.now), 40);
  P.now = P.add('Dana'); P.put(save(3)); const Q = new Players(b); assert.equal(Q.now.name, 'Dana'); assert.equal(Q.moves(Q.now), 3); assert.equal(Q.moves(Q.list[0]), 40);
}
{ // first sign-in on a second device: both memories survive, the unused default goes
  const P = new Players(box({ [KEY]: save(40) })), c = { id: 'far', name: 'Player 1', at: 9, data: save(7) };
  assert.equal(P.merge([c], 'u').length, 1); assert.deepEqual(P.list.map(p => P.moves(p)), [40, 7]);
  const E = new Players(box()); assert.equal(E.merge([c], 'u').length, 0); assert.equal(E.list.length, 1); assert.equal(E.moves(E.now), 7);
}
{ // newest wins, both ways
  const P = new Players(box({ [KEY]: save(1) })), p = P.now; p.uid = 'u'; p.at = 100;
  assert.equal(P.merge([{ id: p.id, name: 'Old', at: 50, data: save(9) }], 'u')[0], p); assert.equal(P.moves(p), 1);
  P.merge([{ id: p.id, name: 'New', at: 200, data: save(9) }], 'u'); assert.equal(P.moves(p), 9); assert.equal(p.name, 'New');
}
{ // a newer copy arriving mid-game becomes a second player
  const P = new Players(box({ [KEY]: save(1) })), p = P.now, id = p.id; p.uid = 'u';
  assert.equal(P.merge([{ id, name: 'Player 1', at: Date.now() + 1, data: save(9) }], 'u', true).length, 1);
  assert.equal(P.now, p); assert.equal(P.moves(p), 1); assert.equal(names(P), 'Player 1,Player 1 2'); assert.equal(P.moves(P.list.find(q => q.id === id)), 9);
}
{ // deleted elsewhere goes, another account's player stays and is not uploaded, sign-out forgets
  const P = new Players(box({ [KEY]: save(1) })), a = P.now, b = P.add('B'); a.uid = 'u'; b.uid = 'other';
  assert.equal(P.merge([], 'u').length, 0); assert.equal(names(P), 'B'); assert.equal(P.now, b);
  P.forget('other'); assert.equal(names(P), 'Player 1'); assert.equal(P.moves(P.now), 0);
}
{ // storage that throws
  const P = new Players(null); P.put(save(5)); assert.equal(P.moves(P.now), 5);
}
console.log('players: ok');
