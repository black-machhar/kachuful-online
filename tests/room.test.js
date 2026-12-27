import test from 'node:test';
import assert from 'node:assert/strict';
process.env.KACHUFUL_FAST = '1';
const { Room } = await import('../server/game/Room.js');
const { config } = await import('../server/config.js');

const fakeConn = () => ({ sent: [], send(o) { this.sent.push(o); }, close() {} });
const waitFor = (room, pred, ms = 20000) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('timeout in phase ' + room.phase)), ms);
  const prev = room.onChange; room.onChange = r => { prev?.(r); if (pred(r)) { clearTimeout(t); res(r); } };
  if (pred(room)) { clearTimeout(t); res(room); }
});

test('20 players (1 human + 19 bots) play a whole game with 3 decks', async () => {
  const room = new Room('TEST', 'host', { timers: config.timers });
  const conn = fakeConn(); const { player } = room.join('host', 'Me', conn);
  for (let i = 0; i < 19; i++) assert.equal(room.addBot('host'), null);
  assert.equal(room.players.length, 20);
  assert.equal(room.addBot('host'), 'Room is full (20 players max)');
  // the human auto-plays (attached BEFORE starting: the human bids first in round 1)
  room.onChange = r => {
    if (r.phase === 'bidding' && r.turn === player.id) r.bid(player, r.forbidFor(player) === 0 ? 1 : 0);
    else if (r.phase === 'playing' && r.turn === player.id) { const v = conn.sent.filter(m => m.s).at(-1).s; r.play(player, v.legal[0]); }
  };
  assert.equal(room.startGame('host', { start: 1, max: 7 }), null);
  assert.equal(room.decks, 3);
  await waitFor(room, r => r.phase === 'finished', 60000);
  assert.equal(room.history.length, 13);                                 // 1..7..1
  assert.equal(room.history[0].length, 20);
  const last = conn.sent.filter(m => m.s).at(-1).s;
  assert.equal(last.history.length, 13);                                 // revealed only at the end
  assert.ok(last.players.every(p => typeof p.total === 'number'));
  room.dispose();
});

test('scores are hidden from clients until the game is finished', () => {
  const room = new Room('T2', 'h', { timers: config.timers });
  const conn = fakeConn(); room.join('h', 'A', conn); room.addBot('h'); room.addBot('h');
  room.startGame('h', { start: 2, max: 2 });
  const v = conn.sent.filter(m => m.s).at(-1).s;
  assert.deepEqual(v.history, []); assert.ok(v.players.every(p => p.total === null));
  assert.equal(v.hand.length, 2);
  room.dispose();
});

test('rules enforced: wrong turn, forbidden dealer bid, illegal card', () => {
  const room = new Room('T3', 'h', { timers: { ...config.timers, botMs: [60000, 60001], offlineMs: 60000 } });
  const a = room.join('h', 'A', fakeConn()).player; room.addBot('h'); room.addBot('h');
  room.startGame('h', { start: 3, max: 3 });
  const first = room.players[room.turn];
  assert.match(room.bid(room.players[(room.turn + 1) % 3], 1), /Not your turn/);
  assert.match(room.bid(first, 99), /Invalid bid/);
  room.bid(first, 1); room.bid(room.players[room.turn], 1);
  const dealer = room.players[room.dealer];
  assert.match(room.bid(dealer, room.forbidFor(dealer)), /Last bidder/);
  room.dispose(); void a;
});

test('only the host can start / add bots; leaving mid-game hands the seat to a bot', () => {
  const room = new Room('T4', 'h', { timers: config.timers });
  const a = room.join('h', 'A', fakeConn()).player, b = room.join('x', 'B', fakeConn()).player;
  assert.equal(room.addBot('x'), 'Not allowed');
  room.addBot('h'); assert.match(room.startGame('x', {}), /Not allowed/);
  room.startGame('h', { start: 1, max: 1 });
  assert.equal(room.leave(b), false); assert.equal(b.bot, true);
  assert.equal(room.leave(a), true);
  room.dispose();
});

test('voice: roster, 8-player cap, relay only to voice members, cleanup on disconnect', async () => {
  const { Room } = await import('../server/game/Room.js');
  const room = new Room('V', 'h0', { timers: { ...config.timers, botMs: [60000, 60000], offlineMs: 600000 } });
  const got = [];
  const ps = Array.from({ length: 9 }, (_, i) => { const c = { sent: [], send(o) { this.sent.push(o); }, close() {} }; got.push(c); return room.join('h' + i, 'P' + i, c).player; });
  assert.match(room.voiceJoin(ps[0]), /only while a game/);   // not in the lobby
  room.phase = 'bidding';                                     // pretend the game is running
  for (let i = 0; i < 8; i++) assert.equal(room.voiceJoin(ps[i]), null);
  assert.match(room.voiceJoin(ps[8]), /full/);
  assert.deepEqual(got[3].sent.find(m => m.voice).voice.peers, [1, 2, 3].slice(0, 3));        // 4th joiner is told about the first three
  room.voiceRelay(ps[0], ps[1].vid, { sdp: 'x' }); assert.equal(got[1].sent.at(-1).rtc.from, ps[0].vid);
  const before = got[8].sent.length; room.voiceRelay(ps[8], ps[0].vid, { sdp: 'y' }); assert.equal(got[0].sent.at(-1).rtc?.d.sdp === 'y', false);   // outsiders cannot signal
  assert.equal(got[8].sent.length, before);
  room.disconnect(ps[2], got[2]); assert.equal(room.voice.has(ps[2]), false);
  assert.ok(got[0].sent.some(m => m.vleft === ps[2].vid));
  assert.equal(room.voiceJoin(ps[8]), null);                                                   // a slot is free again
});
