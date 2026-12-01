import { describe, expect, it } from 'vitest';
import { bmi, buildPlan, estimate, mifflinStJeor, proteinRange, weeklyGainRange, goalEta } from '../metabolic';
import { kcalFromMacros } from '../nutrition';
import { profile } from './fixtures';

describe('initial 63.90 kg profile', () => {
  it('BMI ≈ 21.1', () => expect(bmi(63.9, 174)).toBeCloseTo(21.1, 1));
  it('Mifflin-St Jeor BMR = 1606.5 kcal', () => expect(mifflinStJeor('male', 63.9, 174, 25)).toBeCloseTo(1606.5, 1));
  it('protein range 1.6–2.2 g/kg = 102.2–140.6 g', () => {
    const [a, b] = proteinRange(63.9);
    expect(a).toBeCloseTo(102.24);
    expect(b).toBeCloseTo(140.58);
  });
  it('weekly gain 0.25–0.5% ≈ 160–320 g', () => {
    const [a, b] = weeklyGainRange(63.9, 0.25, 0.5);
    expect(a * 1000).toBeCloseTo(159.75);
    expect(b * 1000).toBeCloseTo(319.5);
  });
  it('estimate recalculates with new weight', () => {
    const e1 = estimate(profile, 63.9);
    const e2 = estimate(profile, 66);
    expect(e2.bmr - e1.bmr).toBeCloseTo(21);
    expect(e2.bmi).toBeGreaterThan(e1.bmi);
  });
});

describe('buildPlan', () => {
  it('always yields kcal === 4P + 4C + 9F', () => {
    for (const k of [2450, 2575, 2333, 2900]) {
      const p = buildPlan(k, 127.4, 71.2);
      expect(p.kcal).toBe(kcalFromMacros(p.proteinG, p.carbsG, p.fatG));
      expect(Math.abs(p.kcal - k)).toBeLessThanOrEqual(2);
    }
  });
});

describe('goal ETA', () => {
  it('requires a positive observed trend', () => {
    expect(goalEta(64, 68, 0, '2026-12-01')).toBeNull();
    expect(goalEta(64, 68, 0.25, '2026-12-01')?.weeks).toBeCloseTo(16);
  });
});
