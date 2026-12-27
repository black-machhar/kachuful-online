import fs from 'node:fs/promises';
import path from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
};

const CSP = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:", "media-src 'self' blob: mediastream:", "connect-src 'self' ws: wss:",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');
/** Sent with every response. Microphone is allowed for this site only (voice chat); camera/location/etc. are off. */
export const SECURITY_HEADERS = {
  'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
};

/** Static file handler + /healthz. `stats()` supplies live numbers for the health endpoint. */
export function createHttpHandler({ publicDir, stats }) {
  const root = path.resolve(publicDir);
  const started = Date.now();
  return async (req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SECURITY_HEADERS); return res.end(); }
      const url = new URL(req.url, 'http://x');
      let rel; try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400, SECURITY_HEADERS); return res.end('Bad request'); }
      if (rel.includes('\0') || rel.split('/').some(seg => seg.startsWith('.'))) { res.writeHead(404, SECURITY_HEADERS); return res.end('Not found'); }   // no dotfiles, no null bytes
      if (rel === '/healthz') {
        res.writeHead(200, { 'Content-Type': 'application/json', ...SECURITY_HEADERS });
        return res.end(JSON.stringify({ ok: true, uptime: Math.round((Date.now() - started) / 1000), ...stats() }));
      }
      let file = path.join(root, rel);
      if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403, SECURITY_HEADERS); return res.end(); }
      let st = await fs.stat(file).catch(() => null);
      if (st?.isDirectory()) {
        if (!rel.endsWith('/')) { res.writeHead(301, { Location: rel + '/' + url.search, ...SECURITY_HEADERS }); return res.end(); }
        file = path.join(file, 'index.html'); st = await fs.stat(file).catch(() => null);
      }
      if (!st?.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain', ...SECURITY_HEADERS }); return res.end('Not found'); }
      const ext = path.extname(file).toLowerCase();
      const heavy = ['.png', '.webp', '.jpg', '.woff2', '.ico'].includes(ext);
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': st.size,
        'Cache-Control': heavy ? 'public, max-age=86400' : 'no-cache',
        ...SECURITY_HEADERS,
      });
      if (req.method === 'HEAD') return res.end();
      res.end(await fs.readFile(file));
    } catch { res.writeHead(500, SECURITY_HEADERS); res.end('Server error'); }
  };
}
