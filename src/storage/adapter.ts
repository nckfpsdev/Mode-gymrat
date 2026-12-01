/**
 * Storage abstraction shared by web (IndexedDB) and Android (SQLite).
 * Records are JSON documents grouped in named collections, keyed by `id`.
 * Domain logic never touches a concrete backend.
 */
export interface StoredRecord {
  id: string;
  [k: string]: unknown;
}

export interface StorageAdapter {
  readonly kind: 'indexeddb' | 'sqlite' | 'memory';
  init(): Promise<void>;
  getAll(collection: string): Promise<StoredRecord[]>;
  put(collection: string, record: StoredRecord): Promise<void>;
  putMany(collection: string, records: StoredRecord[]): Promise<void>;
  remove(collection: string, id: string): Promise<void>;
  clearAll(): Promise<void>;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
}
