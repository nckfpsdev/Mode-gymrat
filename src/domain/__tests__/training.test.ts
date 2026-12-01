import { describe, expect, it } from 'vitest';
import { DEFAULT_VOLUME_TARGETS, EXERCISE_INDEX, adaptPlanned, defaultTemplates, estimate1RM, exerciseHistory, performedVolume, plannedWeeklyVolume, suggestProgression, personalRecords } from '../training';
import type { WorkoutSession } from '../schemas';

describe('weekly volume of the default program', () => {
  const vol = plannedWeeklyVolume(defaultTemplates());
  for (const [g, t] of Object.entries(DEFAULT_VOLUME_TARGETS)) {
    it(`${g}: direct sets within ${t.min}–${t.max}`, () => {
      expect(vol[g].direct).toBeGreaterThanOrEqual(t.min);
      expect(vol[g].direct).toBeLessThanOrEqual(t.max);
    });
  }
  it('distinguishes indirect work (biceps get indirect sets from rows/pulldowns)', () => {
    expect(vol.biceps.indirect).toBeGreaterThan(0);
    expect(vol.biceps.fractional).toBeCloseTo(vol.biceps.direct + vol.biceps.indirect * 0.5);
  });
  it('a multi-muscle back exercise counts once for the back group', () => {
    expect(vol.back.direct).toBe(11);
  });
  it('adaptation mode reduces volume and raises RIR', () => {
    const a = plannedWeeklyVolume(defaultTemplates(), true);
    for (const g of Object.keys(DEFAULT_VOLUME_TARGETS)) expect(a[g].direct).toBeLessThanOrEqual(vol[g].direct);
    const p = adaptPlanned(defaultTemplates()[0].exercises[0], true);
    expect(p.rirTarget).toBeGreaterThanOrEqual(3);
  });
  it('every templated exercise exists in the library', () => {
    for (const t of defaultTemplates()) for (const e of t.exercises) expect(EXERCISE_INDEX[e.exerciseId]).toBeDefined();
  });
});

const sess = (date: string, sets: [string, number, number, number?][], status: WorkoutSession['status'] = 'completed'): WorkoutSession => ({
  id: `s${date}`, date, templateId: 'upper_a', name: 'Upper A', startedAt: `${date}T19:00:00.000Z`, finishedAt: `${date}T20:00:00.000Z`, status, substitutions: {}, source: 'manual',
  sets: sets.map(([exerciseId, loadKg, reps, rir], i) => ({ id: `${date}${i}`, exerciseId, type: 'working', loadKg, reps, rir, completedAt: `${date}T19:10:00.000Z` })),
});

describe('strength', () => {
  it('Epley e1RM with RIR', () => {
    expect(estimate1RM(100, 5, 0)).toBeCloseTo(116.67, 1);
    expect(estimate1RM(100, 5, 2)).toBeCloseTo(123.33, 1);
    expect(estimate1RM(50, 15, 0)).toBeNull();
  });
  it('performed volume ignores warm-ups and abandoned sessions', () => {
    const s1 = sess('2026-11-30', [['barbell_curl', 30, 10, 2], ['barbell_curl', 30, 10, 2]]);
    s1.sets.push({ id: 'w', exerciseId: 'barbell_curl', type: 'warmup', loadKg: 15, reps: 10, completedAt: 'x' });
    const s2 = sess('2026-12-01', [['barbell_curl', 30, 10]], 'abandoned');
    const v = performedVolume([s1, s2], '2026-11-24', '2026-12-01');
    expect(v.biceps.direct).toBe(2);
    expect(v.forearms.indirect).toBe(2);
  });
  it('progression: all sets at top of range with RIR → add increment', () => {
    const planned = { id: 'barbell_curl', exerciseId: 'barbell_curl', sets: 2, repMin: 8, repMax: 12, rirTarget: 2, restSec: 90 };
    const h = exerciseHistory([sess('2026-11-30', [['barbell_curl', 30, 12, 2], ['barbell_curl', 30, 12, 2]])], 'barbell_curl');
    const s = suggestProgression(planned, h[h.length - 1], EXERCISE_INDEX.barbell_curl, false);
    expect(s.action).toBe('increase_load');
    expect(s.loadKg).toBe(31);
  });
  it('progression is held when recovery is reduced', () => {
    const planned = { id: 'x', exerciseId: 'barbell_curl', sets: 2, repMin: 8, repMax: 12, rirTarget: 2, restSec: 90 };
    const h = exerciseHistory([sess('2026-11-30', [['barbell_curl', 30, 12, 2], ['barbell_curl', 30, 12, 2]])], 'barbell_curl');
    expect(suggestProgression(planned, h[0], EXERCISE_INDEX.barbell_curl, true).action).toBe('hold_recovery');
  });
  it('personal records', () => {
    const pr = personalRecords([sess('2026-11-28', [['bench_press', 60, 8, 2]]), sess('2026-11-30', [['bench_press', 62.5, 8, 1]])]);
    expect(pr.bench_press.load?.value).toBe(62.5);
    expect(pr.bench_press.e1rm?.date).toBe('2026-11-30');
  });
});
