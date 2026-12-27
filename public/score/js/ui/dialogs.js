import { $ } from '../../../js/dom.js';

export const showOv = html => { $('ovb').innerHTML = html; $('ov').hidden = false; $('ov').scrollTop = 0; };
export const hideOv = () => { $('ov').hidden = true; };
/** Simple modal: btns = [[label, callback], …] — first button is the primary one. */
export function ask(title, text, btns) {
  showOv(`<h2>${title}</h2><div class="mut">${text}</div>` + btns.map((x, i) => `<button class="${i ? 'g' : ''}" data-i="${i}">${x[0]}</button>`).join(''));
  $('ovb').querySelectorAll('button').forEach(b => { b.onclick = () => { hideOv(); btns[+b.dataset.i][1](); }; });
}
export function showRules() {
  showOv(`<h2 class="gt">Scoring rules</h2><div style="text-align:left;line-height:1.55;font-size:.92rem">✅ Exact bid = <b>bid + 10</b><br>❌ Missed = <b>− your bid</b><br>Bid 0 but won tricks → <b>− tricks won</b><br><br>The dealer bids last and cannot make the total bids equal the number of cards.<br>Trump rotates ♠ Kali → ♦ Charkat → ♣ Fuli → ♥ Lali. Rounds go up to your max cards and back down to 1.<br>6+ players use 2 or more decks (added automatically, up to 20 players).</div><button id="ok">Got it</button>`);
  $('ok').onclick = hideOv;
}
