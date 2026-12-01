import { Capacitor } from '@capacitor/core';
import type { StorageAdapter } from './adapter';
import { IndexedDbAdapter } from './indexeddb';

export async function createAdapter(): Promise<StorageAdapter> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { SqliteAdapter } = await import('./sqlite');
      const a = new SqliteAdapter();
      await a.init();
      return a;
    } catch (e) {
      console.error('SQLite unavailable, falling back to IndexedDB', e);
    }
  }
  const a = new IndexedDbAdapter();
  await a.init();
  return a;
}
