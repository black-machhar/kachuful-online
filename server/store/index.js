import { FileStore } from './FileStore.js';
import { UpstashStore } from './UpstashStore.js';

/** Pick where rooms are saved: Upstash Redis → disk folder → nothing (memory only). */
export function createStore(cfg) {
  if (cfg.upstash?.url && cfg.upstash?.token) return new UpstashStore(cfg.upstash);
  if (cfg.dataDir) return new FileStore(cfg.dataDir);
  return null;
}
