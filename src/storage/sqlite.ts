import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';
import type { StorageAdapter, StoredRecord } from './adapter';

/**
 * Android backend: native SQLite via @capacitor-community/sqlite, stored in the
 * app's private data directory (not readable by other apps).
 *
 * Schema (v1):
 *   records(collection TEXT, id TEXT, data TEXT JSON, updated_at INTEGER,
 *           PRIMARY KEY (collection, id))
 *   meta(key TEXT PRIMARY KEY, value TEXT)
 */
const DB = 'hypertrophy_os';

export class SqliteAdapter implements StorageAdapter {
  readonly kind = 'sqlite' as const;
  private sqlite = new SQLiteConnection(CapacitorSQLite);
  private db!: SQLiteDBConnection;

  async init() {
    if (this.db) return;
    const consistent = await this.sqlite.checkConnectionsConsistency().catch(() => ({ result: false }));
    const isConn = (await this.sqlite.isConnection(DB, false)).result;
    this.db = consistent.result && isConn ? await this.sqlite.retrieveConnection(DB, false) : await this.sqlite.createConnection(DB, false, 'no-encryption', 1, false);
    await this.db.open();
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS records (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (collection, id)
      );
      CREATE INDEX IF NOT EXISTS idx_records_collection ON records(collection);
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
    `);
  }
  async getAll(collection: string) {
    const res = await this.db.query('SELECT data FROM records WHERE collection = ?', [collection]);
    return (res.values ?? []).map((r) => JSON.parse(r.data as string) as StoredRecord);
  }
  async put(collection: string, record: StoredRecord) {
    await this.db.run('INSERT OR REPLACE INTO records (collection, id, data, updated_at) VALUES (?, ?, ?, ?)', [collection, record.id, JSON.stringify(record), Date.now()]);
  }
  async putMany(collection: string, records: StoredRecord[]) {
    if (!records.length) return;
    const now = Date.now();
    await this.db.executeSet(
      records.map((r) => ({ statement: 'INSERT OR REPLACE INTO records (collection, id, data, updated_at) VALUES (?, ?, ?, ?)', values: [collection, r.id, JSON.stringify(r), now] })),
      true,
    );
  }
  async remove(collection: string, id: string) {
    await this.db.run('DELETE FROM records WHERE collection = ? AND id = ?', [collection, id]);
  }
  async clearAll() {
    await this.db.execute('DELETE FROM records; DELETE FROM meta;');
  }
  async getMeta(key: string) {
    const r = await this.db.query('SELECT value FROM meta WHERE key = ?', [key]);
    return (r.values?.[0]?.value as string | undefined) ?? null;
  }
  async setMeta(key: string, value: string) {
    await this.db.run('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [key, value]);
  }
}
