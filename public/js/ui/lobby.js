import { $, esc } from '../dom.js';
import { st } from '../store.js';
import { AVATARS, MAX_PLAYERS, MIN_PLAYERS, DECK_SIZE } from '../../shared/constants.js';
import { decksFor, maxCardsFor } from '../../shared/rules.js';
import { geo, placeTbl } from '../geometry.js';
import { send } from '../net.js';

export const inviteLink = () => `${location.origin}/?room=${st.S.code}`;

/** Live "decks needed" line under the start / max card inputs. */
export function updateDeckInfo() {
  const n = st.S ? st.S.players.length : MIN_PLAYERS, cap = maxCardsFor(n);
  $('oMax').max = $('oStart').max = cap;
  const mx = Math.min(cap, Math.max(1, +$('oMax').value || 1)), s = Math.min(cap, Math.max(1, +$('oStart').value || 1));
  const dk = decksFor(n, Math.max(mx, s));
  $('deckinfo').textContent = `${n}/${MAX_PLAYERS} players · ${dk} deck${dk > 1 ? 's' : ''} (${DECK_SIZE * dk} cards) · up to ${cap} cards each`;
}

export function renderLobby(showLobby) {
  const S = st.S; showLobby();
  const n = S.players.length, T = Math.max(6, Math.min(MAX_PLAYERS, n + 1)), box = $('lt'), small = innerWidth < 820;
  box.querySelectorAll('.ls').forEach(e => e.remove()); $('lcode').textContent = S.code; $('lcode2').textContent = S.code;
  const want = small ? (T > 14 ? 560 : T > 10 ? 500 : T > 8 ? 470 : T > 6 ? 430 : 370) : (T > 14 ? 660 : T > 10 ? 600 : T > 8 ? 560 : T > 6 ? 510 : 470);
  box.style.height = (small ? want : Math.max(340, Math.min(want, innerHeight - 130))) + 'px';   // no page scrolling on desktop
  st.LGEO = geo(box, T, { w: T > 14 ? 52 : T > 10 ? 58 : T > 8 ? 66 : 78, h: T > 14 ? 66 : T > 10 ? 74 : T > 8 ? 82 : 92 }); placeTbl(box, st.LGEO);
  const lc = box.querySelector('.ltc'); if (lc) { lc.style.left = st.LGEO.cx + 'px'; lc.style.top = st.LGEO.cy + 'px'; }
  for (let k = 0; k < T; k++) {
    const idx = (S.me + k) % n, p = k < n ? S.players[idx] : null, e = document.createElement('div');
    e.className = 'ls' + (T > 10 ? ' xs' : ''); e.dataset.p = idx; e.style.left = st.LGEO.pts[k][0] + 'px'; e.style.top = st.LGEO.pts[k][1] + 'px';
    if (p) e.innerHTML = `<div class="av ${p.on ? '' : 'off'}">${AVATARS[p.av]}${S.host && p.bot ? `<b class="rm" data-i="${idx}">✕</b>` : ''}</div><div class="nm">${idx === S.me ? 'You' : esc(p.name)}</div>${p.bot ? '<div class="tagx">BOT</div>' : ''}`;
    else { e.innerHTML = `<div class="av empty">${S.host ? '＋' : ''}</div><div class="nm mut">${S.host ? 'Add bot' : 'Empty'}</div>`; if (S.host) e.onclick = () => send({ t: 'addbot' }); }
    box.appendChild(e);
  }
  box.querySelectorAll('.rm').forEach(b => { b.onclick = ev => { ev.stopPropagation(); send({ t: 'rmbot', i: +b.dataset.i }); }; });
  if (st.qrFor !== S.code && window.QRCode) { $('qr').innerHTML = ''; new window.QRCode($('qr'), { text: inviteLink(), width: 140, height: 140, colorDark: '#2b0a1c', colorLight: '#ffffff' }); st.qrFor = S.code; }
  updateDeckInfo();
  $('hostOpts').hidden = !S.host; $('wait').hidden = S.host; $('start').hidden = !S.host; $('start').disabled = n < MIN_PLAYERS;
  $('start').textContent = n < MIN_PLAYERS ? `Need ${MIN_PLAYERS - n} more — tap a ＋ seat to add bots` : 'Start game ▶';
}
