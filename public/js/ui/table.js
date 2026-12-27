import { $, esc } from '../dom.js';
import { st } from '../store.js';
import { SUITS, TRUMP_NAMES, AVATARS } from '../../shared/constants.js';
import { suitOf } from '../../shared/cards.js';
import { geo, placeTbl, pos, rel, seatClass } from '../geometry.js';
import { cardEl } from '../cardview.js';
import { tick } from '../sound.js';
import { markTalk } from '../voice.js';

export const wonOf = p => st.S.phase === 'bidding' ? 0 : p.won;
export const cls = p => p.bid == null ? '' : wonOf(p) === p.bid ? 'ok' : wonOf(p) > p.bid ? 'no' : '';

export function hdr() {
  const S = st.S;
  $('rinfo').innerHTML = `Round ${S.round}<small>${S.cards} card${S.cards > 1 ? 's' : ''} each${S.decks > 1 ? ` · ${S.decks} decks` : ''}</small>`;
  $('trump').innerHTML = `<span class="tl">Trump</span> <b class="${S.trump % 2 ? 'r' : ''}">${SUITS[S.trump]}</b> ${TRUMP_NAMES[S.trump]}`;
}
export function strip() {
  const S = st.S, sum = S.players.reduce((s, p) => s + (p.bid ?? 0), 0), all = S.players.every(p => p.bid != null);
  $('strip').innerHTML = `<span class="pill2">Bids <b>${sum} / ${S.cards}</b>${all ? (sum > S.cards ? ` · over by ${sum - S.cards}` : ` · under by ${S.cards - sum}`) : ' · bidding…'}</span>` +
    `<span class="pill2">🃏 Dealer: <b>${esc(S.players[S.dealer].name)}</b></span>`;
}

/** Seats around the table. `counts` (optional) overrides the card counters during the deal animation. */
export function seats(counts) {
  const S = st.S, T = $('table'), n = S.players.length;
  document.querySelectorAll('.seat').forEach(e => e.remove());
  st.GEO = geo(T, n); placeTbl(T, st.GEO); st.GEO.pw = fitCards(); T.style.setProperty('--n', n);
  const sz = st.GEO.sz, cmp = n > 6, sc = seatClass(n);
  S.players.forEach((p, i) => {
    const r = rel(i), q = pos(r), e = document.createElement('div'), w = wonOf(p);
    const f = st.flash[i] && st.flash[i].until > Date.now() ? st.flash[i].t : '';
    e.className = `seat ${sc}` + (S.turn === i ? ' turn' : '') + (S.winner === i ? ' win' : '') + (p.on ? '' : ' off'); e.id = 'seat' + i;
    e.style.left = q.x + 'px'; e.style.top = q.y + 'px'; e.style.width = sz.w + 'px'; e.style.setProperty('--av', sz.av + 'px');
    const main = p.bid == null ? 'bidding…' : (cmp ? `${w}/${p.bid}` : `won ${w} of ${p.bid}`);
    e.innerHTML = `<div class="av ${f}">${AVATARS[p.av]}<span class="bb${p.bid == null ? ' none' : ''}">${p.bid == null ? '?' : p.bid}</span>${S.dealer === i ? '<i class="dl" title="Dealer">D</i>' : ''}${f ? `<span class="xp">${f === 'cheer' ? '🎉' : '😵'}</span>` : ''}</div>` +
      `<div class="nm">${i === S.me ? 'You' : esc(p.name)}</div><div class="st ${cls(p)}">${main}${r ? ` · 🂠<span class="cnt">${counts ? counts[i] : p.n}</span>` : ''}</div>`;
    e.dataset.vid = p.vid || 0;
    if (p.vid) e.querySelector('.av').insertAdjacentHTML('beforeend', `<i class="mic" data-x="pmute" data-v="${p.vid}">🎙</i>`);
    T.appendChild(e);
  });
  markTalk();
}

/* ---- each played card sits right next to its player, between the seat and the middle of the table ---- */
export function cardAt(q, pw) {
  const G = st.GEO, ph = pw * 1.42, sz = G.sz;
  let dx = G.cx - q.x, dy = G.cy - q.y; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
  const ax = Math.abs(dx) || 1e-6, ay = Math.abs(dy) || 1e-6;
  const d = Math.min(Math.min(sz.w / 2 / ax, sz.h / 2 / ay) + Math.min(pw / 2 / ax, ph / 2 / ay) + 2, len * .85);
  return { x: q.x + dx * d, y: q.y + dy * d };
}
/** Largest card width (<= nominal) at which no two players' cards overlap. */
export function fitCards() {
  const G = st.GEO, n = G.n; let pw = n <= 4 ? 66 : n <= 6 ? 56 : n <= 8 ? 48 : n <= 10 ? 42 : n <= 14 ? 34 : 28;
  const min = n > 12 ? 22 : 30;
  for (let it = 0; it < 16; it++) {
    const ps = G.pts.map((_, r) => cardAt(pos(r), pw)); let ok = true;
    for (let a = 0; a < ps.length && ok; a++) for (let b = a + 1; b < ps.length; b++)
      if (Math.abs(ps[a].x - ps[b].x) < pw + 3 && Math.abs(ps[a].y - ps[b].y) < pw * 1.42 + 3) { ok = false; break; }
    if (ok) break; pw = Math.max(min, pw * .9);
  }
  return pw;
}
const slotPos = t => { const q = pos(rel(t.p)), pw = st.GEO.pw, p = cardAt(q, pw); return { q, pw, ph: pw * 1.42, x: p.x, y: p.y }; };

export function renderTrick() {
  const S = st.S, G = st.GEO, C = $('center'), key = S.round + '-' + S.trickNo; C.innerHTML = '';
  $('lead').style.left = G.cx + 'px'; $('lead').style.top = G.cy + 'px';
  $('lead').innerHTML = S.trick.length && S.phase === 'playing' ? `Lead<br><span style="font-size:1.5rem;color:var(--tink2)">${SUITS[suitOf(S.trick[0].c)]}</span>` : '';
  if (S.phase === 'trickEnd' && st.collected.has(key)) return;
  S.trick.forEach((t, k) => {
    const { q, pw, ph, x, y } = slotPos(t), r = rel(t.p), rot = (k * 37 % 14) - 7, e = cardEl(t.c, true);
    e.className += ' tc' + (S.winner === t.p ? ' w' : '') + (k === S.trick.length - 1 ? ' last' : '');
    e.style.setProperty('--cw', pw + 'px'); e.style.setProperty('--ch', ph + 'px'); e.style.left = x + 'px'; e.style.top = y + 'px';
    const fin = `translate(-50%,-50%) rotate(${rot}deg)`; e.style.transform = fin;
    const sk = key + '-' + t.p;
    if (!st.seen.has(sk)) {
      st.seen.add(sk); tick(450 + r * 30);
      e.animate([{ transform: `translate(-50%,-50%) translate(${q.x - x}px,${q.y - y}px) rotate(${rot - 200}deg) scale(.45)`, opacity: .2 },
        { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(1.22)`, opacity: 1, offset: .72 }, { transform: fin }],
      { duration: 480, easing: 'cubic-bezier(.22,.8,.3,1)' });
    }
    C.appendChild(e);
  });
}
/** The trick winner sweeps the cards into their seat — but only after everybody had time to see the last card. */
export function collect() {
  const S = st.S; if (S.phase !== 'trickEnd' || S.winner < 0) return;
  const key = S.round + '-' + S.trickNo; if (st.armed.has(key)) return; st.armed.add(key);
  setTimeout(() => {
    const cur = st.S; if (!cur || cur.phase !== 'trickEnd' || cur.round + '-' + cur.trickNo !== key) return;
    st.collected.add(key);                                   // from now on a re-render shows the trick as already collected
    const w = $('seat' + cur.winner), c = $('center'); if (!w || !c) return;
    const wr = w.getBoundingClientRect(), wx = wr.left + wr.width / 2, wy = wr.top + wr.height / 2;
    [...c.children].forEach((e, i) => {
      const er = e.getBoundingClientRect(), dx = wx - (er.left + er.width / 2), dy = wy - (er.top + er.height / 2), from = e.style.transform;
      e.animate([{ transform: from, opacity: 1 }, { transform: `translate(${dx}px,${dy}px) ${from} scale(.3)`, opacity: 0 }],
        { duration: 520, delay: i * Math.min(40, 600 / Math.max(1, c.children.length)), easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
    });
    tick(380, .12);
  }, 1500);
}
