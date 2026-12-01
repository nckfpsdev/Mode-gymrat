import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Store } from '@/state/store';
import { MemoryAdapter } from '@/storage/memory';
import { CATALOG } from '@/data/catalog';
import { productMetrics } from '../supplements';
import { makeCtx, checklist, dailyRecommendations, weeklyReport, currentWeight } from '../insights';
import { planNotifications, inQuietHours } from '@/native/notifications';
import { REFERENCES } from '@/data/references';
import { INGREDIENTS } from '@/data/ingredients';
import { EXERCISES } from '../training';
import { log, chicken } from './fixtures';

const NOW = new Date('2026-12-01T13:00:00Z'); // 10:00 in Fortaleza

async function fresh() {
  const s = new Store();
  await s.init(new MemoryAdapter());
  return s;
}

describe('migrations', () => {
  it('v2 adds the verified catalog without overwriting user edits', async () => {
    const s = await fresh();
    expect(s.snapshot.supplementProducts.map((p) => p.id).sort()).toEqual(CATALOG.map((p) => p.id).sort());
  });
});

describe('catalog metrics', () => {
  it('creatine cost per gram of actual creatine (Growth 250 g, R$ 49,90)', () => {
    const p = CATALOG.find((x) => x.id === 'cat_growth_creatina_250')!;
    expect(productMetrics(p).costPerActiveG).toBeCloseTo(49.9 / 250, 4);
  });
  it('whey protein % by weight = 24/30 = 80%', () => {
    const p = CATALOG.find((x) => x.id === 'cat_growth_whey_conc_1kg_natural')!;
    const m = productMetrics(p);
    expect(m.proteinPct).toBeCloseTo(80);
    expect(m.costPerProteinG).toBeCloseTo(179.9 / 800, 4);
  });
  it('a product without a verified label yields no fabricated metrics', () => {
    const p = CATALOG.find((x) => x.id === 'cat_max_creatina_300')!;
    expect(p.label).toBeUndefined();
    expect(productMetrics(p).costPerActiveG).toBeUndefined();
  });
});

describe('notifications', () => {
  it('quiet hours across midnight', () => {
    expect(inQuietHours('23:00', '22:00', '06:30')).toBe(true);
    expect(inQuietHours('06:00', '22:00', '06:30')).toBe(true);
    expect(inQuietHours('06:40', '22:00', '06:30')).toBe(false);
    expect(inQuietHours('21:45', '22:00', '06:30')).toBe(false);
  });
  it('nothing scheduled during the sleep period; disabled reminders skipped', async () => {
    const s = await fresh();
    const prefs = s.snapshot.preferences[0];
    const rem = s.snapshot.reminders.map((r) => ({ ...r, enabled: true }));
    rem.push({ ...rem[0], id: 'late', time: '23:30' });
    const plans = s.snapshot.supplementPlans.map((p) => ({ ...p, remindersEnabled: true }));
    const n = planNotifications(rem, prefs, plans);
    expect(n.some((x) => x.key.startsWith('late:'))).toBe(false);
    expect(n.filter((x) => x.key.startsWith('supp:supp_creatine')).length).toBe(7);
    expect(planNotifications(s.snapshot.reminders, prefs, s.snapshot.supplementPlans)).toHaveLength(0);
  });
});

describe('integrated intelligence', () => {
  it('fresh install: no fabricated data, check-in prompted, checklist waits for data', async () => {
    const s = await fresh();
    const c = makeCtx(s.snapshot, NOW)!;
    expect(currentWeight(c)).toMatchObject({ kg: 63.9, source: 'latest' });
    const recs = dailyRecommendations(c);
    expect(recs.map((r) => r.key)).toContain('checkin');
    const cl = checklist(c);
    expect(cl.find((i) => i.key === 'kcal')!.auto).toBeNull();
    expect(cl.find((i) => i.key === 'checkin')!.done).toBe(false);
  });
  it('protein gap message: 100 g logged vs 125 g target → ~25 g remaining', async () => {
    const s = await fresh();
    const food = { ...chicken, nutrients: { energy_kcal: 400, protein_g: 100, carbs_g: 0, fat_g: 0 }, unknown: [] };
    await s.upsert('foodLogs', log(food, 100, '2026-12-01'));
    const c = makeCtx(s.snapshot, NOW)!;
    const r = dailyRecommendations(c).find((x) => x.key === 'protein_gap')!;
    expect(r.body).toContain('100 g');
    expect(r.body).toContain('25 g');
  });
  it('manual checklist override wins over automatic state', async () => {
    const s = await fresh();
    await s.upsert('checklist', { id: '2026-12-01:water', date: '2026-12-01', task: 'water', done: true });
    const c = makeCtx(s.snapshot, NOW)!;
    const w = checklist(c).find((i) => i.key === 'water')!;
    expect(w.done).toBe(true);
    expect(w.overridden).toBe(true);
  });
  it('weekly report states missing data instead of conclusions', async () => {
    const s = await fresh();
    const r = weeklyReport(makeCtx(s.snapshot, NOW)!);
    expect(r.missing.length).toBeGreaterThan(0);
    expect(r.improvements).toHaveLength(0);
  });
});

describe('reference integrity', () => {
  it('every ingredient reference id resolves', () => {
    const ids = new Set(REFERENCES.map((r) => r.id));
    for (const i of INGREDIENTS) for (const r of i.refs) expect(ids.has(r), `${i.id} → ${r}`).toBe(true);
  });
  it('every exercise substitute exists', () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    for (const e of EXERCISES) for (const s of e.substitutes) expect(ids.has(s), `${e.id} → ${s}`).toBe(true);
  });
  it('PubMed references carry PMID and URL', () => {
    for (const r of REFERENCES.filter((x) => x.verification === 'pubmed_esummary')) {
      expect(r.pmid).toBeTruthy();
      expect(r.url).toMatch(/^https:\/\//);
    }
  });
});
