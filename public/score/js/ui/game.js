import { $, esc, toast } from '../../../js/dom.js';
import { confetti } from '../../../js/fx.js';
import { AVATARS, SUITS, TRUMP_NAMES } from '../../../shared/constants.js';
import { trumpOf } from '../../../shared/rules.js';
import { ctx } from '../state.js';
import { saveGame } from '../storage.js';
import { points, sum, order, dealerForbid, commitRound, advance, totalRounds, decksOf } from '../model.js';
import { chips } from './chips.js';
import { drawBoard } from './board.js';
import { ask, hideOv } from './dialogs.js';

const fmt = v => v > 0 ? '+' + v : '' + v;
const hue = i => Math.round(i * 360 / ctx.G.n);
const persist = () => { if (!saveGame(ctx.G)) toast('Could not save (storage full)'); };
const setMascot = name => { $('smas').src = `../img/${name}.webp`; };

export function showGame() {
  ctx.revealed = false; $('home').hidden = true; $('game').hidden = false; hideOv(); draw(); scrollTo(0, 0);
}

/** Round header: trump card, card count, progress ring, deck count, mascot. */
function drawHero() {
  const G = ctx.G, s = trumpOf(G.round), total = totalRounds(G), C = 2 * Math.PI * 18, done = G.rounds.length;
  const tc = $('tcard'); tc.className = 'tcard' + (s % 2 ? ' r' : '');
  tc.innerHTML = `<span class="k">${SUITS[s]}</span><span class="s">${SUITS[s]}</span><span class="k2">${SUITS[s]}</span><small>${TRUMP_NAMES[s]}</small>`;
  if (ctx.lastRound !== G.round) { void tc.offsetWidth; tc.classList.add('flip'); ctx.lastRound = G.round; }
  $('rb').innerHTML = `Round ${G.round}<small>${G.cards} card${G.cards > 1 ? 's' : ''} each</small>`;
  $('minis').innerHTML = Array.from({ length: G.cards }, (_, k) => `<i style="--k:${k}"></i>`).join('');
  $('dn').textContent = G.names[G.dealer]; const dk = decksOf(G); $('dk').textContent = `🂠 ${dk} deck${dk > 1 ? 's' : ''}`;
  $('ring').innerHTML = `<svg viewBox="0 0 44 44"><circle class="trk" cx="22" cy="22" r="18"/><circle class="prg" cx="22" cy="22" r="18" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.min(1, done / total))}"/></svg><span>${Math.min(done + 1, total)}/${total}<small>ROUND</small></span>`;
  setMascot(G.stage === 'bid' ? 'think' : 'ace');
}

export function draw() {
  const G = ctx.G, N = G.cards, o = order(G), box = $('cur'); drawHero(); box.innerHTML = '';
  document.querySelector('.layout').classList.toggle('many', G.n >= 5);   // 5+ players: bids in two columns, scorecard below
  const row = (i, tag, ptsHTML) => { const r = document.createElement('div'); r.className = 'pr' + (G.stage === 'bid' && G.bids[i] != null ? ' ok' : '');
    r.innerHTML = `<div class="h"><span class="av" style="--h:${hue(i)}">${AVATARS[i % AVATARS.length]}</span><b>${esc(G.names[i])}${tag}</b>${ptsHTML}</div>`; return r; };
  if (G.stage === 'bid') {
    const f = dealerForbid(G), all = G.bids.every(b => b != null), s = sum(G.bids);
    $('sum').textContent = `Bids ${s} / ${N}`; $('sum').className = 'pill' + (all ? ' ok' : '');
    box.innerHTML = '<div class="row" style="justify-content:space-between"><h3>1 · Bids</h3><span class="mut" style="font-size:.78rem">Tap each player\'s number</span></div>';
    o.forEach((i, k) => {
      const r = row(i, k === G.n - 1 ? '<span class="tag">dealer · last</span>' : '', `<span class="pts mut">${G.bids[i] == null ? '—' : 'bid ' + G.bids[i]}</span>`);
      r.appendChild(chips(G.bids[i], N, f.i === i ? f.v : -1, v => {
        G.bids[i] = v; const f2 = dealerForbid(G);
        if (f2.i !== i && G.bids[f2.i] === f2.v) { G.bids[f2.i] = null; toast(G.names[f2.i] + "'s bid reset — not allowed now"); }
        persist(); draw();
      })); box.appendChild(r);
    });
    const a = document.createElement('div'); a.className = 'row';
    a.innerHTML = `<button id="lk" style="flex:1" ${all ? '' : 'disabled'}>Bids done → enter tricks</button><button class="g" id="cl">Clear</button>`; box.appendChild(a);
    $('lk').onclick = () => { G.won = [...G.bids]; G.stage = 'won'; persist(); draw(); };
    $('cl').onclick = () => { G.bids = Array(G.n).fill(null); persist(); draw(); };
  } else {
    const s = sum(G.won), ok = s === N; $('sum').textContent = `Tricks ${s} / ${N}`; $('sum').className = 'pill ' + (ok ? 'ok' : 'bad');
    box.innerHTML = '<div class="row" style="justify-content:space-between"><h3>2 · Tricks won</h3><span class="mut" style="font-size:.78rem">Pre-filled with bids — fix any miss</span></div>';
    o.forEach(i => {
      const p = points({ bids: G.bids, won: G.won }, i), r = row(i, `<span class="tag">bid ${G.bids[i]}</span>`, `<span class="pts ${p >= 0 ? 'p' : 'm'}">${fmt(p)} pts</span>`);
      r.appendChild(chips(G.won[i], N, -1, v => { G.won[i] = v; persist(); draw(); })); box.appendChild(r);
    });
    const a = document.createElement('div'); a.className = 'row';
    a.innerHTML = `<button id="sv" style="flex:1" ${ok ? '' : 'disabled'}>${ok ? 'Save round ✓' : (s < N ? (N - s) + ' more trick(s) to assign' : (s - N) + ' too many tricks')}</button><button class="g" id="eb">Edit bids</button>`; box.appendChild(a);
    $('sv').onclick = saveRound; $('eb').onclick = () => { G.stage = 'bid'; persist(); draw(); };
  }
  drawBoard();
}

function celebrate(exact) {
  setMascot('thumbs'); $('smas').classList.add('pop'); setTimeout(() => { $('smas').classList.remove('pop'); if (ctx.G.stage === 'bid') setMascot('think'); }, 1800);
  if (exact) { toast(`🎯 ${exact} exact bid${exact > 1 ? 's' : ''}!`); if (exact >= Math.ceil(ctx.G.n / 3)) confetti(40); } else toast('Round saved');
}
function saveRound() {
  const G = ctx.G, last = G.last, exact = G.bids.filter((b, i) => b === G.won[i]).length;
  commitRound(G);
  if (last) { persist(); return ask('Final round saved 🎉', 'That completes the full cycle. Show the winner?', [['Show winner', () => { G.finished = true; persist(); ctx.fn.results(); }], ['Keep playing', () => { advance(G); persist(); showGame(); }]]); }
  advance(G); persist(); draw(); celebrate(exact);
}
