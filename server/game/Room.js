import { MIN_PLAYERS, MAX_PLAYERS, MAX_VOICE, AVATARS, BOT_NAMES } from '../../public/shared/constants.js';
import { buildShoe, shuffle, sortHand } from '../../public/shared/cards.js';
import { decksFor, maxCardsFor, firstRound, nextRound, trumpOf, forbiddenBid, pointsFor, trickWinner, legalCards } from '../../public/shared/rules.js';
import * as defaultBot from './Bot.js';
import { viewFor } from './view.js';
import { config } from '../config.js';

const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || lo));
// everything needed to rebuild a table after a restart (no sockets, no timers)
const SAVED = ['code', 'host', 'phase', 'round', 'cards', 'start', 'max', 'decks', 'dir', 'last', 'dealer', 'trump', 'turn', 'trick', 'lead', 'trickNo', 'winner', 'lastTrick', 'history', 'early', 'dealId', 'msg', 'seq', 'seen'];

/**
 * One table. Pure game state machine: it never touches sockets directly, only `player.conn`
 * objects that expose `send(obj)` and `close()`. That keeps it unit-testable and serialisable.
 * phases: lobby → bidding → playing ⇄ trickEnd → roundEnd → … → finished
 */
export class Room {
  constructor(code, hostToken, { timers = config.timers, rng = Math.random, onChange = null, bot = defaultBot } = {}) {
    Object.assign(this, { code, host: hostToken, timers, rng, onChange, bot });
    this.voice = new Set(); this.vseq = 0; this.players = []; this.phase = 'lobby'; this.gen = 0; this.pending = new Set(); this.touched = Date.now(); this.seq = 0;
    this.round = 0; this.cards = 0; this.start = 1; this.max = 7; this.decks = 1; this.dir = 1; this.last = false;
    this.dealer = -1; this.trump = 0; this.turn = -1; this.trick = []; this.lead = null; this.trickNo = 0;
    this.winner = -1; this.lastTrick = null; this.history = []; this.early = false; this.dealId = 0; this.msg = ''; this.hold = 0;
    this.seen = new Array(52).fill(0);   // how many copies of each card were played this round (bots count cards)
  }

  /* ----- persistence ----- */
  snapshot() {
    const o = { v: 1, savedAt: Date.now() }; for (const k of SAVED) o[k] = this[k];
    o.players = this.players.map(p => ({ id: p.id, token: p.token, name: p.name, bot: p.bot, av: p.av, hand: p.hand, bid: p.bid, won: p.won, total: p.total, ready: p.ready }));
    return JSON.parse(JSON.stringify(o));
  }
  static restore(snap, opts = {}) {
    const r = new Room(snap.code, snap.host, opts);
    for (const k of SAVED) if (snap[k] !== undefined) r[k] = snap[k];
    r.players = snap.players.map(p => ({ ...p, conn: null, lastReact: 0 }));
    return r;
  }
  /** After a restore: restart whatever timer the table was waiting on. */
  resume() {
    if (this.phase === 'trickEnd') this.later(this.timers.trickPauseMs, () => this.afterTrick());
    else if (this.phase === 'roundEnd') this.later(this.timers.roundPauseMs, () => { if (this.phase === 'roundEnd') this.startRound(); });
    else this.think();
  }

  /* ----- helpers ----- */
  get humans() { return this.players.filter(p => !p.bot); }
  get connected() { return this.humans.some(p => p.conn); }
  get inProgress() { return this.phase !== 'lobby' && this.phase !== 'finished'; }
  isHost(token) { return token === this.host; }
  forbidFor(p) { return forbiddenBid(this.cards, this.players.reduce((s, q) => s + (q.id !== p.id && q.bid != null ? q.bid : 0), 0)); }
  later(ms, fn) { const t = setTimeout(() => { this.pending.delete(t); fn(); }, ms); this.pending.add(t); }
  invalidate() { this.gen++; for (const t of this.pending) clearTimeout(t); this.pending.clear(); }
  dispose() { this.invalidate(); }
  broadcast(o) { for (const p of this.players) p.conn?.send(o); }
  /** Every state change goes through here: bump the version, tell everyone, schedule bots, notify the store. */
  /** Voice lives and dies with the game: the moment it is over (or back in the lobby) every mic is switched off. */
  endVoice() { if (!this.voice.size) return; for (const p of this.voice) p.conn?.send({ vend: true }); this.voice.clear(); }
  push() {
    if (!this.inProgress) this.endVoice();
    this.touched = Date.now(); this.seq++;
    for (const p of this.players) p.conn?.send({ s: viewFor(this, p) });
    this.think(); this.onChange?.(this);
  }
  /** Same state again (no version bump) — lets a client that missed something catch up. */
  resync() { for (const p of this.players) p.conn?.send({ s: viewFor(this, p) }); }
  reindex() { this.players.forEach((q, i) => { q.id = i; }); }
  newPlayer({ token, name, conn = null, bot = false }) {
    const id = this.players.length;
    return { id, token, name, bot, conn, av: id % AVATARS.length, hand: [], bid: null, won: 0, total: 0, ready: false, lastReact: 0 };
  }

  /* ----- lobby ----- */
  join(token, name, conn) {
    let p = this.players.find(q => q.token === token && !q.bot);
    if (p) { if (p.conn && p.conn !== conn) p.conn.close(); p.conn = conn; return { player: p }; }   // rejoin at any time, even mid-game
    if (this.phase !== 'lobby') return { err: 'Game already started' };
    if (this.players.length >= MAX_PLAYERS) return { err: 'Room is full' };
    p = this.newPlayer({ token, name, conn }); this.players.push(p);
    return { player: p };
  }
  addBot(token) {
    if (!this.isHost(token) || this.phase !== 'lobby') return 'Not allowed';
    if (this.players.length >= MAX_PLAYERS) return `Room is full (${MAX_PLAYERS} players max)`;
    const nm = BOT_NAMES.find(x => !this.players.some(q => q.name === 'Bot ' + x)) || 'X' + this.players.length;
    this.players.push(this.newPlayer({ token: 'bot-' + this.rng(), name: 'Bot ' + nm, bot: true }));
    this.push(); return null;
  }
  removeBot(token, i) {
    const q = this.players[i];
    if (!this.isHost(token) || this.phase !== 'lobby' || !q?.bot) return 'Not allowed';
    this.players.splice(i, 1); this.reindex(); this.push(); return null;
  }
  /** Explicit "leave table". Returns true when no humans are left (caller deletes the room). */
  leave(p) {
    this.voiceLeave(p, false); p.conn = null;
    if (this.phase === 'lobby') { this.players.splice(this.players.indexOf(p), 1); this.reindex(); }
    else { p.bot = true; p.token = 'left-' + this.rng(); }
    const h = this.humans;
    if (!h.length) return true;
    if (!this.players.some(q => q.token === this.host)) this.host = h[0].token;
    this.push(); return false;
  }
  /** A dropped connection is NOT leaving: the seat (and host role) stay reserved for the same token. */
  disconnect(p, conn) { if (p.conn === conn) { p.conn = null; this.voiceLeave(p, false); this.push(); } }

  /* ---- push-to-talk voice: the server only keeps the roster and relays WebRTC signalling; audio flows peer-to-peer ---- */
  voiceJoin(p) {
    if (p.bot) return 'Bots cannot talk';
    if (!this.inProgress) return 'Voice chat is available only while a game is running';
    if (this.voice.has(p)) return null;
    if (this.voice.size >= MAX_VOICE) return `Voice chat is full (${MAX_VOICE} players max)`;
    p.vid = ++this.vseq; const peers = [...this.voice].map(q => q.vid); this.voice.add(p);
    p.conn?.send({ voice: { id: p.vid, peers } }); this.push(); return null;
  }
  voiceLeave(p, push = true) {
    if (!this.voice.delete(p)) return;
    this.broadcast({ vleft: p.vid }); if (push) this.push();
  }
  voiceRelay(p, to, d) {
    if (!this.voice.has(p)) return;
    const q = [...this.voice].find(x => x.vid === Number(to)); if (q && q !== p) q.conn?.send({ rtc: { from: p.vid, d } });
  }

  /* ----- game start ----- */
  startGame(token, { start, max } = {}) {
    if (!this.isHost(token) || this.phase !== 'lobby') return 'Not allowed';
    const n = this.players.length;
    if (n < MIN_PLAYERS) return `Need at least ${MIN_PLAYERS} players (add bots!)`;
    const cap = maxCardsFor(n);
    this.max = clampInt(max, 1, cap); this.start = clampInt(start, 1, cap);
    this.decks = decksFor(n, Math.max(this.max, this.start));
    this.round = 0; this.history = []; this.early = false;
    this.startRound(); return null;
  }
  startRound() {
    const n = this.players.length;
    if (this.round === 0) { Object.assign(this, firstRound(this.start, this.max)); this.dealer = n - 1; }
    else { Object.assign(this, nextRound({ cards: this.cards, dir: this.dir }, this.max)); this.dealer = (this.dealer + 1) % n; }
    this.round++; this.trump = trumpOf(this.round); this.seen.fill(0);
    const shoe = shuffle(buildShoe(this.decks), this.rng);
    for (const p of this.players) { p.hand = sortHand(shoe.splice(0, this.cards)); p.bid = null; p.won = 0; p.ready = false; }
    Object.assign(this, { phase: 'bidding', turn: (this.dealer + 1) % n, trick: [], lead: null, trickNo: 0, winner: -1, msg: '', lastTrick: null });
    this.dealId++;
    this.hold = Date.now() + this.cards * n * this.timers.dealPerCardMs + this.timers.dealBaseMs; // bots wait for the deal animation
    this.push();
  }

  /* ----- bidding & play ----- */
  bid(p, v) {
    v = Number(v);
    if (this.phase !== 'bidding' || this.turn !== p.id) return 'Not your turn to bid';
    if (!Number.isInteger(v) || v < 0 || v > this.cards) return 'Invalid bid';
    if (p.id === this.dealer && v === this.forbidFor(p)) return `Last bidder can't bid ${v}`;
    p.bid = v; this.turn = (this.turn + 1) % this.players.length;
    if (this.players.every(q => q.bid != null)) { this.phase = 'playing'; this.turn = (this.dealer + 1) % this.players.length; }
    this.push(); return null;
  }
  play(p, c) {
    if (this.phase !== 'playing' || this.turn !== p.id) return 'Not your turn';
    if (!legalCards(p.hand, this.lead).includes(c)) return 'That card is not allowed';
    p.hand.splice(p.hand.indexOf(c), 1); this.trick.push({ p: p.id, c }); this.seen[c]++;
    if (this.trick.length === 1) this.lead = Math.floor(c / 13);
    if (this.trick.length < this.players.length) { this.turn = (this.turn + 1) % this.players.length; this.push(); return null; }
    this.resolveTrick(); return null;
  }
  resolveTrick() {
    const w = trickWinner(this.trick, this.trump), winner = this.players[w.p];
    this.lastTrick = { trick: this.trick.map(t => ({ ...t })), winner: w.p };
    if (winner.bot && this.rng() < .4) this.broadcast({ react: { from: w.p, e: ['😎', '🔥', '😏', '💪'][Math.floor(this.rng() * 4)] } });
    winner.won++; this.phase = 'trickEnd'; this.turn = -1; this.winner = w.p; this.msg = `${winner.name} takes the trick`; this.push();
    // everyone gets time to SEE the last card; after the final trick of a round the pause is longer
    const finalTrick = this.players.every(q => !q.hand.length);
    this.later(this.timers.trickPauseMs + (finalTrick ? this.timers.lastTrickExtraMs : 0), () => this.afterTrick());
  }
  afterTrick() {
    const next = this.winner;
    Object.assign(this, { trick: [], lead: null, winner: -1, msg: '' }); this.trickNo++;
    if (this.players.every(q => !q.hand.length)) this.endRound();
    else { this.phase = 'playing'; this.turn = next; this.push(); }
  }
  endRound() {
    const pts = this.players.map(p => pointsFor(p.bid, p.won));
    this.players.forEach((p, i) => { p.total += pts[i]; }); this.history.push(pts); this.turn = -1;
    if (this.last) { this.phase = 'finished'; return this.push(); }
    this.phase = 'roundEnd'; this.push();
    this.later(this.timers.roundPauseMs, () => { if (this.phase === 'roundEnd') this.startRound(); });
  }

  /* ----- bots / offline players ----- */
  think() {
    if (this.phase !== 'bidding' && this.phase !== 'playing') return;
    const p = this.players[this.turn]; if (!p) return;
    const [a, b] = this.timers.botMs, wait = p.bot ? a + this.rng() * (b - a) : p.conn ? 0 : this.timers.offlineMs;
    if (!wait) return;
    const t = this.turn, ph = this.phase, tn = this.trick.length, rd = this.round;
    this.later(wait + Math.max(0, this.hold - Date.now()), () => {
      if (this.turn !== t || this.phase !== ph || this.round !== rd || this.trick.length !== tn || (!p.bot && p.conn)) return;
      const ai = p.ai || this.bot;
      if (ph === 'bidding') this.bid(p, ai.botBid(this, p)); else this.play(p, ai.botPlay(this, p));
    });
  }

  /* ----- end of game ----- */
  abort(token) {
    if (!this.isHost(token) || this.phase === 'lobby' || this.phase === 'finished') return 'Not allowed';
    if (this.history.length) { this.invalidate(); Object.assign(this, { early: true, phase: 'finished', turn: -1, trick: [], winner: -1, msg: '' }); this.push(); }
    else this.resetToLobby();
    return null;
  }
  resetToLobby() {
    this.invalidate();
    Object.assign(this, { early: false, phase: 'lobby', round: 0, history: [], trick: [], turn: -1, winner: -1, msg: '', lastTrick: null });
    for (const q of this.players) Object.assign(q, { total: 0, hand: [], bid: null, won: 0, ready: false });
    this.push();
  }
  toggleReady(p) {
    if (this.phase !== 'finished') return 'Not allowed';
    p.ready = !p.ready;
    if (this.humans.every(q => q.ready)) {            // rematch: same table, same settings
      this.invalidate();
      for (const q of this.players) { q.total = 0; q.ready = false; }
      Object.assign(this, { early: false, round: 0, history: [] });
      this.startRound();
    } else this.push();
    return null;
  }
  react(p, e) {
    const now = Date.now();
    if (now - p.lastReact < 600) return;
    p.lastReact = now; this.broadcast({ react: { from: p.id, e: String(e ?? '').slice(0, config.limits.reactLen) } });
  }
}
