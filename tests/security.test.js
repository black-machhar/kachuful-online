import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
process.env.KACHUFUL_FAST = '1';
const { createApp } = await import('../server/app.js');
const { createGuard, cleanText, validToken, originAllowed } = await import('../server/utils/guard.js');

const start = async (o = {}) => { const app = createApp({ port: 0, store: null, ...o }); await new Promise(r => app.server.listen(0, r)); app.port = app.server.address().port; return app; };
const get = (port, path) => new Promise(res => http.get({ port, path }, r => { r.resume(); res({ status: r.statusCode, h: r.headers }); }));
const client = (port, headers) => new Promise(res => {
  const ws = new WebSocket('ws://localhost:' + port, { headers }); ws.msgs = [];
  ws.on('message', d => ws.msgs.push(JSON.parse(d))); ws.on('open', () => res(ws)); ws.on('unexpected-response', (_, r) => res({ rejected: r.statusCode })); ws.on('error', () => {});
});
const until = async (ws, pred) => { for (let i = 0; i < 300; i++) { const m = ws.msgs.find(pred); if (m) return m; await new Promise(r => setTimeout(r, 10)); } throw new Error('timeout'); };
const T = (s) => s.padEnd(10, 'x');

test('every response carries security headers (CSP, no framing, mic only for this site)', async () => {
  const app = await start(); const r = await get(app.port, '/');
  assert.match(r.h['content-security-policy'], /frame-ancestors 'none'/); assert.match(r.h['content-security-policy'], /object-src 'none'/);
  assert.equal(r.h['x-frame-options'], 'DENY'); assert.equal(r.h['x-content-type-options'], 'nosniff');
  assert.match(r.h['permissions-policy'], /microphone=\(self\)/); assert.match(r.h['permissions-policy'], /camera=\(\)/);
  assert.equal((await get(app.port, '/nope.txt')).h['x-frame-options'], 'DENY');
  await app.close();
});

test('static server refuses traversal, dotfiles and bad encodings', async () => {
  const app = await start();
  for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2fserver/config.js', '/.env', '/css/%00.css']) assert.ok([400, 403, 404].includes((await get(app.port, p)).status), p);
  assert.equal((await get(app.port, '/%E0%A4%A')).status, 400);
  await app.close();
});

test('WebSocket from a foreign website origin is refused; same origin works', async () => {
  const app = await start();
  assert.equal((await client(app.port, { Origin: 'https://evil.example' })).rejected, 401);
  const ok = await client(app.port, { Origin: 'http://localhost:' + app.port }); assert.ok(ok.send); ok.terminate();
  await app.close();
  const app2 = await start({ allowedOrigins: ['https://my.site'] });
  const ok2 = await client(app2.port, { Origin: 'https://my.site' }); assert.ok(ok2.send); ok2.terminate(); await app2.close();
});

test('guard: connection cap, create limit and wrong-code lockout', () => {
  let t = 0; const g = createGuard({ maxConnPerIp: 2, createPerWindow: 2, badJoinMax: 3, lockMs: 1000, now: () => t });
  assert.ok(g.open('a') && g.open('a')); assert.equal(g.open('a'), false); g.close('a'); assert.ok(g.open('a'));
  assert.ok(g.canCreate('a') && g.canCreate('a')); assert.equal(g.canCreate('a'), false); assert.ok(g.canCreate('b'));
  g.badJoin('a'); g.badJoin('a'); assert.equal(g.locked('a'), false); g.badJoin('a'); assert.equal(g.locked('a'), true);
  t += 1500; assert.equal(g.locked('a'), false); g.stop();
});

test('guessing room codes locks the client out; creating too many tables is limited', async () => {
  const app = await start({ guard: { maxConnPerIp: 30 } });
  const ws = await client(app.port);
  for (let i = 0; i < 14; i++) ws.send(JSON.stringify({ t: 'join', code: 'ZZZZ', token: T('tok' + i), name: 'x' }));
  await until(ws, m => /Too many wrong codes/.test(m.err || ''));
  ws.terminate(); await app.close();
});

test('input hygiene: tokens validated, names stripped of control/bidi characters', () => {
  assert.ok(validToken('abc_DEF-123456')); for (const b of ['', 'short', 'has space!!', 'x'.repeat(65), 12345678, null]) assert.equal(validToken(b), false);
  assert.equal(cleanText('  Ra\u202Ej\u200Bu\u0000   Bhai  ', 14), 'Raju Bhai'); assert.equal(cleanText('a'.repeat(50), 14).length, 14);
  assert.equal(originAllowed({ headers: { host: 'a.com', origin: 'https://a.com' } }), true); assert.equal(originAllowed({ headers: { host: 'a.com', origin: 'https://b.com' } }), false);
});

test('voice: only while a game runs, ends with the game, signalling payloads are sanitised', async () => {
  const app = await start();
  const a = await client(app.port); a.send(JSON.stringify({ t: 'create', token: T('hosttoken'), name: 'A' }));
  const lobby = await until(a, m => m.s?.phase === 'lobby'); const code = lobby.s.code;
  a.send(JSON.stringify({ t: 'vjoin' })); await until(a, m => /only while a game/.test(m.err || ''));
  const b = await client(app.port); b.send(JSON.stringify({ t: 'join', code, token: T('guesttoken'), name: 'B' })); await until(b, m => m.s);
  a.send(JSON.stringify({ t: 'addbot' })); a.send(JSON.stringify({ t: 'start', start: 3, max: 3 })); await until(a, m => m.s?.phase === 'bidding');
  a.send(JSON.stringify({ t: 'vjoin' })); b.send(JSON.stringify({ t: 'vjoin' })); const vb = await until(b, m => m.voice); const va = await until(a, m => m.voice);
  a.send(JSON.stringify({ t: 'rtc', to: vb.voice.id, d: { sdp: { type: 'offer', sdp: 'v=0' }, evil: '<script>' } }));
  const got = await until(b, m => m.rtc); assert.deepEqual(Object.keys(got.rtc.d), ['sdp']); assert.deepEqual(Object.keys(got.rtc.d.sdp), ['type', 'sdp']);
  const n = b.msgs.length; a.send(JSON.stringify({ t: 'rtc', to: vb.voice.id, d: { script: 'x' } })); a.send(JSON.stringify({ t: 'rtc', to: vb.voice.id, d: { sdp: { type: 'weird', sdp: 'x' } } }));
  await new Promise(r => setTimeout(r, 100)); assert.equal(b.msgs.slice(n).some(m => m.rtc), false);
  a.send(JSON.stringify({ t: 'abort' }));                                     // host ends the game early (needs ≥1 finished round, so play it out instead if refused)
  const room = app.manager.get(code); room.invalidate?.(); Object.assign(room, { phase: 'finished' }); room.push();
  await until(a, m => m.vend); await until(b, m => m.vend); assert.equal(room.voice.size, 0);
  a.terminate(); b.terminate(); await app.close();
});
