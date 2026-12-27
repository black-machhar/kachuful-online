import test from 'node:test';
import assert from 'node:assert/strict';
process.env.KACHUFUL_FAST = '1';
const { createApp } = await import('../server/app.js');
const { default: WebSocket } = await import('ws');

test('HTTP: pages, shared modules, health check, traversal blocked', async () => {
  const app = createApp({ port: 0 }); await new Promise(r => app.server.listen(0, r));
  const base = `http://localhost:${app.server.address().port}`;
  for (const [p, type] of [['/', 'text/html'], ['/shared/rules.js', 'text/javascript'], ['/score/', 'text/html'], ['/classic/', 'text/html'], ['/img/logo.webp', 'image/webp']]) {
    const r = await fetch(base + p); assert.equal(r.status, 200, p); assert.match(r.headers.get('content-type'), new RegExp(type), p);
  }
  assert.equal((await fetch(base + '/score', { redirect: 'manual' })).status, 301);
  assert.equal((await fetch(base + '/nope')).status, 404);
  const h = await (await fetch(base + '/healthz')).json(); assert.equal(h.ok, true);
  assert.equal((await fetch(base + '/..%2f..%2fpackage.json')).status === 200, false);
  await app.close();
});

test('WebSocket: 1 human + 19 bots finish a game over the wire', async () => {
  const app = createApp({ port: 0 }); await new Promise(r => app.server.listen(0, r));
  const ws = new WebSocket(`ws://localhost:${app.server.address().port}`);
  const send = o => ws.send(JSON.stringify(o)); let added = 0, started = false;
  const result = await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout')), 30000);
    ws.on('open', () => send({ t: 'create', name: 'Me', token: 'tok-e2e-0001' }));
    ws.on('message', d => {
      const m = JSON.parse(d); if (m.err) return rej(new Error(m.err)); if (!m.s) return; const S = m.s;
      if (S.phase === 'lobby') { if (S.players.length < 20) return send({ t: 'addbot' }); if (!started) { started = true; added = S.players.length; return send({ t: 'start', start: 1, max: 2 }); } }
      if (S.phase === 'bidding' && S.turn === S.me) return send({ t: 'bid', v: S.forbid === 0 ? 1 : 0 });
      if (S.phase === 'playing' && S.turn === S.me) return send({ t: 'play', c: S.legal[0] });
      if (S.phase === 'finished') { clearTimeout(t); res(S); }
    });
  });
  assert.equal(added, 20); assert.equal(result.decks, 2); assert.equal(result.history.length, 3);
  ws.close(); await app.close();
});

test('WebSocket: dropped player (even the host) reconnects with the same token and gets the same seat and hand', async () => {
  const app = createApp({ port: 0, store: null }); await new Promise(r => app.server.listen(0, r));
  const url = `ws://localhost:${app.server.address().port}`;
  const open = () => new Promise(res => { const ws = new WebSocket(url); ws.states = []; ws.on('message', d => { const m = JSON.parse(d); if (m.s) ws.states.push(m.s); }); ws.on('open', () => res(ws)); });
  const wait = async (ws, pred) => { for (let i = 0; i < 400; i++) { const s = ws.states.findLast?.(pred) || [...ws.states].reverse().find(pred); if (s) return s; await new Promise(r => setTimeout(r, 10)); } throw new Error('no matching state'); };
  const host = await open(); host.send(JSON.stringify({ t: 'create', name: 'Host', token: 'tok-host-0001' }));
  const lobby = await wait(host, s => s.phase === 'lobby'); const code = lobby.code;
  const guest = await open(); guest.send(JSON.stringify({ t: 'join', code, name: 'Guest', token: 'tok-guest-0001' })); await wait(guest, s => s.phase === 'lobby');
  host.send(JSON.stringify({ t: 'addbot' })); host.send(JSON.stringify({ t: 'start', start: 3, max: 3 }));
  const before = await wait(host, s => s.phase === 'bidding'); const myHand = before.hand;
  host.terminate();                                                            // host's connection dies mid-game
  const seenByGuest = await wait(guest, s => s.players[0].on === false); assert.equal(seenByGuest.phase !== 'lobby', true);
  const host2 = await open(); host2.send(JSON.stringify({ t: 'join', code, name: 'Host', token: 'tok-host-0001', re: 1 }));
  const back = await wait(host2, s => s.code === code);
  assert.equal(back.me, before.me); assert.equal(back.host, true); assert.deepEqual(back.hand, myHand);
  const unknown = await open(); const err = await new Promise(res => { unknown.on('message', d => { const m = JSON.parse(d); if (m.err) res(m); }); unknown.send(JSON.stringify({ t: 'join', code: 'ZZZZ', token: 'unknown-token-1', re: 1 })); });
  assert.equal(err.err, 'Room not found'); assert.equal(err.drop, true);
  for (const w of [host2, guest, unknown]) w.terminate(); await app.close();
});
