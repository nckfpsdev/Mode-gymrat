import { SCHEMA_VERSION } from '@/storage/migrations';
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Store } from '@/state/store';
import { MemoryAdapter } from '@/storage/memory';
import { IndexedDbAdapter } from '@/storage/indexeddb';

describe('store', () => {
  it('seeds the 63.90 kg baseline once — no fabricated history, never 56 kg', async () => {
    const s = new Store();
    await s.init(new MemoryAdapter());
    const ms = s.snapshot.measurements;
    expect(ms).toHaveLength(1);
    expect(ms[0].weightKg).toBe(63.9);
    expect(JSON.stringify(s.snapshot)).not.toMatch(/"weightKg":56\b/);
    expect(s.snapshot.nutritionPlans[0].kcal).toBe(2450);
  });
  it('rejects invalid records', async () => {
    const s = new Store();
    await s.init(new MemoryAdapter());
    await expect(s.upsert('hydration', { id: 'h', date: 'bad', at: 'x', ml: -1, kind: 'water' } as never)).rejects.toThrow();
  });
  it('persists through IndexedDB and reloads', async () => {
    const a = new IndexedDbAdapter('test-db');
    const s = new Store();
    await s.init(a);
    await s.upsert('hydration', { id: 'h1', date: '2026-12-01', at: '2026-12-01T12:00:00.000Z', ml: 500, kind: 'water' });
    const s2 = new Store();
    const a2 = new IndexedDbAdapter('test-db');
    await s2.init(a2);
    expect(s2.snapshot.hydration.map((h) => h.ml)).toEqual([500]);
    expect(s2.snapshot.profile).toHaveLength(1); // migration did not re-seed
  });
  it('backup round-trip validates before replacing', async () => {
    const s = new Store();
    await s.init(new MemoryAdapter());
    const backup = JSON.parse(JSON.stringify(s.exportAll()));
    expect(s.validateBackup(backup).ok).toBe(true);
    expect(s.validateBackup({ app: 'x' }).ok).toBe(false);
    backup.data.hydration = [{ id: 'bad' }];
    expect(s.validateBackup(backup).ok).toBe(false);
  });
});

describe('restore and migrations', () => {
  it('restoring an older (v2) backup runs pending migrations afterwards', async () => {
    const s = new Store();
    await s.init(new MemoryAdapter());
    const backup = JSON.parse(JSON.stringify(s.exportAll()));
    backup.schemaVersion = 2;
    backup.data.supplementProducts = backup.data.supplementProducts.filter((p: { id: string }) => !p.id.startsWith('cat_dux'));
    const v = s.validateBackup(backup);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    await s.replaceAll(v.data, v.schemaVersion);
    expect(s.snapshot.supplementProducts.some((p) => p.id === 'cat_dux_creatina_300')).toBe(true);
    expect(await s.adapter.getMeta('schemaVersion')).toBe(String(SCHEMA_VERSION));
  });
  it('rejects backups from a newer app version', async () => {
    const s = new Store();
    await s.init(new MemoryAdapter());
    const backup = JSON.parse(JSON.stringify(s.exportAll()));
    backup.schemaVersion = 99;
    expect(s.validateBackup(backup).ok).toBe(false);
  });
});

describe('v4 sleep schedule migration', () => {
  it('moves untouched defaults to the 23:30 schedule and keeps user edits', async () => {
    const a = new MemoryAdapter();
    const s0 = new Store();
    await s0.init(a);
    // simulate a v3 install with the old defaults, where the user had edited the wake time
    const p = s0.snapshot.preferences[0];
    await a.put('preferences', { ...p, sleep: { ...p.sleep, bedtime: '22:00', wake: '06:00', caffeineCutoff: '14:00' }, quietStart: '22:00', quietEnd: '06:30',
      routine: [{ id: 'dinner', time: '19:00', label: 'Jantar', kind: 'evening' }, { id: 'bed', time: '22:00', label: 'Deitar', kind: 'evening' }] } as never);
    await a.put('reminders', { ...s0.snapshot.reminders.find((r) => r.id === 'bedtime')!, time: '21:45' } as never);
    await a.setMeta('schemaVersion', '3');
    const s = new Store();
    await s.init(a);
    const prefs = s.snapshot.preferences[0];
    expect(prefs.sleep.bedtime).toBe('23:30');
    expect(prefs.sleep.caffeineCutoff).toBe('15:30');
    expect(prefs.sleep.wake).toBe('06:00'); // user edit preserved
    expect(prefs.quietStart).toBe('23:30');
    expect(prefs.routine.map((r) => r.id)).toEqual(['bed']);
    expect(prefs.routine[0].time).toBe('23:30');
    expect(s.snapshot.reminders.find((r) => r.id === 'bedtime')!.time).toBe('23:15');
  });
  it('fresh installs use the 23:30 schedule', async () => {
    const s = new Store();
    await s.init(new MemoryAdapter());
    expect(s.snapshot.preferences[0].sleep).toMatchObject({ bedtime: '23:30', wake: '07:30', caffeineCutoff: '15:30' });
  });
});
