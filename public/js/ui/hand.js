import { $, toast, vib } from '../dom.js';
import { st } from '../store.js';
import { RANKS, SUITS } from '../../shared/constants.js';
import { suitOf, rankOf } from '../../shared/cards.js';
import { cardEl } from '../cardview.js';
import { send } from '../net.js';
import { tick } from '../sound.js';

const myTurnToPlay = () => st.S.phase === 'playing' && st.S.turn === st.S.me;

/** Bid buttons / Play button / hints under the table. */
export function paintAct() {
  const S = st.S, act = $('act'), mine = S.turn === S.me; act.innerHTML = '';
  if (S.phase === 'bidding' && mine) {
    act.innerHTML = '<div>How many tricks will you win?</div><div class="chips"></div>';
    for (let v = 0; v <= S.cards; v++) {
      const b = document.createElement('button'); b.className = 'chip'; b.textContent = v; b.disabled = v === S.forbid;
      b.title = v === S.forbid ? 'Total bids cannot equal the card count' : ''; b.onclick = () => { vib(20); send({ t: 'bid', v }); };
      act.lastChild.appendChild(b);
    }
  } else if (S.phase === 'playing' && mine) {
    if (st.sel != null) { const c = S.hand[st.sel]; act.innerHTML = `<button id="pb">Play ${RANKS[rankOf(c)]}${SUITS[suitOf(c)]} ▶</button>`; $('pb').onclick = playSel; }
    else act.textContent = 'Glowing cards are playable — tap one to raise it';
  } else if (S.phase === 'bidding') act.textContent = 'Waiting for everyone to bid…';
}
export function playSel() {
  if (st.sel == null) return;
  const c = st.S.hand[st.sel]; st.sel = null; send({ t: 'play', c }); tick(600); vib(25); paintHand();
}
function tapCard(i) {
  if (!myTurnToPlay()) return;
  if (!st.S.legal.includes(st.S.hand[i])) return toast('You must follow the lead suit');
  if (st.sel === i) return playSel();
  st.sel = i; tick(700, .03); vib(10); paintHand(); paintAct();
}
export const paintHand = () => [...$('hand').children].forEach((e, i) => e.classList.toggle('sel', st.sel === i));
export function renderHand(up = true) {
  const S = st.S, h = $('hand'); h.innerHTML = ''; h.oncontextmenu = e => e.preventDefault();
  const mine = myTurnToPlay();
  S.hand.forEach((c, i) => {
    const e = cardEl(c, up), ok = S.legal.includes(c);
    if (mine && ok) e.classList.add('can'); if (mine && !ok) e.classList.add('dim'); if (st.sel === i) e.classList.add('sel');
    e.onclick = () => tapCard(i); h.appendChild(e);
  });
}
