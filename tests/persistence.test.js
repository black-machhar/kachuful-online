import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
process.env.KACHUFUL_FAST = '1';
const { Room } = await import('../server/game/Room.js');
const { RoomManager } = await import('../server/game/RoomManager.js');
const { FileStore } = await import('../server/store/FileStore.js');
const { UpstashStore } = await import('../server/store/UpstashStore.js');
const { createStore } = await import('../server/store/index.js');
const { config } = await import('../server/config.js');

const T = config.timers, SLOW = { ...T, botMs: [60000, 60001], offlineMs: 60000 };
const conn = () => ({ sent: [], send(o) { this.sent.push(o); }, close() {} });
const lastState = c => c.sent.filter(m => m.s).at(-1).s;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const autoplay = (room, c, token) => { room.onChange = r => {
  const p = r.players.find(q => q.token === token), v = lastState(c);
  if (r.phase === 'bidding' && r.turn === p.id) r.bid(p, r.forbidFor(p) === 0 ? 1 : 0);
  else if (r.phase === 'playing' && r.turn === p.id) r.play(p, v.legal[0]);
}; };
const untilFinished = room => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout ' + room.phase)), 15000); const prev = room.onChange; room.onChange = r => { prev?.(r); if (r.phase === 'finished') { clearTimeout(t); res(r); } }; });

test('a table saved mid-game comes back after a restart and can be finished by the same players', async () => {
  const c1 = conn(), room = new Room('SNAP', 'tok', { timers: T });
  room.join('tok', 'Me', c1); room.addBot('tok'); room.addBot('tok'); autoplay(room, c1, 'tok');
  room.startGame('tok', { start: 3, max: 3 });
  await new Promise(r => { const p = room.onChange; room.onChange = x => { p(x); if (x.phase === 'playing' && x.trickNo === 1) r(); }; });
  const snap = JSON.parse(JSON.stringify(room.snapshot())); room.dispose();           // "server restarts"
  const room2 = Room.restore(snap, { timers: T }), c2 = conn();
  const { player } = room2.join('tok', 'Me', c2);                                        // the player reconnects with the same token
  assert.equal(player.id, 0); assert.equal(player.hand.length, snap.players[0].hand.length); assert.equal(room2.round, snap.round);
  autoplay(room2, c2, 'tok'); const done = untilFinished(room2); room2.resume(); room2.push();
  const fin = await done; assert.equal(fin.history.length, 3); room2.dispose();       // 3,2,1 cards
});

test('host losing connection keeps the table open; host rejoins with the same token and is still host', () => {
  const room = new Room('HOST', 'A', { timers: SLOW }), ca = conn(), cb = conn();
  const a = room.join('A', 'Ann', ca).player; const b = room.join('B', 'Bob', cb).player; room.addBot('A');
  room.startGame('A', { start: 2, max: 2 });
  room.disconnect(a, ca);                                          // host drops
  assert.equal(room.host, 'A'); assert.equal(a.conn, null); assert.ok(room.connected);
  assert.ok(lastState(cb).players[0].on === false);                 // others see Ann as offline, table still there
  const ca2 = conn(); const r = room.join('A', 'Ann', ca2); assert.equal(r.player.id, a.id); room.push();
  assert.equal(lastState(ca2).host, true); assert.equal(lastState(ca2).hand.length, 2);
  // an OLD connection closing late must not kick the new one out
  room.disconnect(a, ca); assert.ok(a.conn === ca2);
  room.dispose(); void b;
});

test('room manager keeps games in progress for hours but removes dead lobbies sooner', () => {
  const m = new RoomManager({ maxRooms: 5, idleMs: 30 * 60e3, runningIdleMs: 6 * 3600e3, timers: SLOW, store: null });
  const live = m.create('A'), lobby = m.create('X'); const c = conn();
  live.join('A', 'A', c); live.addBot('A'); live.addBot('A'); live.startGame('A', { start: 1, max: 1 }); live.disconnect(live.players[0], c);
  lobby.join('X', 'X', conn()); lobby.disconnect(lobby.players[0], lobby.players[0].conn);
  m.sweep(Date.now() + 31 * 60e3); assert.ok(m.get(live.code), 'running game survives 31 min'); assert.ok(!m.get(lobby.code), 'empty lobby is removed');
  m.sweep(Date.now() + 7 * 3600e3); assert.ok(!m.get(live.code), 'abandoned game is removed after 6 h');
  m.disposeAll();
});

test('FileStore + RoomManager: restart restores the table and players rejoin', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kach-')), mk = () => new RoomManager({ maxRooms: 5, idleMs: 1e6, runningIdleMs: 1e7, timers: SLOW, store: new FileStore(dir) });
  const m1 = mk(), room = m1.create('tok'); const c = conn(); room.join('tok', 'Me', c); room.addBot('tok'); room.addBot('tok'); room.startGame('tok', { start: 2, max: 2 });
  await sleep(600);                                              // debounce → written to disk
  const code = room.code, hand = [...room.players[0].hand]; m1.disposeAll();
  const m2 = mk(); assert.equal(await m2.restoreAll(), 1);
  const back = m2.get(code); assert.ok(back); const r = back.join('tok', 'Me', conn());
  assert.deepEqual(r.player.hand, hand); assert.equal(back.phase, 'bidding');
  back.delete?.call; m2.delete(back); await sleep(50); assert.deepEqual(fs.readdirSync(dir).filter(f => f.endsWith('.json')), []);   // deleted rooms are removed from disk
  m2.disposeAll(); fs.rmSync(dir, { recursive: true, force: true });
});

test('UpstashStore speaks the Redis REST protocol and createStore picks the right backend', async () => {
  const kv = new Map(), sets = new Map(); let auth = '';
  const fetchImpl = async (url, o) => { auth = o.headers.Authorization; const [cmd, ...a] = JSON.parse(o.body); let result = null;
    if (cmd === 'SET') { kv.set(a[0], a[1]); result = 'OK'; } else if (cmd === 'GET') result = kv.get(a[0]) ?? null; else if (cmd === 'DEL') kv.delete(a[0]);
    else if (cmd === 'SADD') { if (!sets.has(a[0])) sets.set(a[0], new Set()); sets.get(a[0]).add(a[1]); } else if (cmd === 'SREM') sets.get(a[0])?.delete(a[1]); else if (cmd === 'SMEMBERS') result = [...(sets.get(a[0]) || [])];
    return { json: async () => ({ result }) }; };
  const s = new UpstashStore({ url: 'https://x', token: 'secret', fetchImpl });
  await s.save('ABCD', { code: 'ABCD', savedAt: 1 }); await s.save('WXYZ', { code: 'WXYZ', savedAt: 2 });
  assert.equal(auth, 'Bearer secret'); assert.deepEqual((await s.loadAll()).map(x => x.code).sort(), ['ABCD', 'WXYZ']);
  await s.remove('ABCD'); assert.deepEqual((await s.loadAll()).map(x => x.code), ['WXYZ']);
  assert.ok(createStore({ upstash: { url: 'u', token: 't' } }) instanceof UpstashStore); assert.ok(createStore({ upstash: {}, dataDir: os.tmpdir() }) instanceof FileStore); assert.equal(createStore({ upstash: {} }), null);
});

test('state versions: every change bumps seq, a resync repeats the same seq', () => {
  const room = new Room('SEQ', 'h', { timers: SLOW }), c = conn(); room.join('h', 'A', c); room.push();
  const s1 = lastState(c).seq; room.addBot('h'); const s2 = lastState(c).seq; assert.ok(s2 > s1);
  room.resync(); assert.equal(lastState(c).seq, s2); room.dispose();
});

test('the last card of a trick stays visible: all cards are in the state, and the round ends only after an extra pause', async () => {
  const timers = { botMs: [1, 2], offlineMs: 50, trickPauseMs: 40, lastTrickExtraMs: 150, roundPauseMs: 5, dealBaseMs: 0, dealPerCardMs: 0 };
  const room = new Room('LAST', 'h', { timers }); const c = conn(); room.join('h', 'A', c); room.addBot('h'); room.addBot('h'); room.addBot('h');
  let tEnd = 0, tFin = 0, sawAll = false; autoplay(room, c, 'h'); const auto = room.onChange;
  room.onChange = r => { auto(r); if (r.phase === 'trickEnd' && !tEnd) { tEnd = Date.now(); sawAll = lastState(c).trick.length === 4; } if (r.phase === 'finished' && !tFin) tFin = Date.now(); };
  room.startGame('h', { start: 1, max: 1 });                      // one round, one trick
  await new Promise(r => { const iv = setInterval(() => { if (tFin) { clearInterval(iv); r(); } }, 5); });
  assert.ok(sawAll, 'all four cards present when the trick ends'); assert.ok(tFin - tEnd >= 170, `pause was ${tFin - tEnd}ms`); room.dispose();
});
