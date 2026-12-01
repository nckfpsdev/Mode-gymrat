import { describe, expect, it } from 'vitest';
import { adherence, combinedIntake, costPerActiveGram, creatineReference, intakeId, intakeNutrients, inventoryStatus, monthlyConsumption, monthlyCost, packageDurationDays, recommend } from '../supplements';
import { chicken, log, plan, profile, seed } from './fixtures';
import type { Food, SupplementIntake, SupplementPlan } from '../schemas';
import { addDays } from '../time';

const creatinePlan = seed.supplementPlans![0];

describe('creatine', () => {
  it('initial approved dose is 3 g/day, every day', () => {
    expect(creatinePlan.dose).toBe(3);
    expect(creatinePlan.doseUnit).toBe('g');
    expect(creatinePlan.everyDay).toBe(true);
  });
  it('reference 63.90 × 0.05 = 3.195 g, distinct from the approved dose', () => {
    const r = creatineReference(63.9, creatinePlan.dose);
    expect(r.mathematicalRefG).toBeCloseTo(3.195, 3);
    expect(r.approvedG).toBe(3);
  });
  it('weight changes never change the approved dose', () => {
    expect(creatineReference(68, creatinePlan.dose).approvedG).toBe(3);
    expect(creatineReference(68, creatinePlan.dose).mathematicalRefG).toBeCloseTo(3.4);
  });
  it('300 g package at 3 g/day lasts 100 days; ~90 g per 30 days', () => {
    expect(packageDurationDays(300, 3)).toBe(100);
    expect(monthlyConsumption(3)).toBe(90);
    expect(monthlyCost(90, 300, 3)).toBeCloseTo(27);
  });
  it('cost per gram of actual creatine, not per scoop', () => {
    // 5 g scoop containing 3 g creatine; 300 g package for R$ 90
    expect(costPerActiveGram(90, 300, 3, 5)).toBeCloseTo(0.5);
  });
  it('intake ids prevent duplicates per plan/day/slot', () => {
    expect(intakeId('p', '2026-12-01', 0)).toBe(intakeId('p', '2026-12-01', 0));
  });
  it('inventory and adherence', () => {
    const intakes: SupplementIntake[] = [0, 1, 2, 4].map((k) => ({ id: intakeId(creatinePlan.id, addDays('2026-11-01', k), 0), planId: creatinePlan.id, date: addDays('2026-11-01', k), slot: 0, takenAt: 'x', dose: 3, doseUnit: 'g', nutrients: { creatine_g: 3 } }));
    const st = inventoryStatus({ id: 'i', planId: creatinePlan.id, openedOn: '2026-11-01', packageAmount: 300, unit: 'g', active: true }, intakes, creatinePlan);
    expect(st.remaining).toBe(288);
    expect(st.daysLeft).toBe(96);
    const p = { ...creatinePlan, startedOn: '2026-11-01' };
    const a = adherence(p, intakes, '2026-11-05', 30);
    expect(a.taken).toBe(4);
    expect(a.days).toBe(5);
    expect(a.streak).toBe(1);
  });
  it('plain ingredient intake records the active amount', () => {
    expect(intakeNutrients(undefined, 3, 'g', 'creatine')).toEqual({ creatine_g: 3 });
  });
});

const proteinFood: Food = { ...chicken, id: 'p', nutrients: { energy_kcal: 400, protein_g: 100, carbs_g: 0, fat_g: 0 }, unknown: [] };
const days = (protein: number) => Array.from({ length: 5 }, (_, i) => log(proteinFood, protein, addDays('2026-11-26', i)));

describe('recommendation engine', () => {
  const input = (logs = days(100)) => ({ profile, plan, foodLogs: logs, intakes: [], plans: seed.supplementPlans!, products: [], today: '2026-12-01', weightKg: 63.9 });
  it('protein 100 g vs 125 g → whey is conditional with ~25 g remaining, food first', () => {
    const r = recommend(input()).find((x) => x.ingredient.id === 'whey_concentrate')!;
    expect(r.state).toBe('conditional');
    expect(r.headline).toContain('25');
    expect(r.foodFirst.length).toBeGreaterThan(0);
  });
  it('protein target met → whey unnecessary', () => {
    expect(recommend(input(days(126))).find((x) => x.ingredient.id === 'whey_concentrate')!.state).toBe('unnecessary');
  });
  it('insufficient logging → insufficient data', () => {
    expect(recommend(input([])).find((x) => x.ingredient.id === 'whey_concentrate')!.state).toBe('insufficient_data');
  });
  it('creatine is relevant; kidney condition → professional evaluation', () => {
    expect(recommend(input()).find((x) => x.ingredient.id === 'creatine')!.state).toBe('relevant');
    const r = recommend({ ...input(), profile: { ...profile, conditions: 'doença renal' } }).find((x) => x.ingredient.id === 'creatine')!;
    expect(r.state).toBe('professional');
  });
  it('stimulants are low priority for this sleep-focused profile; sleep compounds never recommended', () => {
    const rs = recommend(input());
    expect(rs.find((x) => x.ingredient.id === 'caffeine')!.state).toBe('unnecessary');
    expect(rs.find((x) => x.ingredient.id === 'melatonin')).toBeUndefined();
  });
  it('iron and vitamin D require professional evaluation', () => {
    const rs = recommend(input());
    expect(rs.find((x) => x.ingredient.id === 'iron')!.state).toBe('professional');
    expect(rs.find((x) => x.ingredient.id === 'vitamin_d3')!.state).toBe('professional');
  });
  it('flags combined intake above the UL (supplemental magnesium > 350 mg)', () => {
    const mg: SupplementPlan = { ...creatinePlan, id: 'mg', ingredientId: 'magnesium', name: 'Magnésio', dose: 400, doseUnit: 'mg' };
    const c = combinedIntake({ plans: [mg], products: [], foodLogs: [], today: '2026-12-01' });
    expect(c.excesses[0].key).toBe('magnesium_mg');
    const rs = recommend({ ...input(), plans: [mg] });
    expect(rs.find((x) => x.ingredient.id === 'magnesium')!.state).toBe('excess_risk');
  });
});
