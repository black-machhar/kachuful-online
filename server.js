// Kachuful online — authoritative server: shuffle, deal, rules, bots and scoring all live here.
// Scores stay hidden from clients until the game finishes.
const http = require('http'), fs = require('fs'), path = require('path'), { WebSocketServer } = require('ws');
const PUB = path.join(__dirname, 'public'), PORT = process.env.PORT || 3000;
const MIME = { '.html': 'text/html', '.png': 'image/png', '.webp': 'image/webp', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/score') { r.writeHead(301, { Location: '/score/' }); return r.end(); }
  if (u.endsWith('/')) u += 'index.html';
  const f = path.join(PUB, u);
  if (!f.startsWith(PUB)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end('Not found'); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
const wss = new WebSocketServer({ server: srv }), rooms = {};
const BOT_NAMES = ['Ace', 'Raja', 'Rani', 'Jack', 'Joker', 'Teka', 'Gulam', 'Spade', 'Queen', 'King'];
const send = (w, o) => w && w.readyState === 1 && w.send(JSON.stringify(o));
const suit = c => (c / 13) | 0, rank = c => c % 13;
const clamp = (v, a, b) => Math.max(a, Math.min(b, parseInt(v) || a));
const roomCode = () => { let c; do c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[(Math.random() * 24) | 0]).join(''); while (rooms[c]); return c; };
const humans = r => r.players.filter(q => !q.bot);
const bcast = (r, o) => r.players.forEach(p => send(p.ws, o));
const reindex = r => r.players.forEach((q, i) => q.id = i);

function legal(r, p) {
  if (r.phase !== 'playing' || r.turn !== p.id) return [];
  if (r.lead != null) { const f = p.hand.filter(c => suit(c) === r.lead); if (f.length) return f; }
  return p.hand;
}
function view(r, p) {
  const fin = r.phase === 'finished';
  const others = r.players.reduce((s, q) => s + (q.id !== p.id && q.bid != null ? q.bid : 0), 0);
  return { code: r.code, phase: r.phase, me: p.id, host: r.host === p.token, round: r.round, cards: r.cards, trump: r.trump, dealer: r.dealer,
    turn: r.turn, trick: r.trick, trickNo: r.trickNo, winner: r.winner, dealId: r.dealId, msg: r.msg, hand: p.hand, legal: legal(r, p), start: r.start, max: r.max,
    history: fin ? r.history : [], early: !!r.early, decks: r.decks, lastTrick: r.lastTrick || null,
    forbid: r.phase === 'bidding' && r.turn === p.id && p.id === r.dealer ? r.cards - others : -1,
    players: r.players.map(q => ({ name: q.name, av: q.av, bot: q.bot, bid: q.bid, won: q.won, n: q.hand.length, on: q.bot || !!q.ws, ready: !!q.bot || !!q.ready, total: fin ? q.total : null })) };
}
function push(r) { r.players.forEach(p => send(p.ws, { s: view(r, p) })); think(r); }

/* ---------- bots (also cover players who are offline on their turn) ---------- */
const val = (r, c) => (suit(c) === r.trump ? 100 : 0) + rank(c);
function think(r) {
  if (r.phase !== 'bidding' && r.phase !== 'playing') return;
  const p = r.players[r.turn]; if (!p) return;
  const wait = p.bot ? 900 + Math.random() * 900 : p.ws ? 0 : 12000; if (!wait) return;
  const g = r.gen, t = r.turn, ph = r.phase, tn = r.trick.length, rd = r.round;
  setTimeout(() => {
    if (r.gen !== g || r.turn !== t || r.phase !== ph || r.round !== rd || r.trick.length !== tn || (!p.bot && p.ws)) return;
    botAct(r, p);
  }, wait + Math.max(0, (r.hold || 0) - Date.now()));
}
function botAct(r, p) {
  if (r.phase === 'bidding') {
    let e = 0;
    p.hand.forEach(c => { const k = rank(c); e += suit(c) === r.trump ? (k >= 11 ? 1 : k >= 8 ? .6 : .3) : (k === 12 ? .85 : k === 11 ? .45 : k === 10 ? .2 : 0); });
    let v = Math.max(0, Math.min(r.cards, Math.round(e * (.85 + Math.random() * .3))));
    if (v === view(r, p).forbid) v = v + 1 <= r.cards ? v + 1 : v - 1;
    return bid(r, p, v);
  }
  const L = legal(r, p), need = p.bid - p.won > 0;
  let w = null; for (const t of r.trick) if (!w || (suit(t.c) === suit(w.c) ? rank(t.c) >= rank(w.c) : suit(t.c) === r.trump)) w = t;
  const beats = c => w && (suit(c) === suit(w.c) ? rank(c) >= rank(w.c) : suit(c) === r.trump);
  const asc = [...L].sort((a, b) => val(r, a) - val(r, b)); let pick;
  if (!w) pick = need ? asc[asc.length - 1] : asc[0];
  else if (need) { const win = asc.filter(beats); pick = win.length ? win[0] : asc[0]; }
  else { const safe = asc.filter(c => !beats(c)); pick = safe.length ? safe[safe.length - 1] : asc[0]; }
  play(r, p, pick);
}

/* ---------- game flow ---------- */
function startRound(r) {
  const n = r.players.length;
  if (r.round === 0) { r.cards = r.start; r.dir = r.start >= r.max ? -1 : 1; r.dealer = n - 1; r.last = r.dir === -1 && r.cards <= 1; }
  else { r.cards += r.dir; r.last = r.dir === -1 && r.cards <= 1; /* last = the 1-card round on the way down */ if (r.dir === 1 && r.cards >= r.max) r.dir = -1; else if (r.dir === -1 && r.cards <= 1) r.dir = 1; r.dealer = (r.dealer + 1) % n; }
  r.round++; r.trump = (r.round - 1) % 4;
  const D = 52 * (r.decks || 1), d = [...Array(D).keys()].map(x => x % 52); // 6+ players use two decks (duplicates: first card played wins)
  for (let i = D - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; }
  r.players.forEach(p => { p.hand = d.splice(0, r.cards).sort((a, b) => suit(a) - suit(b) || rank(b) - rank(a)); p.bid = null; p.won = 0; p.ready = false; });
  r.lastTrick = null;
  Object.assign(r, { phase: 'bidding', turn: (r.dealer + 1) % n, trick: [], lead: null, trickNo: 0, winner: -1, msg: '' });
  r.dealId++; r.hold = Date.now() + r.cards * n * 60 + 2600; push(r); // hold: bots wait for the deal animation
}
function endRound(r) {
  const pts = r.players.map(p => p.bid === p.won ? p.bid + 10 : p.bid === 0 ? -p.won : -p.bid);
  r.players.forEach((p, i) => p.total += pts[i]); r.history.push(pts); r.turn = -1;
  if (r.last) { r.phase = 'finished'; return push(r); }
  r.phase = 'roundEnd'; push(r);
  const g = r.gen; setTimeout(() => r.gen === g && r.phase === 'roundEnd' && startRound(r), 3200);
}
function play(r, p, c) {
  if (!legal(r, p).includes(c)) return 'That card is not allowed';
  const n = r.players.length;
  p.hand.splice(p.hand.indexOf(c), 1); r.trick.push({ p: p.id, c }); if (r.trick.length === 1) r.lead = suit(c);
  if (r.trick.length < n) { r.turn = (r.turn + 1) % n; return push(r); }
  let w = r.trick[0]; // >= : with 2 decks an identical card played later beats the earlier one
  for (const t of r.trick.slice(1)) { const a = suit(t.c), b = suit(w.c); if (a === b ? rank(t.c) >= rank(w.c) : a === r.trump) w = t; }
  r.lastTrick = { trick: r.trick.map(t => ({ ...t })), winner: w.p };
  if (r.players[w.p].bot && Math.random() < .4) bcast(r, { react: { from: w.p, e: ['😎', '🔥', '😏', '💪'][(Math.random() * 4) | 0] } });
  r.players[w.p].won++; r.phase = 'trickEnd'; r.turn = -1; r.winner = w.p; r.msg = `${r.players[w.p].name} takes the trick`; push(r);
  const g = r.gen;
  setTimeout(() => {
    if (r.gen !== g) return;
    Object.assign(r, { trick: [], lead: null, winner: -1, msg: '' }); r.trickNo++;
    if (!r.players[0].hand.length) endRound(r); else { r.phase = 'playing'; r.turn = w.p; push(r); }
  }, 1800);
}
function bid(r, p, v) {
  v = parseInt(v);
  if (r.phase !== 'bidding' || r.turn !== p.id) return 'Not your turn to bid';
  if (!(v >= 0 && v <= r.cards)) return 'Invalid bid';
  if (p.id === r.dealer && v === view(r, p).forbid) return `Last bidder can't bid ${v}`;
  p.bid = v; r.turn = (r.turn + 1) % r.players.length;
  if (r.players.every(q => q.bid != null)) { r.phase = 'playing'; r.turn = (r.dealer + 1) % r.players.length; }
  push(r);
}
function resetToLobby(r) {
  Object.assign(r, { early: false, phase: 'lobby', round: 0, history: [], trick: [], turn: -1, winner: -1, msg: '', gen: r.gen + 1 });
  r.players.forEach(q => { q.total = 0; q.hand = []; q.bid = null; q.won = 0; q.ready = false; }); push(r);
}

wss.on('connection', ws => {
  let r = null, p = null;
  const err = (m, drop) => send(ws, { err: m, drop });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'create' || m.t === 'join') {
      const name = String(m.name || '').trim().slice(0, 14) || 'Player', token = String(m.token || '').slice(0, 40);
      if (m.t === 'create') { const c = roomCode(); r = rooms[c] = { code: c, host: token, players: [], phase: 'lobby', round: 0, cards: 0, start: 1, max: 7, history: [], dealId: 0, trick: [], turn: -1, winner: -1, dealer: -1, trump: 0, trickNo: 0, gen: 0 }; }
      else { r = rooms[String(m.code || '').toUpperCase()]; if (!r) return err('Room not found', m.re); }
      p = r.players.find(q => q.token === token && !q.bot);
      if (p) { if (p.ws && p.ws !== ws) p.ws.close(); p.ws = ws; }
      else {
        if (r.phase !== 'lobby') return err('Game already started');
        if (r.players.length >= 10) return err('Room is full');
        p = { id: r.players.length, token, name, ws, av: r.players.length % 10, hand: [], bid: null, won: 0, total: 0 }; r.players.push(p);
      }
      return push(r);
    }
    if (!r || !p) return;
    const host = r.host === p.token;
    if (m.t === 'start' && host && r.phase === 'lobby') {
      const n = r.players.length; if (n < 3) return err('Need at least 3 players (add bots!)');
      r.decks = n >= 6 ? 2 : 1; const cap = Math.floor(52 * r.decks / n); r.max = clamp(m.max, 1, cap); r.start = clamp(m.start, 1, cap); startRound(r);
    } else if (m.t === 'addbot' && host && r.phase === 'lobby' && r.players.length < 10) {
      const nm = BOT_NAMES.find(x => !r.players.some(q => q.name === 'Bot ' + x)) || 'X';
      r.players.push({ id: r.players.length, token: 'bot' + Math.random(), name: 'Bot ' + nm, bot: true, av: r.players.length % 10, hand: [], bid: null, won: 0, total: 0 }); push(r);
    } else if (m.t === 'rmbot' && host && r.phase === 'lobby') {
      const q = r.players[m.i]; if (q && q.bot) { r.players.splice(m.i, 1); reindex(r); push(r); }
    } else if (m.t === 'bid') { const e = bid(r, p, m.v); if (e) err(e); }
    else if (m.t === 'play') { const e = play(r, p, +m.c); if (e) err(e); }
    else if (m.t === 'abort' && host && r.phase !== 'lobby' && r.phase !== 'finished') {
      // ending early: if any round was scored, show the final results; otherwise just go back to the lobby
      if (r.history.length) { r.gen++; r.early = true; r.phase = 'finished'; r.turn = -1; r.trick = []; r.winner = -1; r.msg = ''; push(r); } else resetToLobby(r);
    }
    else if (m.t === 'ready' && r.phase === 'finished') { // rematch voting: starts when every human is ready
      p.ready = !p.ready;
      if (humans(r).every(q => q.ready)) { r.players.forEach(q => { q.total = 0; q.ready = false; }); Object.assign(r, { early: false, round: 0, history: [], gen: r.gen + 1 }); startRound(r); } else push(r);
    } else if (m.t === 'react' && Date.now() - (p.lr || 0) > 600) { p.lr = Date.now(); bcast(r, { react: { from: p.id, e: String(m.e || '').slice(0, 40) } }); }
    else if (m.t === 'leave') {
      const me = p; p = null; const rr = r; r = null; me.ws = null;
      if (rr.phase === 'lobby') { rr.players.splice(rr.players.indexOf(me), 1); reindex(rr); } else { me.bot = true; me.token = 'left' + Math.random(); }
      const h = humans(rr); if (!h.length) { rr.gen++; delete rooms[rr.code]; return; }
      if (rr.host === me.token || !rr.players.some(q => q.token === rr.host)) rr.host = h[0].token;
      push(rr);
    }
  });
  ws.on('close', () => {
    if (!r || !p) return; if (p.ws === ws) p.ws = null; push(r);
    const rr = r; if (humans(rr).every(q => !q.ws)) setTimeout(() => humans(rr).every(q => !q.ws) && (rr.gen++, delete rooms[rr.code]), 30 * 60 * 1000);
  });
});
srv.listen(PORT, () => console.log(`Kachuful online running → http://localhost:${PORT}`));
