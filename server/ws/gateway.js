import { WebSocketServer } from 'ws';
import { createLimiter } from '../utils/rateLimit.js';
import { log } from '../utils/logger.js';
import { createGuard, clientIp, originAllowed, cleanText, validToken } from '../utils/guard.js';

const str = cleanText;

/** Wire protocol: client → {t:'create'|'join'|'start'|'addbot'|'rmbot'|'bid'|'play'|'abort'|'ready'|'react'|'leave'}; server → {s:state} | {react} | {err}. */
export function attachGateway(server, manager, { limits, heartbeatMs, iceServers, trustProxy, allowedOrigins = [], guard: guardCfg }) {
  const guard = createGuard(guardCfg);
  const wss = new WebSocketServer({ server, maxPayload: limits.msgBytes, verifyClient: ({ req }) => originAllowed(req, allowedOrigins) });
  wss.on('error', () => {});   // server-level errors (e.g. port in use) are reported by the HTTP server listener in index.js

  wss.on('connection', (ws, req) => {
    const ip = clientIp(req, trustProxy);
    if (!guard.open(ip)) { ws.close(1013, 'Too many connections'); return; }
    ws.on('close', () => guard.close(ip));
    const ctx = { room: null, player: null };
    ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; });
    const allow = createLimiter({ burst: limits.burst, perSec: limits.perSec });
    const conn = { send: o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); }, close: () => ws.close() };
    const err = (m, drop) => conn.send({ err: m, drop });
    const fail = e => e && err(e);

    const enter = (room, token, name, reconnect) => {
      const r = room.join(token, name, conn);
      if (r.err) return err(r.err, reconnect);
      ctx.room = room; ctx.player = r.player; room.push();
    };

    const handlers = {
      create: m => {
        const token = str(m.token, 64); if (!validToken(token)) return err('Invalid session — reload the page');
        if (!guard.canCreate(ip)) return err('Too many tables created from your network — wait a few minutes');
        const room = manager.create(token); if (!room) return err('Server is full — try again in a few minutes');
        enter(room, token, str(m.name, limits.nameLen) || 'Player');
      },
      join: m => {
        if (guard.locked(ip)) return err('Too many wrong codes — try again in a few minutes');
        if (!validToken(str(m.token, 64))) return err('Invalid session — reload the page');
        const room = manager.get(m.code); if (!room) { if (!m.re) guard.badJoin(ip); return err('Room not found', !!m.re); }
        enter(room, str(m.token, 64), str(m.name, limits.nameLen) || 'Player', !!m.re);
      },
      start: m => ctx.room && fail(ctx.room.startGame(ctx.player.token, m)),
      addbot: () => ctx.room && fail(ctx.room.addBot(ctx.player.token)),
      rmbot: m => ctx.room && fail(ctx.room.removeBot(ctx.player.token, Number(m.i))),
      bid: m => ctx.room && fail(ctx.room.bid(ctx.player, m.v)),
      play: m => ctx.room && fail(ctx.room.play(ctx.player, Number(m.c))),
      abort: () => ctx.room && fail(ctx.room.abort(ctx.player.token)),
      ready: () => ctx.room && fail(ctx.room.toggleReady(ctx.player)),
      react: m => ctx.room && ctx.room.react(ctx.player, m.e),
      vjoin: () => { if (!ctx.room) return; conn.send({ ice: iceServers }); const e = ctx.room.voiceJoin(ctx.player); if (e) err(e); },
      vleave: () => ctx.room && ctx.room.voiceLeave(ctx.player),
      rtc: m => {   // WebRTC signalling only: a session description or an ICE candidate, nothing else is relayed
        const d = m.d; if (!ctx.room || !d || typeof d !== 'object' || Array.isArray(d)) return;
        const clean = {};
        if (d.sdp && typeof d.sdp === 'object' && ['offer', 'answer'].includes(d.sdp.type) && typeof d.sdp.sdp === 'string' && d.sdp.sdp.length < 12000) clean.sdp = { type: d.sdp.type, sdp: d.sdp.sdp };
        else if (d.ice && typeof d.ice === 'object' && typeof d.ice.candidate === 'string' && d.ice.candidate.length < 600) clean.ice = { candidate: d.ice.candidate, sdpMid: d.ice.sdpMid ?? null, sdpMLineIndex: Number.isInteger(d.ice.sdpMLineIndex) ? d.ice.sdpMLineIndex : null };
        else return;
        ctx.room.voiceRelay(ctx.player, m.to, clean);
      },
      ping: () => {},   // keep-alive from the client (stops proxies closing an idle socket)
      leave: () => {
        if (!ctx.room) return;
        const room = ctx.room; const empty = room.leave(ctx.player);
        ctx.room = ctx.player = null; if (empty) manager.delete(room);
      },
    };

    ws.on('message', raw => {
      if (!allow()) return;
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m.t !== 'string') return;
      const h = handlers[m.t]; if (!h) return;
      try { h(m); } catch (e) { log.error('handler', m.t, e); err('Something went wrong'); }
    });
    ws.on('close', () => { if (ctx.room && ctx.player) ctx.room.disconnect(ctx.player, conn); });
    ws.on('error', e => log.warn('ws error', e.message));
  });

  const beat = setInterval(() => {            // drop half-open connections
    for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); }
  }, heartbeatMs);
  beat.unref?.();
  wss.on('close', () => { clearInterval(beat); guard.stop(); });
  return wss;
}
