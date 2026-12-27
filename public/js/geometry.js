import { st } from './store.js';

/** Seat box size by table size — shrinks so 20 players still fit on a phone. */
export const seatSize = n => n >= 15 ? { w: 52, h: 64, av: 30 } : n >= 11 ? { w: 58, h: 72, av: 34 } : n >= 9 ? { w: 66, h: 82, av: 38 } : n >= 7 ? { w: 80, h: 92, av: 44 } : { w: 104, h: 104, av: 52 };
export const seatClass = n => n >= 11 ? 'xs' : n >= 7 ? 'sm' : '';

/** n points spaced evenly (clockwise from bottom-centre) along a rounded rectangle. */
export function rrPath(x0, y0, x1, y1, R, n) {
  const cx = (x0 + x1) / 2, P = Math.PI, seg = [];
  const L = (ax, ay, bx, by) => ({ len: Math.hypot(bx - ax, by - ay), at: t => [ax + (bx - ax) * t, ay + (by - ay) * t] });
  const A = (ox, oy, a0, a1) => ({ len: Math.abs(a1 - a0) * R, at: t => { const a = a0 + (a1 - a0) * t; return [ox + R * Math.cos(a), oy + R * Math.sin(a)]; } });
  seg.push(L(cx, y1, x0 + R, y1), A(x0 + R, y1 - R, P / 2, P), L(x0, y1 - R, x0, y0 + R), A(x0 + R, y0 + R, P, 1.5 * P), L(x0 + R, y0, x1 - R, y0),
    A(x1 - R, y0 + R, 1.5 * P, 2 * P), L(x1, y0 + R, x1, y1 - R), A(x1 - R, y1 - R, 0, P / 2), L(x1 - R, y1, cx, y1));
  const tot = seg.reduce((s, g) => s + g.len, 0), out = [];
  for (let k = 0; k < n; k++) {
    let d = k * tot / n, i = 0;
    while (i < seg.length - 1 && d > seg[i].len) { d -= seg[i].len; i++; }
    const g = seg[i]; out.push(g.at(g.len ? Math.min(1, d / g.len) : 0));
  }
  return out;
}
export function geo(el, n, sz) {
  const W = el.clientWidth, H = el.clientHeight;
  if (!sz) { const b = seatSize(n), k = H < 380 ? .9 : 1; sz = { w: b.w * k, h: b.h * k, av: b.av * k }; }
  const mx = sz.w / 2 + 3, my = sz.h / 2 + 2, x0 = mx, x1 = W - mx, y0 = my, y1 = H - my;
  const R = Math.max(20, Math.min(.36 * (y1 - y0), (x1 - x0) / 4, 150));
  return { W, H, x0, x1, y0, y1, R, sz, n, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, pts: rrPath(x0, y0, x1, y1, R, n) };
}
/** Size the decorative table (.tbl) so its rim passes through the seat centres. */
export function placeTbl(el, G) {
  const t = el.querySelector('.tbl'); if (!t) return;
  t.style.inset = `${G.y0}px ${G.W - G.x1}px ${G.H - G.y1}px ${G.x0}px`; t.style.setProperty('--rad', G.R + 'px');
}
/** index of player i relative to me (me = 0 = bottom seat) */
export const rel = i => (i - st.S.me + st.S.players.length) % st.S.players.length;
export function pos(r) {
  const G = st.GEO, p = G.pts[r], dx = p[0] - G.cx, dy = p[1] - G.cy, l = Math.hypot(dx, dy) || 1;
  return { x: p[0], y: p[1], c: dx / l, s: dy / l };
}
