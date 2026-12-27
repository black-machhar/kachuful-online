import { $, vib } from '../dom.js';
import { st } from '../store.js';
import { send } from '../net.js';
import { hdr, strip, seats, renderTrick, collect } from './table.js';
import { paintAct, renderHand } from './hand.js';
import { dealAnim } from './deal.js';
import { renderLobby } from './lobby.js';
import { overlay } from './overlays.js';
import { hideTray } from './chat.js';
import { renderRejoin } from './home.js';
import { sync as voiceSync, reset as voiceReset } from '../voice.js';

export const view = v => { ['home', 'lobby', 'game'].forEach(x => { $(x).hidden = x !== v; }); document.body.classList.toggle('bgimg', v !== 'home'); if (v === 'home') renderRejoin(); };

/** Called for every state push from the server. */
export function handle(S) {
  localStorage.kroom = S.code; voiceSync(S);
  if (st.S && st.S.code === S.code && S.seq !== undefined && st.S.seq === S.seq) return;   // periodic re-sync of a state we already show
  st.S = S;
  if (st.lastDeal === null) { st.lastDeal = S.dealId; st.lastPhase = S.phase; }
  if (st.prev && st.prev.round === S.round && S.phase !== 'lobby') S.players.forEach((p, i) => { if (p.won > st.prev.won[i]) st.flash[i] = { t: 'cheer', until: Date.now() + 1700 }; });
  st.prev = { round: S.round, won: S.players.map(p => p.won) };
  if (S.phase !== st.lastPhase) { if (['roundEnd', 'finished', 'bidding'].includes(S.phase)) st.panel = null; st.lastPhase = S.phase; }
  if (st.anim) return;
  if (S.phase === 'bidding' && S.dealId !== st.lastDeal) { st.lastDeal = S.dealId; st.sel = null; st.seen.clear(); return dealAnim(() => view('game')).then(render); }
  render();
}

export function render() {
  const S = st.S;
  if (S.phase === 'lobby') { renderLobby(() => view('lobby')); overlay(); return; }
  view('game'); hdr(); strip(); seats(); renderTrick();
  const mine = S.turn === S.me && (S.phase === 'bidding' || S.phase === 'playing'), cur = S.turn >= 0 ? S.players[S.turn] : null;
  if (!(S.phase === 'playing' && S.turn === S.me)) st.sel = null;
  $('msg').className = mine ? 'turn' : ''; if (mine && !st.wasMine) vib(70); st.wasMine = mine;
  $('msg').textContent = S.msg || (mine ? (S.phase === 'bidding' ? 'Your turn — place your bid' : 'Your turn — play a card') : cur ? `${cur.name} is ${S.phase === 'bidding' ? 'bidding' : 'thinking'}…` : '');
  $('lastb').hidden = !S.lastTrick; paintAct(); renderHand(); overlay(); collect();
  if (Object.values(st.flash).some(f => f.until > Date.now())) setTimeout(() => { if (st.S && !st.anim && st.S.phase !== 'lobby') seats(); }, 1750);
}

/** Re-layout after a resize / rotation. */
export function relayout() {
  if (!st.S || st.anim) return;
  if (!$('game').hidden && st.S.phase !== 'lobby') { seats(); renderTrick(); } else if (!$('lobby').hidden) renderLobby(() => view('lobby'));
}

export function leave() {
  const S = st.S;
  if (S && ['bidding', 'playing', 'trickEnd'].includes(S.phase) && !confirm('Leave the table? A bot will take your seat.')) return;
  voiceReset(); send({ t: 'leave' }); localStorage.removeItem('kroom'); st.S = null; st.panel = null; st.ovKey = ''; st.lastDeal = null;
  $('ov').hidden = true; hideTray(); history.replaceState(null, '', '/'); view('home');
}
