import type { StorageAdapter, StoredRecord } from './adapter';

export class MemoryAdapter implements StorageAdapter {
  readonly kind = 'memory' as const;
  private data = new Map<string, Map<string, StoredRecord>>();
  private meta = new Map<string, string>();
  async init() {}
  private col(c: string) {
    let m = this.data.get(c);
    if (!m) this.data.set(c, (m = new Map()));
    return m;
  }
  async getAll(c: string) {
    return [...this.col(c).values()].map((r) => structuredClone(r));
  }
  async put(c: string, r: StoredRecord) {
    this.col(c).set(r.id, structuredClone(r));
  }
  async putMany(c: string, rs: StoredRecord[]) {
    for (const r of rs) await this.put(c, r);
  }
  async remove(c: string, id: string) {
    this.col(c).delete(id);
  }
  async clearAll() {
    this.data.clear();
    this.meta.clear();
  }
  async getMeta(k: string) {
    return this.meta.get(k) ?? null;
  }
  async setMeta(k: string, v: string) {
    this.meta.set(k, v);
  }
}
