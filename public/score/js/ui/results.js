import { $, esc } from '../../../js/dom.js';
import { confetti } from '../../../js/fx.js';
import { AVATARS } from '../../../shared/constants.js';
import { ctx } from '../state.js';
import { saveGame } from '../storage.js';
import { points, totals, hits, restart } from '../model.js';
import { showOv } from './dialogs.js';

const fmt = v => v > 0 ? '+' + v : '' + v;

/** Suspense mode: drumroll first, then the reveal. */
function drum() {
  $('home').hidden = true; $('game').hidden = false; ctx.fn.draw(); const R = ctx.G.rounds.length;
  showOv(`<img class="mimg" src="../img/think.webp" alt=""><h2 class="gt" style="text-align:center">Ready for the result?</h2><div class="mut" style="text-align:center">${R} round${R === 1 ? '' : 's'} played — gather everyone round! 🥁</div><button id="rv">🥁 Reveal the winner</button><button class="g" id="bk2">Back to game</button>`);
  $('bk2').onclick = () => { ctx.G.finished = false; saveGame(ctx.G); ctx.fn.show(); };
  $('rv').onclick = () => {
    let c = 3; $('ovb').innerHTML = '<div class="gt" id="cd" style="font-family:var(--hd);font-size:6rem;text-align:center">3</div>';
    const t = setInterval(() => { c--; if (c < 1) { clearInterval(t); ctx.revealed = true; results(); } else $('cd').textContent = c; }, 800);
  };
}

export function results() {
  const G = ctx.G; if (G.hide && !ctx.revealed) return drum();
  $('home').hidden = true; $('game').hidden = false;
  const R = G.rounds.length, tot = totals(G), rk = G.names.map((n, i) => ({ i, n, t: tot[i], h: hits(G, i) })).sort((a, b) => b.t - a.t);
  rk.forEach((p, k) => { p.r = k && rk[k - 1].t === p.t ? rk[k - 1].r : k + 1; });
  const win = rk.filter(p => p.r === 1).map(p => esc(p.n)).join(' & '), o3 = [rk[1], rk[0], rk[2]].filter(Boolean), hue = i => Math.round(i * 360 / G.n);
  showOv(`<img class="mimg" src="../img/thumbs.webp" alt=""><div class="mut" style="text-align:center">Winner</div><h1 class="gt" style="text-align:center;font-size:2.3rem;margin-top:-6px">${win}</h1><div class="mut" style="text-align:center">after ${R} round${R === 1 ? '' : 's'}</div>` +
    `<div class="pod">${o3.map(p => `<div class="${p.r === 1 ? 'p1' : p.r === 2 ? 'p2' : 'p3'} rv" style="animation-delay:${p.r === 1 ? 1.2 : p.r === 2 ? .6 : 0}s"><span class="av" style="--h:${hue(p.i)}">${AVATARS[p.i % AVATARS.length]}</span>${esc(p.n)}<b>${p.t}</b></div>`).join('')}</div>` +
    `<div style="display:grid;gap:6px">${rk.map(p => `<div class="rank"><b style="width:1.5em">${p.r}</b><span class="av s" style="--h:${hue(p.i)}">${AVATARS[p.i % AVATARS.length]}</span><span class="n">${esc(p.n)}<small>${p.h}/${R} exact bids</small></span><b class="t ${p.t < 0 ? 'm' : ''}">${p.t}</b></div>`).join('')}</div>` +
    `<div class="tw"><table><thead><tr><th>#</th>${G.names.map(n => `<th>${esc(n)}</th>`).join('')}</tr></thead><tbody>${G.rounds.map((r, k) => `<tr><td>${k + 1}</td>${G.names.map((_, i) => { const p = points(r, i); return `<td class="${p >= 0 ? 'p' : 'm'}">${fmt(p)}</td>`; }).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>Σ</td>${tot.map(v => `<td>${v}</td>`).join('')}</tr></tfoot></table></div>` +
    '<button id="nw">🔁 New game, same players</button><div class="row"><button class="g" id="bk" style="flex:1">Back to game</button><button class="g" id="hm" style="flex:1">🏠 Home</button></div>');
  $('nw').onclick = () => { ctx.G = restart(G); saveGame(ctx.G); ctx.fn.show(); };
  $('bk').onclick = () => { G.finished = false; saveGame(G); ctx.fn.show(); };
  $('hm').onclick = () => ctx.fn.home();
  confetti(); ctx.fn.draw();
}
