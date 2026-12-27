import { $, qsa } from '../../js/dom.js';

/** [key, label, swatch] — the variables for each theme live in css/themes.css */
export const THEMES = [['festive', 'Festive Maroon', '#7a1f46'], ['cream', 'Fresh Cream', '#ffd9b0'], ['mint', 'Mint Garden', '#5eead0'], ['night', 'Royal Night', '#3b2a92'],
  ['neon', 'Neon Arcade', '#22d3ee'], ['bazaar', 'Sunset Bazaar', '#ff9c5c'], ['paper', 'Paper & Ink', '#e9ddc0'], ['ocean', 'Ocean Breeze', '#7fd3ff']];
let cur = localStorage.kscore_sk; if (!THEMES.some(t => t[0] === cur)) cur = 'cream';

export function applyTheme(k) {
  cur = k; document.documentElement.dataset.sk = k; localStorage.kscore_sk = k;
  qsa('.sw[data-x=sk]').forEach(b => b.classList.toggle('on', b.dataset.k === k));
}
export const popHTML = () => `<div class="sws">${THEMES.map(([k, n, c]) => `<button class="sw${k === cur ? ' on' : ''}" data-x="sk" data-k="${k}"><i style="background:${c}"></i>${n}</button>`).join('')}</div>`;

/** A few slowly drifting card suits behind everything (colour/opacity come from the theme). */
export function initFloating() {
  const box = $('fl'), syms = ['♠', '♥', '♣', '♦'];
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('span'); s.className = 'fs'; s.textContent = syms[i % 4];
    s.style.cssText = `left:${(i * 83 + 7) % 96}%;top:${(i * 47 + 11) % 88}%;font-size:${2.6 + (i % 4)}rem;animation-delay:${-i * 1.3}s;animation-duration:${9 + (i % 5)}s`;
    box.appendChild(s);
  }
}
