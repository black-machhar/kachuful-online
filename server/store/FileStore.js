import fs from 'node:fs/promises';
import path from 'node:path';

/** One JSON file per room — works on any host with a persistent disk. */
export class FileStore {
  constructor(dir) { this.dir = dir; this.ready = fs.mkdir(dir, { recursive: true }); }
  file(code) { return path.join(this.dir, String(code).replace(/[^A-Z]/g, '') + '.json'); }
  async save(code, snap) {
    await this.ready; const f = this.file(code), tmp = f + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(snap)); await fs.rename(tmp, f);     // write + rename = never a half-written file
  }
  async remove(code) { await fs.rm(this.file(code), { force: true }); }
  async loadAll() {
    await this.ready; const out = [];
    for (const n of await fs.readdir(this.dir).catch(() => [])) {
      if (!n.endsWith('.json')) continue;
      try { out.push(JSON.parse(await fs.readFile(path.join(this.dir, n), 'utf8'))); } catch { /* skip corrupt file */ }
    }
    return out;
  }
}
