import type { BodyMeasurement, Food, FoodLog, SleepLog } from '../schemas';
import { initialData } from '@/storage/seed';
import { snapshotOf } from '../nutrition';
import { addDays, zonedToInstant } from '../time';

export const TZ = 'America/Fortaleza';
export const seed = initialData(new Date('2026-12-01T12:00:00Z'));
export const profile = seed.profile![0];
export const prefs = seed.preferences![0];
export const plan = seed.nutritionPlans![0];

export const chicken: Food = {
  id: 'taco-chicken', name: 'Frango, peito, sem pele, grelhado', category: 'Carnes e derivados', state: 'cooked', per: 100, unit: 'g',
  nutrients: { energy_kcal: 159, protein_g: 32, fat_g: 2.5, carbs_g: 0, fiber_g: 0, iron_mg: 0.3, vitamin_c_mg: 0 },
  traces: [], notApplicable: ['fiber_g'], unknown: ['vitamin_c_mg'], portions: [], source: 'taco', verification: 'reference_table',
};
export const rice: Food = {
  id: 'taco-rice', name: 'Arroz, tipo 1, cozido', category: 'Cereais e derivados', state: 'cooked', per: 100, unit: 'g',
  nutrients: { energy_kcal: 128, protein_g: 2.5, fat_g: 0.2, carbs_g: 28.1, fiber_g: 1.6, iron_mg: 0.1 }, traces: [], notApplicable: [], unknown: ['vitamin_c_mg'],
  portions: [], source: 'taco', verification: 'reference_table',
};

let n = 0;
export function log(food: Food, amount: number, date = '2026-12-01', mealId = 'lunch'): FoodLog {
  return { id: `log${++n}`, date, mealId, foodId: food.id, snapshot: snapshotOf(food), amount, createdAt: `${date}T15:00:00.000Z` };
}

export function weights(start: string, values: number[]): BodyMeasurement[] {
  return values.map((w, i) => ({ id: `w${i}`, date: addDays(start, i), takenAt: `${addDays(start, i)}T09:00:00.000Z`, weightKg: w, source: 'manual' as const }));
}

/** Food logs reaching ~kcal per day for each day in range (pure kcal food for testing). */
export function kcalDays(start: string, days: number, kcal: number): FoodLog[] {
  const food: Food = { ...rice, id: 'k', nutrients: { energy_kcal: 100, protein_g: 5, carbs_g: 15, fat_g: 2 } };
  return Array.from({ length: days }, (_, i) => log(food, kcal, addDays(start, i)));
}

export function night(wakeDate: string, tried: string, wake: string, extra: Partial<SleepLog> = {}): SleepLog {
  const prev = addDays(wakeDate, -1);
  const t = zonedToInstant(tried >= '12:00' ? prev : wakeDate, tried, TZ).toISOString();
  const w = zonedToInstant(wakeDate, wake, TZ).toISOString();
  return {
    id: `s_${wakeDate}`, date: wakeDate, kind: 'main', inBedAt: t, triedSleepAt: t, latencyMin: 0, awakenings: 0, awakeMin: 0, finalWakeAt: w, outOfBedAt: w,
    headache: false, snoring: 'unknown', breathingInterruptions: 'unknown', alcohol: false, eveningTraining: false, screensLate: false, lightNoise: false, source: 'manual', ...extra,
  };
}
