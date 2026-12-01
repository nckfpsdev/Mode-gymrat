import { describe, expect, it } from 'vitest';
import { dailyWeights, evaluateAdjustment, rollingAverage, weightTrend } from '../adaptive';
import { kcalFromMacros } from '../nutrition';
import { kcalDays, plan, profile, weights } from './fixtures';
import type { NutritionPlanVersion } from '../schemas';

const oldPlan: NutritionPlanVersion = { ...plan, createdAt: '2026-10-01T12:00:00.000Z', effectiveFrom: '2026-10-01' };

describe('rolling average', () => {
  it('needs ≥3 points inside the 7-day window', () => {
    const r = rollingAverage(dailyWeights(weights('2026-11-01', [64, 64.2, 64.4])));
    expect(r[0].avg7).toBeNull();
    expect(r[2].avg7).toBeCloseTo(64.2);
  });
  it('averages multiple weigh-ins on the same day first', () => {
    const d = dailyWeights([...weights('2026-11-01', [64]), { id: 'x', date: '2026-11-01', takenAt: 'x', weightKg: 65, source: 'manual' }]);
    expect(d[0].kg).toBe(64.5);
  });
});

describe('trend', () => {
  it('is null with too few points', () => {
    expect(weightTrend(dailyWeights(weights('2026-11-20', [64, 64.1, 64.2])), '2026-11-22')).toBeNull();
  });
  it('computes kg/week via least squares', () => {
    const vals = Array.from({ length: 14 }, (_, i) => 64 + i * (0.3 / 7));
    const t = weightTrend(dailyWeights(weights('2026-11-18', vals)), '2026-12-01')!;
    expect(t.kgPerWeek).toBeCloseTo(0.3, 3);
  });
});

describe('evaluateAdjustment', () => {
  const today = '2026-12-01';
  it('a single weight never triggers a change', () => {
    const e = evaluateAdjustment({ profile, plans: [oldPlan], measurements: weights('2026-12-01', [63.5]), logs: [], today });
    expect(e.status).toBe('insufficient_data');
    expect(e.proposal).toBeUndefined();
  });
  it('stalled weight + complete logs → +150 kcal proposal, macros consistent, protein kept', () => {
    const e = evaluateAdjustment({ profile, plans: [oldPlan], measurements: weights('2026-11-18', Array(14).fill(63.9)), logs: kcalDays('2026-11-18', 14, 2450), today });
    expect(e.status).toBe('below_range');
    const p = e.proposal!;
    expect(p.kcal).toBe(kcalFromMacros(p.proteinG, p.carbsG, p.fatG));
    expect(p.kcal - plan.kcal).toBeGreaterThanOrEqual(148);
    expect(p.kcal - plan.kcal).toBeLessThanOrEqual(152);
    expect(p.proteinG).toBe(125);
  });
  it('stalled weight but incomplete logs → improve logging, no proposal', () => {
    const e = evaluateAdjustment({ profile, plans: [oldPlan], measurements: weights('2026-11-18', Array(14).fill(63.9)), logs: kcalDays('2026-11-18', 5, 2450), today });
    expect(e.status).toBe('improve_logging');
    expect(e.proposal).toBeUndefined();
  });
  it('respects the 14-day cooldown after a plan change', () => {
    const recent = { ...plan, effectiveFrom: '2026-11-25' };
    const e = evaluateAdjustment({ profile, plans: [recent], measurements: weights('2026-11-18', Array(14).fill(63.9)), logs: kcalDays('2026-11-18', 14, 2450), today });
    expect(e.status).toBe('cooldown');
  });
  it('fast gain → negative adjustment', () => {
    const vals = Array.from({ length: 14 }, (_, i) => 64 + i * (0.8 / 7));
    const e = evaluateAdjustment({ profile, plans: [oldPlan], measurements: weights('2026-11-18', vals), logs: kcalDays('2026-11-18', 14, 2450), today });
    expect(e.status).toBe('above_range');
    expect(e.proposal!.kcal).toBeLessThan(plan.kcal);
  });
  it('within range → no proposal', () => {
    const vals = Array.from({ length: 14 }, (_, i) => 64 + i * (0.25 / 7));
    const e = evaluateAdjustment({ profile, plans: [oldPlan], measurements: weights('2026-11-18', vals), logs: kcalDays('2026-11-18', 14, 2450), today });
    expect(e.status).toBe('within_range');
  });
  it('reaching 68 kg triggers a goal review, not more gain', () => {
    const e = evaluateAdjustment({ profile, plans: [oldPlan], measurements: weights('2026-11-25', [68, 68.1, 68.2, 68.1]), logs: [], today });
    expect(e.status).toBe('goal_reached');
    expect(e.proposal!.source).toBe('goal_review');
    expect(e.proposal!.kcal).toBe(plan.kcal);
  });
  it('one pending proposal at a time', () => {
    const pending = { ...plan, id: 'p2', status: 'proposed' as const };
    const e = evaluateAdjustment({ profile, plans: [oldPlan, pending], measurements: weights('2026-11-18', Array(14).fill(63.9)), logs: kcalDays('2026-11-18', 14, 2450), today });
    expect(e.status).toBe('pending_proposal');
  });
});
