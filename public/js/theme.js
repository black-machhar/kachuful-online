import { qsa } from './dom.js';

/** [key, label, swatch colour] — the visual rules live in css/themes.css */
export const THEMES = [['felt', 'Green Felt', '#1f9d6a'], ['wood', 'Teak Wood', '#a9763f'], ['velvet', 'Royal Velvet', '#7a3bb8'],
  ['ocean', 'Ocean', '#2a86c8'], ['desi', 'Desi Maroon', '#a8233f'], ['marble', 'White Marble', '#e4e0d8'],
  ['neon', 'Midnight Neon', '#2a2f78'], ['sunset', 'Sunset', '#ff8a6b']];
let tb = localStorage.ktb;
if (!THEMES.some(t => t[0] === tb)) tb = 'felt';

export const currentTable = () => tb;
export function setTheme(k) {
  tb = k; document.body.dataset.tb = k; localStorage.ktb = k;
  qsa('.sw[data-x=tb]').forEach(b => b.classList.toggle('on', b.dataset.k === k));
}
export function setUI(m) {
  document.documentElement.dataset.th = m; localStorage.kachuful_ui = m;
  qsa('.sw.ui').forEach(b => b.classList.toggle('on', b.dataset.k === m));
  const mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = m === 'light' ? '#fff9f1' : '#170510';
}
export const toggleUI = () => setUI(document.documentElement.dataset.th === 'light' ? 'dark' : 'light');
export const swHTML = () => THEMES.map(([k, n, c]) => `<button class="sw${k === tb ? ' on' : ''}" data-x="tb" data-k="${k}"><i style="background:${c}"></i>${n}</button>`).join('');
const label = t => `<div class="mut" style="font-size:.7rem;letter-spacing:.1em;text-transform:uppercase;margin:0 0 6px">${t}</div>`;
export const popHTML = () => `${label('Table')}<div class="sws">${swHTML()}</div><div style="height:12px"></div>${label('Interface')}<div class="sws"><button class="sw ui" data-x="ui" data-k="light">☀️ Light</button><button class="sw ui" data-x="ui" data-k="dark">🌙 Dark</button></div>`;
export function initTheme() { setTheme(tb); setUI(document.documentElement.dataset.th || 'light'); }
