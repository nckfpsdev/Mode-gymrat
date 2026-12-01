import type { ActivityLevel, UserProfile } from './schemas';
import { kcalFromMacros } from './nutrition';

/**
 * Metabolic ESTIMATES. None of these values are measurements.
 *
 * - BMR: Mifflin-St Jeor (Mifflin et al., 1990, PMID 2305711). In a systematic
 *   review it predicted resting metabolic rate within ±10% of measured values in
 *   ~70–80% of non-obese adults (Frankenfield et al., 2005, PMID 15883556) — so
 *   individual error of 150–250 kcal/day is common.
 * - TDEE: BMR × conventional activity factor. Activity factors are coarse
 *   categories, adding further uncertainty. The observed body-weight trend is the
 *   arbiter for adjustments, not this formula.
 */

export const ACTIVITY_FACTORS: Record<ActivityLevel, { factor: number; label: string; description: string }> = {
  sedentary: { factor: 1.2, label: 'Sedentário', description: 'Pouco ou nenhum exercício.' },
  light: { factor: 1.375, label: 'Leve', description: 'Exercício 1–3 dias/semana.' },
  moderate: { factor: 1.55, label: 'Moderado', description: 'Exercício 3–5 dias/semana.' },
  very: { factor: 1.725, label: 'Alto', description: 'Exercício intenso 6–7 dias/semana.' },
  extra: { factor: 1.9, label: 'Muito alto', description: 'Treino intenso diário + trabalho físico.' },
};

/** Assumed energy content of weight change during a lean gain phase (kcal/kg). */
export const KCAL_PER_KG_GAIN = 7000;

export function bmi(weightKg: number, heightCm: number): number {
  const h = heightCm / 100;
  return weightKg / (h * h);
}

export function bmiCategory(v: number): string {
  if (v < 18.5) return 'Abaixo da faixa de referência';
  if (v < 25) return 'Faixa de referência';
  if (v < 30) return 'Acima da faixa de referência';
  return 'Bem acima da faixa de referência';
}

export function mifflinStJeor(sex: 'male' | 'female', weightKg: number, heightCm: number, age: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

export function tdee(bmr: number, level: ActivityLevel): number {
  return bmr * ACTIVITY_FACTORS[level].factor;
}

export interface MetabolicEstimate {
  weightKg: number;
  bmi: number;
  bmr: number;
  tdee: number;
  tdeeRange: [number, number];
  activityFactor: number;
  proteinRangeG: [number, number];
  weeklyGainRangeKg: [number, number];
  surplusRangeKcal: [number, number];
}

export function estimate(profile: UserProfile, weightKg: number): MetabolicEstimate {
  const b = mifflinStJeor(profile.sex, weightKg, profile.heightCm, profile.age);
  const t = tdee(b, profile.activityLevel);
  const gain = weeklyGainRange(weightKg, profile.goalRateMinPct, profile.goalRateMaxPct);
  return {
    weightKg,
    bmi: bmi(weightKg, profile.heightCm),
    bmr: b,
    tdee: t,
    tdeeRange: [t * 0.9, t * 1.1],
    activityFactor: ACTIVITY_FACTORS[profile.activityLevel].factor,
    proteinRangeG: proteinRange(weightKg),
    weeklyGainRangeKg: gain,
    surplusRangeKcal: [surplusForWeeklyGain(gain[0]), surplusForWeeklyGain(gain[1])],
  };
}

/** Evidence-informed range for resistance-trained adults: 1.6–2.2 g/kg/day (Morton 2018; Jäger 2017). */
export function proteinRange(weightKg: number): [number, number] {
  return [1.6 * weightKg, 2.2 * weightKg];
}

export function weeklyGainRange(weightKg: number, minPct: number, maxPct: number): [number, number] {
  return [(weightKg * minPct) / 100, (weightKg * maxPct) / 100];
}

export function surplusForWeeklyGain(kgPerWeek: number): number {
  return (kgPerWeek * KCAL_PER_KG_GAIN) / 7;
}

export interface MacroPlan {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/**
 * Build a mathematically consistent plan: protein and fat are fixed in grams,
 * carbohydrates take the remaining energy, and the final kcal is recomputed from
 * the rounded macros so kcal === 4P + 4C + 9F exactly.
 */
export function buildPlan(targetKcal: number, proteinG: number, fatG: number): MacroPlan {
  const p = Math.round(proteinG);
  const f = Math.round(fatG);
  const c = Math.max(0, Math.round((targetKcal - p * 4 - f * 9) / 4));
  return { kcal: kcalFromMacros(p, c, f), proteinG: p, carbsG: c, fatG: f };
}

export interface GoalEta {
  weeks: number;
  date: string;
}

/** Projected goal date from an OBSERVED trend. Returns null unless gaining toward the goal. */
export function goalEta(currentAvgKg: number, goalKg: number, observedKgPerWeek: number, today: string): GoalEta | null {
  const remaining = goalKg - currentAvgKg;
  if (remaining <= 0 || observedKgPerWeek <= 0.01) return null;
  const weeks = remaining / observedKgPerWeek;
  if (weeks > 260) return null;
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Math.round(weeks * 7));
  return { weeks, date: d.toISOString().slice(0, 10) };
}
