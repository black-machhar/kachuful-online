import { vib } from '../../../js/dom.js';

/** Row of number buttons 0..N (one tap to choose); `forbid` is crossed out and disabled. */
export function chips(sel, N, forbid, cb) {
  const d = document.createElement('div'); d.className = 'chips';
  for (let v = 0; v <= N; v++) {
    const b = document.createElement('button'); b.className = 'chip' + (sel === v ? ' sel' : ''); b.textContent = v; b.disabled = v === forbid;
    b.onclick = () => { vib(12); cb(v); }; d.appendChild(b);
  }
  return d;
}
