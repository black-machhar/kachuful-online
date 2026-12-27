import { Room } from './Room.js';
import { newRoomCode } from '../utils/ids.js';
import { log } from '../utils/logger.js';

/** In-memory room registry. Swap for a shared store (e.g. Redis) when scaling past one process. */
export class RoomManager {
  constructor({ maxRooms, idleMs, runningIdleMs = idleMs, timers, store = null, maxAgeMs = 24 * 3600e3 }) {
    Object.assign(this, { maxRooms, idleMs, runningIdleMs, timers, store, maxAgeMs }); this.rooms = new Map(); this.sweeper = null; this.saveTimers = new Map();
  }
  /** Called by every Room after each state change: save a snapshot (debounced) so a restart can bring the table back. */
  persist(room) {
    if (!this.store || !this.rooms.has(room.code)) return;
    clearTimeout(this.saveTimers.get(room.code));
    this.saveTimers.set(room.code, setTimeout(() => {
      this.saveTimers.delete(room.code);
      if (this.rooms.has(room.code)) this.store.save(room.code, room.snapshot()).catch(e => log.warn('save failed', room.code, e.message));
    }, 400));
  }
  create(hostToken) {
    if (this.rooms.size >= this.maxRooms) return null;
    const code = newRoomCode(c => this.rooms.has(c));
    const room = new Room(code, hostToken, { timers: this.timers, onChange: r => this.persist(r) });
    this.rooms.set(code, room); return room;
  }
  get(code) { return this.rooms.get(String(code ?? '').toUpperCase()); }
  delete(room) {
    clearTimeout(this.saveTimers.get(room.code)); this.saveTimers.delete(room.code);
    room.dispose(); this.rooms.delete(room.code); this.store?.remove(room.code).catch(() => {});
  }
  /** Bring saved tables back after a restart; players simply reconnect with their token. */
  async restoreAll() {
    if (!this.store) return 0; let n = 0;
    try {
      for (const snap of await this.store.loadAll()) {
        if (!snap?.code || Date.now() - (snap.savedAt || 0) > this.maxAgeMs) { if (snap?.code) this.store.remove(snap.code).catch(() => {}); continue; }
        const room = Room.restore(snap, { timers: this.timers, onChange: r => this.persist(r) });
        this.rooms.set(room.code, room); room.resume(); n++;
      }
    } catch (e) { log.warn('restore failed', e.message); }
    return n;
  }
  /** Remove tables nobody is connected to and nothing happened in for a long time (games in progress are kept longer). */
  sweep(now = Date.now()) {
    for (const r of [...this.rooms.values()]) if (!r.connected && now - r.touched > (r.inProgress ? this.runningIdleMs : this.idleMs)) this.delete(r);
  }
  resyncAll() { for (const r of this.rooms.values()) if (r.connected) r.resync(); }
  startSweeper(ms, resyncMs) {
    this.sweeper = setInterval(() => this.sweep(), ms); this.sweeper.unref?.();
    if (resyncMs) { this.resyncer = setInterval(() => this.resyncAll(), resyncMs); this.resyncer.unref?.(); }
  }
  stats() {
    let players = 0; for (const r of this.rooms.values()) players += r.humans.filter(p => p.conn).length;
    return { rooms: this.rooms.size, players, persistent: !!this.store };
  }
  disposeAll() { clearInterval(this.sweeper); clearInterval(this.resyncer); for (const t of this.saveTimers.values()) clearTimeout(t); for (const r of this.rooms.values()) r.dispose(); this.rooms.clear(); }
}
