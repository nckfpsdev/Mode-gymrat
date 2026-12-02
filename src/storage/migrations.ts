import type { StorageAdapter } from './adapter';
import { initialData } from './seed';
import { CATALOG } from '@/data/catalog';

/**
 * App-level schema migrations. `schemaVersion` lives in the meta table.
 * Each migration must be idempotent and must never fabricate user history.
 */
export const SCHEMA_VERSION = 4;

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
  // v4: schedule moved to a 23:30 bedtime. Only values still equal to the previous
  // defaults are changed — anything the user edited is left untouched.
  { to: 4, run: shiftSleepSchedule },
];

const OLD_TO_NEW = {
  sleep: { bedtime: ['22:00', '23:30'], wake: ['06:30', '07:30'], caffeineCutoff: ['14:00', '15:30'] },
  quiet: { quietStart: ['22:00', '23:30'], quietEnd: ['06:30', '07:30'] },
  routine: { dim: ['20:30', '22:00'], shower: ['21:00', '22:30'], read: ['21:15', '22:45'], room: ['21:30', '23:00'], calm: ['21:45', '23:15'], bed: ['22:00', '23:30'], wake: ['06:30', '07:30'], light: ['06:40', '07:40'], water: ['06:45', '07:45'], move: ['06:50', '07:50'], breakfast: ['07:00', '08:00'], checkin: ['07:15', '08:15'] },
  reminders: { checkin: ['07:15', '08:15'], caffeine: ['13:45', '15:15'], routine: ['20:30', '22:00'], bedtime: ['21:45', '23:15'], measure: ['06:40', '07:40'], meal_breakfast: ['07:00', '08:00'] },
} as const;

type Rec = Record<string, unknown> & { id: string };

async function shiftSleepSchedule(a: StorageAdapter) {
  const [prefs] = (await a.getAll('preferences')) as Rec[];
  if (prefs) {
    const sleep = { ...(prefs.sleep as Record<string, string>) };
    for (const [k, [o, n]] of Object.entries(OLD_TO_NEW.sleep)) if (sleep[k] === o) sleep[k] = n;
    const next: Rec = { ...prefs, sleep };
    for (const [k, [o, n]] of Object.entries(OLD_TO_NEW.quiet)) if (next[k] === o) next[k] = n;
    const routine = (prefs.routine as { id: string; time: string; kind: string }[])
      .filter((r) => !(r.id === 'dinner' && r.kind === 'evening' && r.time === '19:00'))
      .map((r) => {
        const m = (OLD_TO_NEW.routine as Record<string, readonly string[]>)[r.id];
        return m && r.time === m[0] ? { ...r, time: m[1] } : r;
      });
    const meals = (prefs.meals as { id: string; time: string }[]).map((m) => (m.id === 'breakfast' && m.time === '07:00' ? { ...m, time: '08:00' } : m));
    await a.put('preferences', { ...next, routine, meals, updatedAt: new Date().toISOString() });
  }
  const reminders = (await a.getAll('reminders')) as (Rec & { time: string })[];
  const changed = reminders.flatMap((r) => {
    const m = (OLD_TO_NEW.reminders as Record<string, readonly string[]>)[r.id];
    return m && r.time === m[0] ? [{ ...r, time: m[1] }] : [];
  });
  await a.putMany('reminders', changed);
}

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
