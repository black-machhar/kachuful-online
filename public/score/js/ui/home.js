import { $, esc } from '../../../js/dom.js';
import { MIN_PLAYERS, MAX_PLAYERS, DECK_SIZE } from '../../../shared/constants.js';
import { maxCardsFor, decksFor, cycleLength } from '../../../shared/rules.js';
import { ctx } from '../state.js';
import { loadAll, saveGame, removeGame } from '../storage.js';
import { newGame, totals } from '../model.js';
import { hideOv } from './dialogs.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || lo));

export function renderNames() {
  const box = $('names'), old = [...box.querySelectorAll('input')].map(i => i.value); box.innerHTML = '';
  for (let i = 0; i < ctx.np; i++) { const x = document.createElement('input'); x.maxLength = 14; x.placeholder = 'Player ' + (i + 1); x.value = old[i] || ''; box.appendChild(x); }
  $('pn').textContent = ctx.np; updateInfo();
}
/** Live deck / rounds info for the chosen player count and card range. */
export function updateInfo() {
  const n = ctx.np, cap = maxCardsFor(n); $('mc').max = $('sc').max = cap;
  const m = clamp($('mc').value, 1, cap), s = clamp($('sc').value, 1, cap), dk = decksFor(n, Math.max(m, s));
  $('deckinfo').textContent = `🂠 ${dk} deck${dk > 1 ? 's' : ''} (${DECK_SIZE * dk} cards)`;
  $('cycleinfo').textContent = `${cycleLength(s, m)} rounds · up to ${cap} cards each`;
}
export function showHome() {
  ctx.revealed = false; $('home').hidden = false; $('game').hidden = true; hideOv();
  const a = loadAll().sort((x, y) => y.updated - x.updated), act = a.find(g => !g.finished);
  $('resume').hidden = !act;
  if (act) { $('resume').innerHTML = `<div class="row" style="justify-content:space-between"><div><h3>Game in progress</h3><div class="mut" style="font-size:.82rem">Round ${act.round} · ${act.n} players</div></div><button id="rs">Resume ▶</button></div>`; $('rs').onclick = () => open(act.id); }
  $('hist').hidden = !a.length; $('hl').innerHTML = '';
  a.forEach(g => {
    const t = totals(g), m = Math.max(...t), d = document.createElement('div'); d.className = 'hitem';
    d.innerHTML = `<div><div class="mut" style="font-size:.72rem">${new Date(g.updated).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</div><b>${g.n} players</b> · ${g.finished ? '🏆 ' + esc(g.names[t.indexOf(m)]) + ' (' + m + ')' : '⏳ round ' + g.round}</div><button class="g sm" aria-label="Delete">✕</button>`;
    d.onclick = () => open(g.id);
    d.querySelector('button').onclick = e => { e.stopPropagation(); if (confirm('Delete this match?')) { removeGame(g.id); showHome(); } };
    $('hl').appendChild(d);
  });
}
function open(id) { ctx.G = loadAll().find(g => g.id === id); if (!ctx.G) return; ctx.G.finished ? ctx.fn.results() : ctx.fn.show(); }
function start() {
  const names = [...$('names').querySelectorAll('input')].map((x, i) => x.value.trim() || 'P' + (i + 1)), cap = maxCardsFor(names.length);
  const s = clamp($('sc').value, 1, cap), m = clamp($('mc').value, 1, cap), err = t => { $('err').textContent = t; };
  if (new Set(names.map(x => x.toLowerCase())).size !== names.length) return err('Each player needs a different name.');
  err(''); ctx.G = newGame({ names, start: s, max: m, hide: $('hide').checked }); saveGame(ctx.G); ctx.fn.show();
}
export function initHome() {
  $('pm').onclick = () => { if (ctx.np > MIN_PLAYERS) { ctx.np--; renderNames(); } };
  $('pp').onclick = () => { if (ctx.np < MAX_PLAYERS) { ctx.np++; renderNames(); } };
  $('sc').oninput = $('mc').oninput = updateInfo; $('go').onclick = start; renderNames();
}
