import { describe, expect, it } from 'vitest';
import { aggregate, buildRecipe, checkMacroConsistency, dayIntake, kcalFromMacros, logsToItems, scaleNutrients } from '../nutrition';
import { chicken, log, rice, plan } from './fixtures';
import taco from '@/data/foods/taco.json';

describe('macro consistency', () => {
  it('initial plan: 125×4 + 330×4 + 70×9 = 2450 kcal', () => {
    expect(kcalFromMacros(125, 330, 70)).toBe(2450);
    expect(checkMacroConsistency(plan.kcal, plan.proteinG, plan.carbsG, plan.fatG).consistent).toBe(true);
  });
  it('flags inconsistent targets', () => {
    expect(checkMacroConsistency(2600, 125, 330, 70).consistent).toBe(false);
  });
});

describe('portion scaling', () => {
  it('scales per-100 g values to the logged amount', () => {
    const s = scaleNutrients(chicken.nutrients, 100, 150);
    expect(s.protein_g).toBeCloseTo(48);
    expect(s.energy_kcal).toBeCloseTo(238.5);
  });
});

describe('missing values are never zero', () => {
  it('unknown nutrients are excluded from sums and lower completeness', () => {
    const a = aggregate(logsToItems([log(chicken, 200), log(rice, 200)]));
    expect(a.values.protein_g).toBeCloseTo(64 + 5);
    expect(a.completeness.protein_g).toBe(1);
    // vitamin C unknown for both → no value, 0% completeness (NOT a zero intake)
    expect(a.values.vitamin_c_mg ?? null).toBeNull();
    expect(a.completeness.vitamin_c_mg).toBe(0);
  });
  it('partial completeness is mass-weighted', () => {
    const half = { ...rice, unknown: [] as string[], nutrients: { ...rice.nutrients, vitamin_c_mg: 10 } };
    const a = aggregate(logsToItems([log(chicken, 100), log(half, 300)]));
    expect(a.completeness.vitamin_c_mg).toBeCloseTo(0.75);
    expect(a.values.vitamin_c_mg).toBeCloseTo(30);
  });
});

describe('supplement integration', () => {
  it('adds supplement nutrients to totals without double counting food', () => {
    const d = dayIntake([log(chicken, 100)], [{ id: 'x', planId: 'p', date: '2026-12-01', slot: 0, takenAt: '2026-12-01T12:00:00Z', dose: 30, doseUnit: 'g', nutrients: { protein_g: 24 } }]);
    expect(d.food.values.protein_g).toBeCloseTo(32);
    expect(d.supplements.protein_g).toBe(24);
    expect(d.total.protein_g).toBeCloseTo(56);
  });
});

describe('history preservation', () => {
  it('logs keep a snapshot even if the food changes later', () => {
    const l = log(chicken, 100);
    chicken.nutrients.protein_g = 99;
    expect(l.snapshot.nutrients.protein_g).toBe(32);
    chicken.nutrients.protein_g = 32;
  });
});

describe('raw vs cooked', () => {
  it('TACO dataset distinguishes raw and cooked rice with different energy density', () => {
    const foods = (taco as { foods: { name: string; state: string; nutrients: Record<string, number> }[] }).foods;
    const raw = foods.find((f) => f.name === 'Arroz, tipo 1, cru')!;
    const cooked = foods.find((f) => f.name === 'Arroz, tipo 1, cozido')!;
    expect(raw.state).toBe('raw');
    expect(cooked.state).toBe('cooked');
    expect(raw.nutrients.energy_kcal).toBeGreaterThan(cooked.nutrients.energy_kcal * 2);
  });
  it('TACO "not analysed" cells are unknown, not zero', () => {
    const foods = (taco as { foods: { name: string; unknown: string[]; nutrients: Record<string, number> }[] }).foods;
    const rice1 = foods.find((f) => f.name === 'Arroz, tipo 1, cozido')!;
    expect(rice1.unknown).toContain('vitamin_c_mg');
    expect('vitamin_c_mg' in rice1.nutrients).toBe(false);
  });
});

describe('recipes', () => {
  it('computes per-100 g of cooked yield', () => {
    const r = buildRecipe('Frango com arroz', [{ food: chicken, grams: 200 }, { food: rice, grams: 300 }], 500);
    expect(r.nutrients.protein_g).toBeCloseTo((64 + 7.5) / 5, 2);
    expect(r.unknown).toContain('vitamin_c_mg');
  });
});
