import { openDB, type IDBPDatabase } from 'idb';
import type { StorageAdapter, StoredRecord } from './adapter';

/**
 * IndexedDB backend: one object store `records` keyed by [collection, id] with
 * an index on collection, plus a `meta` store. One store (instead of one per
 * collection) means adding collections never requires an IDB version bump;
 * app-level schema migrations run in `migrations.ts`.
 */
const DB_NAME = 'hypertrophy-os';
const DB_VERSION = 1;

interface Row {
  collection: string;
  id: string;
  data: StoredRecord;
  updatedAt: number;
}

export class IndexedDbAdapter implements StorageAdapter {
  readonly kind = 'indexeddb' as const;
  private db!: IDBPDatabase;
  constructor(private name = DB_NAME) {}

  async init() {
    if (this.db) return;
    this.db = await openDB(this.name, DB_VERSION, {
      upgrade(db) {
        const s = db.createObjectStore('records', { keyPath: ['collection', 'id'] });
        s.createIndex('by_collection', 'collection');
        db.createObjectStore('meta');
      },
    });
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      // Ask the browser not to evict data under storage pressure (best effort).
      navigator.storage.persist().catch(() => undefined);
    }
  }
  async getAll(collection: string) {
    const rows = (await this.db.getAllFromIndex('records', 'by_collection', collection)) as Row[];
    return rows.map((r) => r.data);
  }
  async put(collection: string, record: StoredRecord) {
    await this.db.put('records', { collection, id: record.id, data: record, updatedAt: Date.now() } satisfies Row);
  }
  async putMany(collection: string, records: StoredRecord[]) {
    const tx = this.db.transaction('records', 'readwrite');
    const now = Date.now();
    await Promise.all([...records.map((r) => tx.store.put({ collection, id: r.id, data: r, updatedAt: now } satisfies Row)), tx.done]);
  }
  async remove(collection: string, id: string) {
    await this.db.delete('records', [collection, id]);
  }
  async clearAll() {
    const tx = this.db.transaction(['records', 'meta'], 'readwrite');
    await Promise.all([tx.objectStore('records').clear(), tx.objectStore('meta').clear(), tx.done]);
  }
  async getMeta(key: string) {
    return ((await this.db.get('meta', key)) as string | undefined) ?? null;
  }
  async setMeta(key: string, value: string) {
    await this.db.put('meta', value, key);
  }
}
