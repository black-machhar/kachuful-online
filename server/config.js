import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const fast = process.env.KACHUFUL_FAST === '1';   // tests: shrink all delays

export const config = {
  port: Number(process.env.PORT) || 3000,
  publicDir: path.resolve(here, '../public'),
  maxRooms: Number(process.env.MAX_ROOMS) || 500,
  roomIdleMs: 30 * 60 * 1000,
  sweepMs: 5 * 60 * 1000,
  heartbeatMs: 30 * 1000,
  iceServers: process.env.ICE_SERVERS ? JSON.parse(process.env.ICE_SERVERS) : [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }],
  trustProxy: process.env.TRUST_PROXY === '1',                       // behind Render/Railway/Nginx: read the real IP from X-Forwarded-For
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),   // extra origins allowed to open the socket
  guard: { maxConnPerIp: Number(process.env.MAX_CONN_PER_IP) || 30 },
  limits: { msgBytes: 16384, burst: 40, perSec: 25, nameLen: 14, reactLen: 80 },
  runningIdleMs: 6 * 60 * 60 * 1000,      // a game in progress is kept for 6 h even if everybody is offline
  resyncMs: 20 * 1000,                    // periodic full-state push so every screen heals itself
  snapshotMaxAgeMs: 24 * 60 * 60 * 1000,  // saved rooms older than this are dropped on startup
  dataDir: process.env.DATA_DIR || '',     // set to a folder to keep rooms across restarts (file store)
  upstash: { url: process.env.UPSTASH_REDIS_REST_URL || '', token: process.env.UPSTASH_REDIS_REST_TOKEN || '' },
  timers: fast
    ? { botMs: [1, 3], offlineMs: 50, trickPauseMs: 5, lastTrickExtraMs: 5, roundPauseMs: 5, dealBaseMs: 0, dealPerCardMs: 0 }
    : { botMs: [900, 1800], offlineMs: 20000, trickPauseMs: 2400, lastTrickExtraMs: 1300, roundPauseMs: 3200, dealBaseMs: 2600, dealPerCardMs: 25 },
};
