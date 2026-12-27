import { $, esc, toast } from '../../../js/dom.js';
import { AVATARS } from '../../../shared/constants.js';
import { ctx } from '../state.js';
import { saveGame } from '../storage.js';
import { points, sum, order, reopenLast } from '../model.js';
import { chips } from './chips.js';
import { showOv, hideOv } from './dialogs.js';

const fmt = v => v > 0 ? '+' + v : '' + v;

/** Edit bids and tricks of ANY saved round; totals are recalculated from the rounds, so nothing can drift. */
export function editRound(k) {
  const r = ctx.G.rounds[k]; ctx.edit = { k, bids: [...r.bids], won: [...r.won], cards: r.cards, dealer: r.dealer }; drawEdit();
}
function drawEdit() {
  const G = ctx.G, E = ctx.edit, N = E.cards, sb = sum(E.bids), sw = sum(E.won), ok = sw === N, last = E.k === G.rounds.length - 1;
  showOv(`<h2 class="gt">Edit round ${E.k + 1} <small class="mut" style="font-family:Inter;font-size:.8rem">· ${N} cards</small></h2><div class="row" style="flex-wrap:wrap"><span class="pill ${sb === N ? 'bad' : 'ok'}">Bids ${sb} / ${N}${sb === N ? ' (not allowed in a real game)' : ''}</span><span class="pill ${ok ? 'ok' : 'bad'}">Tricks ${sw} / ${N}</span></div><div id="er" style="display:grid;gap:10px"></div>` +
    `<button id="es" ${ok ? '' : 'disabled'}>Save changes</button><div class="row"><button class="g" id="ec" style="flex:1">Cancel</button>${last ? '<button class="danger" id="re" style="flex:1">↩ Redo this round</button>' : ''}</div>`);
  order(G, E.dealer).forEach(i => {
    const r = document.createElement('div'); r.className = 'pr'; const p = points(E, i);
    r.innerHTML = `<div class="h"><span class="av" style="--h:${Math.round(i * 360 / G.n)}">${AVATARS[i % AVATARS.length]}</span><b>${esc(G.names[i])}</b><span class="pts ${p >= 0 ? 'p' : 'm'}">${fmt(p)} pts</span></div><div class="mut" style="font-size:.72rem;margin:0 0 4px">Bid</div>`;
    r.appendChild(chips(E.bids[i], N, -1, v => { E.bids[i] = v; drawEdit(); }));
    const l = document.createElement('div'); l.className = 'mut'; l.style.cssText = 'font-size:.72rem;margin:8px 0 4px'; l.textContent = 'Tricks won'; r.appendChild(l);
    r.appendChild(chips(E.won[i], N, -1, v => { E.won[i] = v; drawEdit(); })); $('er').appendChild(r);
  });
  $('ec').onclick = hideOv;
  $('es').onclick = () => { Object.assign(G.rounds[E.k], { bids: E.bids, won: E.won }); saveGame(G); hideOv(); ctx.fn.draw(); toast('Round updated — totals recalculated'); };
  if ($('re')) $('re').onclick = () => { reopenLast(G); saveGame(G); hideOv(); ctx.fn.show(); toast('Round re-opened — fix the numbers and save again'); };
}
