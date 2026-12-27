/** Per-client-IP abuse guards: connection cap, create-room limit, wrong-room-code lockout. Pure in-memory, self-cleaning. */
export function createGuard({ maxConnPerIp = 30, createPerWindow = 8, createWindowMs = 10 * 60 * 1000, badJoinMax = 12, badJoinWindowMs = 60 * 1000, lockMs = 5 * 60 * 1000, now = Date.now } = {}) {
  const conns = new Map(), creates = new Map(), bad = new Map();
  const prune = (map, ttl) => { const t = now(); for (const [k, v] of map) if (t - v.t > ttl) map.delete(k); };
  const timer = setInterval(() => { prune(creates, createWindowMs); prune(bad, badJoinWindowMs + lockMs); }, 60 * 1000); timer.unref?.();
  return {
    open(ip) { const n = (conns.get(ip) || 0) + 1; if (n > maxConnPerIp) return false; conns.set(ip, n); return true; },
    close(ip) { const n = (conns.get(ip) || 1) - 1; n <= 0 ? conns.delete(ip) : conns.set(ip, n); },
    canCreate(ip) {
      const t = now(), e = creates.get(ip); if (!e || t - e.t > createWindowMs) { creates.set(ip, { t, n: 1 }); return true; }
      return ++e.n <= createPerWindow;
    },
    locked(ip) { const e = bad.get(ip); return !!e && e.until > now(); },
    /** Call on every join to a room that does not exist (someone guessing codes). */
    badJoin(ip) {
      const t = now(), e = bad.get(ip); if (!e || t - e.t > badJoinWindowMs) { bad.set(ip, { t, n: 1, until: 0 }); return; }
      if (++e.n >= badJoinMax) e.until = t + lockMs;
    },
    stop() { clearInterval(timer); },
  };
}

/** Client IP; only trusts X-Forwarded-For when the app runs behind a proxy you control (TRUST_PROXY=1). */
export const clientIp = (req, trustProxy) => {
  if (trustProxy) { const f = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim(); if (f) return f; }
  return req.socket.remoteAddress || 'unknown';
};

/** Same-origin check for the WebSocket handshake (stops other websites driving a visitor's socket). */
export function originAllowed(req, allowed = []) {
  const o = req.headers.origin; if (!o) return true;                    // non-browser clients (tests, curl) send no Origin
  try { const u = new URL(o); return u.host === req.headers.host || allowed.includes(u.origin) || allowed.includes(u.host); } catch { return false; }
}

/** Strip control / bidi-override / zero-width characters from user text so names cannot spoof or break layouts. */
export const cleanText = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
export const validToken = t => typeof t === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(t);
