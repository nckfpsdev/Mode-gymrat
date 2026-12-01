import type { StorageAdapter } from './adapter';
import { initialData } from './seed';
import { CATALOG } from '@/data/catalog';

/**
 * App-level schema migrations. `schemaVersion` lives in the meta table.
 * Each migration must be idempotent and must never fabricate user history.
 */
export const SCHEMA_VERSION = 3;

type Migration = { to: number; run: (a: StorageAdapter) => Promise<void> };

const MIGRATIONS: Migration[] = [
  {
    to: 1,
    async run(a) {
      const existing = await a.getAll('profile');
      if (existing.length) return;
      const data = initialData();
      for (const [col, rows] of Object.entries(data)) await a.putMany(col, rows as { id: string }[]);
    },
  },
  // v2: verified commercial catalog. v3: remaining brands (DUX, Integralmédica, Nutrify,
  // Essential Nutrition, Vitafor, Optimum Nutrition). Both only insert missing ids and
  // never overwrite a product the user already has (possibly edited).
  { to: 2, run: addMissingCatalog },
  { to: 3, run: addMissingCatalog },
];

async function addMissingCatalog(a: StorageAdapter) {
  const existing = new Set((await a.getAll('supplementProducts')).map((p) => p.id));
  await a.putMany('supplementProducts', CATALOG.filter((p) => !existing.has(p.id)) as unknown as { id: string }[]);
}

export async function migrate(a: StorageAdapter): Promise<number> {
  const current = Number((await a.getMeta('schemaVersion')) ?? 0);
  for (const m of MIGRATIONS) {
    if (m.to > current) {
      await m.run(a);
      await a.setMeta('schemaVersion', String(m.to));
    }
  }
  return Number((await a.getMeta('schemaVersion')) ?? 0);
}
