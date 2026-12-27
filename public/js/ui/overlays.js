import { $, esc } from '../dom.js';
import { st } from '../store.js';
import { AVATARS } from '../../shared/constants.js';
import { cardHTML } from '../cardview.js';
import { muteUI } from '../sound.js';
import { setTheme, currentTable } from '../theme.js';
import { confetti } from '../fx.js';

const guideHTML = () => `<img class="mimg" src="img/ace.webp" alt=""><h2 class="gt">How to play Kachuful</h2><div class="gd">
<h3>🎯 The goal</h3>Before each round you <b>predict how many tricks (hands) you will win</b>. Hit your number exactly and you score big.
<h3>🃏 Rounds</h3>Round 1 = 1 card each, round 2 = 2 cards… up to the max, then back down to 1. The game ends after the last 1-card round.
<ul><li>Up to 5 players: 1 deck · <b>6+ players: 2 or more decks</b> — the table adds decks automatically as players join (up to 20 players). If the same card is played twice, the <b>last one played wins</b>.</li></ul>
<h3>♠♦♣♥ Trump</h3>Each round one suit is <b>trump</b> (Kali ♠ → Charkat ♦ → Fuli ♣ → Lali ♥, then repeats). Trump cards beat every other suit.
<h3>🗣 Bidding</h3>Starting left of the dealer (🅳), everyone bids how many tricks they'll win. The dealer bids last and <b>cannot make the total equal the number of cards</b> — so someone is always wrong!
<h3>▶️ Playing</h3><ol><li>The player after the dealer plays any card (the "lead").</li><li>Everyone else <b>must follow the lead suit</b> if they can. If not, play anything — a trump wins!</li><li>Highest trump wins the trick; if no trump, the highest card of the lead suit wins.</li><li>Winner takes the cards and leads the next trick.</li></ol>
<h3>🏆 Scoring</h3><div class="ex">✅ Exact bid = <b>bid + 10</b> (bid 3, won 3 → +13)<br>❌ Missed = <b>− your bid</b> (bid 3, won 2 → −3)<br>Bid 0 but won tricks → − tricks won</div>
<b>Scores stay secret</b> until the final reveal!
<h3>📱 Using the app</h3><ul><li>Tap a card once to raise it, tap again (or press Play) to play. Glowing cards are legal.</li><li>💬 Quick chat sends emojis &amp; desi one-liners. 🃏 Last trick shows the previous hand.</li><li>Invite friends with the link, QR or 4-letter code. Add bots to fill empty seats.</li></ul></div><button data-x="close">Got it!</button>`;

function finishedHTML(S) {
  const rk = S.players.map((p, i) => ({ ...p, i, hit: S.history.filter(r => r[i] >= 10).length })).sort((a, b) => b.total - a.total);
  rk.forEach((p, k) => { p.rank = k && rk[k - 1].total === p.total ? rk[k - 1].rank : k + 1; });
  const win = rk.filter(p => p.rank === 1).map(p => esc(p.name)).join(' & '), R = S.history.length, t3 = rk.slice(0, 3), order = [t3[1], t3[0], t3[2]].filter(Boolean);
  return `<img class="mimg" style="width:150px" src="img/thumbs.webp" alt=""><div class="mut" style="margin:0">Winner</div><h1 class="gt" style="font-size:2.3rem;margin-top:-6px">${win}</h1>` +
    (S.early ? `<div class="note">Game ended by the host after ${R} round${R > 1 ? 's' : ''}</div>` : `<div class="mut">after ${R} rounds</div>`) +
    `<div class="pod">${order.map(p => `<div class="${p.rank === 1 ? 'p1' : p.rank === 2 ? 'p2' : 'p3'} rv" style="animation-delay:${p.rank === 1 ? 1.2 : p.rank === 2 ? .6 : 0}s"><div class="av">${AVATARS[p.av]}</div>${esc(p.name)}<b>${p.total}</b></div>`).join('')}</div>` +
    `<div style="display:grid;gap:6px">${rk.map(p => `<div class="res"><b style="width:1.6em">${p.rank}</b><div class="av">${AVATARS[p.av]}</div><span>${esc(p.name)}${p.i === S.me ? ' <small class="mut">(you)</small>' : ''}<br><small class="mut">${p.hit}/${R} exact bids</small></span><b class="${p.total >= 0 ? 'ok' : 'no'}" style="font-size:1.1rem">${p.total}</b></div>`).join('')}</div>` +
    `<div class="tw"><table><thead><tr><th>#</th>${S.players.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${S.history.map((r, i) => `<tr><td>${i + 1}</td>${r.map(v => `<td class="${v >= 0 ? 'p' : 'm'}">${v > 0 ? '+' : ''}${v}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>Σ</td>${S.players.map(p => `<td>${p.total}</td>`).join('')}</tr></tfoot></table></div><div id="rdy"></div><button class="danger" data-x="leave">🚪 Leave table</button>`;
}
const roundEndHTML = S => `<img class="mimg" src="img/think.webp" alt=""><h2>Round ${S.round} complete</h2><div class="mut">Shuffling the next round…</div>` +
  S.players.map(p => { const hit = p.bid === p.won; return `<div class="res"><div class="av ${hit ? 'cheer' : 'oops'}">${AVATARS[p.av]}<span class="xp">${hit ? '🎉' : '😵'}</span></div><span>${esc(p.name)}</span><span style="flex:none" class="mut">bid ${p.bid} · won ${p.won}</span><b class="${hit ? 'ok' : 'no'}">${hit ? '✓' : '✗'}</b></div>`; }).join('') +
  '<div class="bar"><i></i></div><div class="mut" style="font-size:.78rem">Scores stay hidden until the final reveal</div>';

/** Shows the right overlay for the current state: results > round end > menu/guide/last trick. */
export function overlay() {
  const S = st.S, o = $('ov'), b = $('ovb'), ph = S && S.phase; let key = '', html = '';
  if (ph === 'finished') { key = 'fin' + S.history.length + S.early; html = finishedHTML(S); }
  else if (ph === 'roundEnd') { key = 're' + S.round; html = roundEndHTML(S); }
  else if (st.panel === 'menu') { key = 'menu'; html = `<h2>Menu</h2><button data-x="close">▶ Resume</button><button class="g" data-x="guide">📖 How to play</button><button class="g mt" data-x="mute"></button>${S && S.phase !== 'lobby' && S.host ? '<button class="danger" data-x="abort">End game &amp; show results</button>' : ''}<button class="danger" data-x="leave">🚪 Leave table</button>`; }
  else if (st.panel === 'guide') { key = 'guide'; html = guideHTML(); }
  else if (st.panel === 'last' && S && S.lastTrick) {
    const L = S.lastTrick; key = 'last' + S.round + S.trickNo + L.winner;
    html = `<h2>Last trick</h2><div class="lt">${L.trick.map(t => `<div class="lti${t.p === L.winner ? ' w' : ''}">${cardHTML(t.c, true)}<div>${t.p === S.me ? 'You' : esc(S.players[t.p].name)}${t.p === L.winner ? ' 🏆' : ''}</div></div>`).join('')}</div><button data-x="close">Close</button>`;
  }
  if (!html) { o.hidden = true; st.ovKey = ''; return; }
  o.hidden = false;
  if (key !== st.ovKey) { st.ovKey = key; b.innerHTML = html; o.scrollTop = 0; muteUI(); setTheme(currentTable()); if (ph === 'finished') confetti(); }
  if (ph === 'finished') {            // rematch voting (updates in place so the podium animation does not replay)
    const hum = S.players.filter(p => !p.bot), rd = hum.filter(p => p.ready).length, me = S.players[S.me].ready;
    $('rdy').innerHTML = `<button class="${me ? 'g' : ''}" data-x="ready" style="width:100%">${me ? '✓ Ready — waiting for others' : '🔁 Ready for rematch'} (${rd}/${hum.length})</button><div class="rl">${hum.map(p => `<span title="${esc(p.name)}">${AVATARS[p.av]}${p.ready ? '✅' : '⏳'}</span>`).join('')}</div>`;
  }
}
