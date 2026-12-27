import http from 'node:http';
import { config } from './config.js';
import { RoomManager } from './game/RoomManager.js';
import { createHttpHandler } from './http/staticServer.js';
import { attachGateway } from './ws/gateway.js';
import { createStore } from './store/index.js';

/** Build (but do not start) the whole app — handy for tests. */
export function createApp(overrides = {}) {
  const cfg = { ...config, ...overrides };
  const manager = new RoomManager({ maxRooms: cfg.maxRooms, idleMs: cfg.roomIdleMs, runningIdleMs: cfg.runningIdleMs, timers: cfg.timers, store: cfg.store === undefined ? createStore(cfg) : cfg.store, maxAgeMs: cfg.snapshotMaxAgeMs });
  const server = http.createServer(createHttpHandler({ publicDir: cfg.publicDir, stats: () => manager.stats() }));
  const wss = attachGateway(server, manager, cfg);
  manager.startSweeper(cfg.sweepMs, cfg.resyncMs);
  const ready = manager.restoreAll();            // resolves when saved tables are back (call before listen)
  const close = () => new Promise(res => { manager.disposeAll(); for (const c of wss.clients) c.terminate(); wss.close(() => server.close(() => res())); });
  return { server, manager, wss, close, cfg, ready };
}
