import { $, esc } from '../../../js/dom.js';
import { AVATARS } from '../../../shared/constants.js';
import { ctx } from '../state.js';
import { points, totals, hits, streak } from '../model.js';
import { editRound } from './edit.js';

const fmt = v => v > 0 ? '+' + v : '' + v, MEDAL = ['🥇', '🥈', '🥉'];

/** Leaderboard (or a lock in suspense mode) + round-by-round table. Round points are always visible; totals are not in suspense mode. */
export function drawBoard() {
  const G = ctx.G, hide = G.hide;
  if (hide) {
    $('rkh').textContent = 'Leaderboard 🔒';
    $('rk').innerHTML = `<div class="mut" style="text-align:center;padding:12px;line-height:1.5">🎭 Totals &amp; ranking are a secret until the final reveal<br><small>${G.rounds.length} round${G.rounds.length === 1 ? '' : 's'} saved — anyone could still win!</small></div>`;
  } else {
    $('rkh').textContent = 'Leaderboard'; const t = totals(G), list = G.names.map((_, i) => ({ i, t: t[i] })).sort((a, b) => b.t - a.t); let rk = 0;
    $('rk').innerHTML = list.map((p, k) => {
      if (k && list[k - 1].t !== p.t) rk = k; const s = streak(G, p.i);
      return `<div class="rank${rk === 0 && G.rounds.length ? ' first' : ''}"><b class="medal">${G.rounds.length && rk < 3 ? MEDAL[rk] : rk + 1}</b><span class="av s" style="--h:${Math.round(p.i * 360 / G.n)}">${AVATARS[p.i % AVATARS.length]}</span><span class="n">${esc(G.names[p.i])}${s >= 2 ? `<span class="flame">🔥${s}</span>` : ''}<small>${hits(G, p.i)}/${G.rounds.length} exact bids</small></span><b class="t ${p.t < 0 ? 'm' : ''}">${p.t}</b></div>`;
    }).join('');
  }
  const cell = (r, i) => { const p = points(r, i); return `<td class="${p >= 0 ? 'p' : 'm'}">${fmt(p)}<small>${r.bids[i]}/${r.won[i]}</small></td>`; };
  const foot = hide ? `<tfoot><tr><td colspan="2">Σ</td>${G.names.map(() => '<td>🔒</td>').join('')}</tr></tfoot>` : `<tfoot><tr><td colspan="2">Σ</td>${totals(G).map(v => `<td>${v}</td>`).join('')}</tr></tfoot>`;
  $('tb').innerHTML = `<thead><tr><th>#</th><th>🃏</th>${G.names.map(n => `<th>${esc(n)}</th>`).join('')}</tr></thead><tbody>${G.rounds.map((r, k) => `<tr class="e" data-k="${k}"><td>${k + 1}</td><td>${r.cards}</td>${G.names.map((_, i) => cell(r, i)).join('')}</tr>`).join('') || `<tr><td colspan="${G.n + 2}" class="mut" style="padding:16px">No rounds yet</td></tr>`}</tbody>${foot}`;
  $('tb').querySelectorAll('tr.e').forEach(r => { r.onclick = () => editRound(+r.dataset.k); });
  $('el').disabled = !G.rounds.length;
}
