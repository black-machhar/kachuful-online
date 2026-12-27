import { $, sleep } from '../dom.js';
import { st } from '../store.js';
import { hdr, strip, seats } from './table.js';
import { renderHand } from './hand.js';
import { tick } from '../sound.js';

/** Shuffle (riffle at the dealer's seat) → cards fly one by one to every seat → my hand flips face-up. */
export async function dealAnim(showGame) {
  const S = st.S, n = S.players.length; st.anim = true; showGame();
  hdr(); strip();
  for (const id of ['act', 'hand', 'center', 'lead']) $(id).innerHTML = '';
  $('msg').className = ''; $('msg').textContent = 'The dealer is shuffling…'; $('lastb').hidden = true;
  const T = $('table'), counts = Array(n).fill(0); seats(counts);
  $('mas').style.left = st.GEO.cx + 'px'; $('mas').style.top = st.GEO.cy + 'px'; $('mas').hidden = false;
  const tr = T.getBoundingClientRect(), dsr = $('seat' + S.dealer).getBoundingClientRect();
  const ox = dsr.left - tr.left + dsr.width / 2 - 13, oy = dsr.top - tr.top + dsr.height / 2 - 18, parts = [];
  for (let i = 0; i < 12; i++) { const e = document.createElement('div'); e.className = 'fly'; e.style.left = ox + 'px'; e.style.top = oy + 'px'; T.appendChild(e); parts.push(e); }
  await Promise.all(parts.map((e, i) => { const s = i % 2 ? 1 : -1;
    return e.animate([{ transform: 'none' }, { transform: `translate(${s * 38}px,${-i}px) rotate(${s * 8}deg)`, offset: .45 }, { transform: `translateY(${-i * .4}px)` }], { duration: 520, delay: i * 18, easing: 'ease-in-out' }).finished; }));
  parts.forEach(e => e.remove()); for (let i = 0; i < 3; i++) { tick(300, .06); await sleep(50); }
  $('mas').hidden = true; $('msg').textContent = 'Dealing…';
  const step = Math.max(6, Math.min(55, 2000 / (n * S.cards))), fl = []; let k = 0;   // whole deal takes ~2s even for 20 × 7 cards
  for (let c = 0; c < S.cards; c++) for (let i = 0; i < n; i++) {
    const ii = (S.dealer + 1 + i) % n, idx = k++, el = document.createElement('div');
    el.className = 'fly'; el.style.left = ox + 'px'; el.style.top = oy + 'px'; T.appendChild(el);
    fl.push(sleep(idx * step).then(async () => {
      const sr = $('seat' + ii).getBoundingClientRect(), tx = sr.left - tr.left + sr.width / 2 - 13, ty = sr.top - tr.top + sr.height / 2 - 18;
      if (idx % 3 === 0) tick(480 + ii * 25, .04);
      await el.animate([{ transform: 'none' }, { transform: `translate(${(tx - ox) / 2}px,${(ty - oy) / 2 - 26}px) rotate(${Math.random() * 60 - 30}deg)`, offset: .5 }, { transform: `translate(${tx - ox}px,${ty - oy}px)` }],
        { duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }).finished;
      el.remove(); counts[ii]++; const sp = document.querySelector('#seat' + ii + ' .cnt'); if (sp) sp.textContent = counts[ii];
    }));
  }
  await Promise.all(fl); await sleep(120); renderHand(false);
  const cs = [...$('hand').children]; await sleep(40);
  cs.forEach((e, i) => setTimeout(() => { e.classList.add('up'); tick(640, .04); }, i * 60));
  await sleep(cs.length * 60 + 300); st.anim = false;
}
