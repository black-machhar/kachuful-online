/** Upstash Redis over plain HTTPS (no extra npm package). Free tier is enough for a few friends' games. */
export class UpstashStore {
  constructor({ url, token, prefix = 'kachuful:room:', ttlSec = 86400, fetchImpl = globalThis.fetch }) { Object.assign(this, { url, token, prefix, ttlSec, fetchImpl }); this.index = 'kachuful:rooms'; }
  async cmd(args) {
    const r = await this.fetchImpl(this.url, { method: 'POST', headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    const j = await r.json(); if (j.error) throw new Error(j.error); return j.result;
  }
  async save(code, snap) { await this.cmd(['SET', this.prefix + code, JSON.stringify(snap), 'EX', String(this.ttlSec)]); await this.cmd(['SADD', this.index, code]); }
  async remove(code) { await this.cmd(['DEL', this.prefix + code]); await this.cmd(['SREM', this.index, code]); }
  async loadAll() {
    const out = [];
    for (const code of (await this.cmd(['SMEMBERS', this.index])) || []) {
      const raw = await this.cmd(['GET', this.prefix + code]);
      if (!raw) { await this.cmd(['SREM', this.index, code]); continue; }
      try { out.push(JSON.parse(raw)); } catch { /* skip */ }
    }
    return out;
  }
}
