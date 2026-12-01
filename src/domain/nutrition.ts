import type { Food, FoodLog, SupplementIntake } from './schemas';

/**
 * Nutrient aggregation with explicit data completeness.
 *
 * Rule: a nutrient that is unknown for a logged food contributes nothing to the
 * sum AND lowers that nutrient's completeness. Completeness is mass-weighted:
 * share of the logged quantity (g/ml) whose value for that nutrient is known.
 * The UI must show completeness next to every micronutrient total so that an
 * incomplete sum is never read as a low intake.
 */

export interface NutrientItem {
  nutrients: Record<string, number>;
  unknown?: string[];
  per: number;
  amount: number;
}

export interface NutrientTotals {
  /** Sum of known values. */
  values: Record<string, number>;
  /** Mass-weighted share (0–1) of logged amount with a known value, per nutrient. */
  completeness: Record<string, number>;
  /** Total logged amount (g/ml). */
  amount: number;
  items: number;
}

export function scaleNutrients(n: Record<string, number>, per: number, amount: number): Record<string, number> {
  const f = amount / per;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(n)) out[k] = v * f;
  return out;
}

export function aggregate(items: NutrientItem[], keys?: string[]): NutrientTotals {
  const values: Record<string, number> = {};
  const knownAmount: Record<string, number> = {};
  let amount = 0;
  const allKeys = new Set<string>(keys ?? []);
  for (const it of items) {
    for (const k of Object.keys(it.nutrients)) allKeys.add(k);
    for (const k of it.unknown ?? []) allKeys.add(k);
  }
  for (const it of items) {
    amount += it.amount;
    const unknown = new Set(it.unknown ?? []);
    for (const k of allKeys) {
      const v = it.nutrients[k];
      if (v == null || unknown.has(k)) continue;
      values[k] = (values[k] ?? 0) + (v * it.amount) / it.per;
      knownAmount[k] = (knownAmount[k] ?? 0) + it.amount;
    }
  }
  const completeness: Record<string, number> = {};
  for (const k of allKeys) completeness[k] = amount > 0 ? (knownAmount[k] ?? 0) / amount : 0;
  return { values, completeness, amount, items: items.length };
}

export function logsToItems(logs: FoodLog[]): NutrientItem[] {
  return logs.map((l) => ({
    nutrients: l.snapshot.nutrients,
    unknown: l.snapshot.unknown,
    per: l.snapshot.per,
    amount: l.amount,
  }));
}

export interface DayIntake {
  food: NutrientTotals;
  /** Nutrients from supplement intakes (label-based, per intake). */
  supplements: Record<string, number>;
  /** Food + supplements. Completeness refers to food only. */
  total: Record<string, number>;
  byMeal: Record<string, NutrientTotals>;
}

export function dayIntake(logs: FoodLog[], intakes: SupplementIntake[] = []): DayIntake {
  const food = aggregate(logsToItems(logs));
  const supplements: Record<string, number> = {};
  for (const i of intakes) {
    for (const [k, v] of Object.entries(i.nutrients)) supplements[k] = (supplements[k] ?? 0) + v;
  }
  const total: Record<string, number> = { ...food.values };
  for (const [k, v] of Object.entries(supplements)) total[k] = (total[k] ?? 0) + v;
  const byMeal: Record<string, NutrientTotals> = {};
  const groups = new Map<string, FoodLog[]>();
  for (const l of logs) groups.set(l.mealId, [...(groups.get(l.mealId) ?? []), l]);
  for (const [meal, ls] of groups) byMeal[meal] = aggregate(logsToItems(ls));
  return { food, supplements, total, byMeal };
}

/** Atwater general factors used by both TACO and Brazilian labels: 4/4/9. */
export function kcalFromMacros(proteinG: number, carbsG: number, fatG: number): number {
  return proteinG * 4 + carbsG * 4 + fatG * 9;
}

export interface MacroCheck {
  kcalFromMacros: number;
  difference: number;
  consistent: boolean;
}

export function checkMacroConsistency(kcal: number, p: number, c: number, f: number, tolerance = 1): MacroCheck {
  const fromMacros = kcalFromMacros(p, c, f);
  return { kcalFromMacros: fromMacros, difference: kcal - fromMacros, consistent: Math.abs(kcal - fromMacros) <= tolerance };
}

/**
 * Build a recipe food from ingredients. Nutrients are expressed per 100 g of the
 * finished recipe using the measured final (cooked) weight. A nutrient is marked
 * unknown when any ingredient with a non-zero amount has it unknown.
 */
export function buildRecipe(
  name: string,
  ingredients: { food: Food; grams: number }[],
  finalWeightG: number,
): Pick<Food, 'nutrients' | 'unknown' | 'per' | 'unit'> {
  const agg = aggregate(ingredients.map((i) => ({ nutrients: i.food.nutrients, unknown: i.food.unknown, per: i.food.per, amount: i.grams })));
  const unknown = Object.entries(agg.completeness)
    .filter(([, c]) => c < 0.9999)
    .map(([k]) => k);
  const nutrients: Record<string, number> = {};
  for (const [k, v] of Object.entries(agg.values)) {
    if (unknown.includes(k)) continue;
    nutrients[k] = round((v * 100) / finalWeightG, 3);
  }
  void name;
  return { nutrients, unknown, per: 100, unit: 'g' };
}

export function round(v: number, d = 1): number {
  const m = 10 ** d;
  return Math.round(v * m) / m;
}

/** Distinct foods logged — a simple diversity indicator. */
export function foodDiversity(logs: FoodLog[]): number {
  return new Set(logs.map((l) => l.snapshot.name)).size;
}

export function snapshotOf(food: Food): FoodLog['snapshot'] {
  return {
    name: food.name,
    category: food.category,
    brand: food.brand,
    per: food.per,
    unit: food.unit,
    nutrients: { ...food.nutrients },
    unknown: [...food.unknown],
    source: food.source,
    verification: food.verification,
    state: food.state,
  };
}

/** Is a food a fruit or vegetable (for the daily checklist)? Based on TACO categories. */
export function isFruitOrVeg(category: string): boolean {
  return /frutas|verduras|hortali/i.test(category);
}
