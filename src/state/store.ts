import { useSyncExternalStore } from 'react';
import { COLLECTIONS, COLLECTION_NAMES, type CollectionName, type EntityOf } from '@/domain/schemas';
import type { Snapshot } from '@/domain/insights';
import type { StorageAdapter, StoredRecord } from '@/storage/adapter';
import { migrate, SCHEMA_VERSION } from '@/storage/migrations';

/**
 * Reactive in-memory store with write-through persistence.
 * - All collections are loaded at start (personal-scale data).
 * - Every write is validated with the collection's Zod schema.
 * - Components subscribe via useSyncExternalStore; snapshots are immutable.
 */

function emptySnapshot(): Snapshot {
  return Object.fromEntries(COLLECTION_NAMES.map((c) => [c, []])) as unknown as Snapshot;
}

export class Store {
  private snap: Snapshot = emptySnapshot();
  private listeners = new Set<() => void>();
  adapter!: StorageAdapter;
  ready = false;

  async init(adapter: StorageAdapter) {
    this.adapter = adapter;
    await adapter.init();
    await migrate(adapter);
    const next = emptySnapshot();
    for (const c of COLLECTION_NAMES) {
      (next as Record<string, unknown[]>)[c] = await adapter.getAll(c);
    }
    this.snap = next;
    this.ready = true;
    this.emit();
  }

  get snapshot() {
    return this.snap;
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  private emit() {
    for (const l of this.listeners) l();
  }

  private validate<C extends CollectionName>(c: C, rec: unknown): EntityOf<C> {
    const r = COLLECTIONS[c].safeParse(rec);
    if (!r.success) {
      console.error(`Invalid ${c} record`, r.error.issues, rec);
      throw new Error(`Registro inválido em ${c}: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    }
    return r.data as EntityOf<C>;
  }

  async upsert<C extends CollectionName>(c: C, rec: EntityOf<C>) {
    const v = this.validate(c, rec);
    const list = this.snap[c] as EntityOf<C>[];
    const idx = list.findIndex((x) => (x as { id: string }).id === (v as { id: string }).id);
    const nextList = idx >= 0 ? list.map((x, i) => (i === idx ? v : x)) : [...list, v];
    this.snap = { ...this.snap, [c]: nextList };
    this.emit();
    await this.adapter.put(c, v as unknown as StoredRecord);
  }

  async upsertMany<C extends CollectionName>(c: C, recs: EntityOf<C>[]) {
    const vs = recs.map((r) => this.validate(c, r));
    const map = new Map((this.snap[c] as EntityOf<C>[]).map((x) => [(x as { id: string }).id, x]));
    for (const v of vs) map.set((v as { id: string }).id, v);
    this.snap = { ...this.snap, [c]: [...map.values()] };
    this.emit();
    await this.adapter.putMany(c, vs as unknown as StoredRecord[]);
  }

  async remove<C extends CollectionName>(c: C, id: string) {
    this.snap = { ...this.snap, [c]: (this.snap[c] as { id: string }[]).filter((x) => x.id !== id) };
    this.emit();
    await this.adapter.remove(c, id);
  }

  exportAll() {
    return { app: 'hypertrophy-os', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: this.snap };
  }

  /** Validate an entire backup before touching existing data. */
  validateBackup(json: unknown): { ok: true; data: Snapshot; schemaVersion: number } | { ok: false; errors: string[] } {
    const errors: string[] = [];
    const obj = json as { app?: string; schemaVersion?: number; data?: Record<string, unknown[]> };
    if (!obj || obj.app !== 'hypertrophy-os' || typeof obj.data !== 'object') return { ok: false, errors: ['Arquivo não é um backup do Hypertrophy OS.'] };
    const data = emptySnapshot();
    for (const c of COLLECTION_NAMES) {
      const rows = obj.data?.[c] ?? [];
      if (!Array.isArray(rows)) {
        errors.push(`${c}: formato inválido`);
        continue;
      }
      const ok: unknown[] = [];
      rows.forEach((row, i) => {
        const r = COLLECTIONS[c].safeParse(row);
        if (r.success) ok.push(r.data);
        else errors.push(`${c}[${i}]: ${r.error.issues[0]?.path.join('.')} ${r.error.issues[0]?.message}`);
      });
      (data as Record<string, unknown[]>)[c] = ok;
    }
    const schemaVersion = Number(obj.schemaVersion ?? 1);
    if (schemaVersion > SCHEMA_VERSION) errors.unshift(`Backup criado por uma versão mais nova do app (esquema v${schemaVersion}). Atualize o app antes de restaurar.`);
    return errors.length ? { ok: false, errors: errors.slice(0, 20) } : { ok: true, data, schemaVersion };
  }

  /** Replace everything with a validated backup, then run migrations newer than the backup. */
  async replaceAll(data: Snapshot, backupSchemaVersion = SCHEMA_VERSION) {
    await this.adapter.clearAll();
    for (const c of COLLECTION_NAMES) await this.adapter.putMany(c, (data[c] as unknown as StoredRecord[]) ?? []);
    await this.adapter.setMeta('schemaVersion', String(backupSchemaVersion));
    await this.init(this.adapter);
  }

  async wipe() {
    await this.adapter.clearAll();
    await migrate(this.adapter);
    await this.init(this.adapter);
  }
}

export const store = new Store();

export function useSnapshot(): Snapshot {
  return useSyncExternalStore(store.subscribe, () => store.snapshot);
}
