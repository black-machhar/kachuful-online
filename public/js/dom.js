export const $ = id => document.getElementById(id);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const vib = n => { try { navigator.vibrate && navigator.vibrate(n); } catch { /* unsupported */ } };
export function toast(t) {
  qsa('#toast').forEach(e => e.remove());
  const e = document.createElement('div'); e.id = 'toast'; e.textContent = t; document.body.appendChild(e);
  setTimeout(() => e.remove(), 2200);
}
