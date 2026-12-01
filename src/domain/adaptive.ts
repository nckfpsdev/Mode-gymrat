import type { BodyMeasurement, FoodLog, NutritionPlanVersion, UserProfile } from './schemas';
import { addDays, daysBetween, lastNDays } from './time';
import { aggregate, logsToItems } from './nutrition';
import { buildPlan, estimate } from './metabolic';

/**
 * Adaptive nutrition engine (deterministic, explainable).
 *
 * Inputs: body-weight entries, food logs, the active plan and the profile.
 * Output: an evaluation and, when justified, a PROPOSED plan version. Proposals
 * are never applied automatically — the user approves, rejects or edits them.
 *
 * Guards against over-reacting to noise:
 *  - Uses daily means → 7-day rolling average → least-squares trend over 14 days.
 *  - Requires ≥ 6 weigh-in days spanning ≥ 10 days for any trend.
 *  - Requires ≥ 70% of days with apparently complete food logs before calling
 *    a stall "real" (otherwise suggests improving logging first).
 *  - 14-day cooldown after any plan change; one pending proposal at a time.
 *  - A single weigh-in never changes anything.
 *  - Reaching the goal weight triggers a goal review, never "keep gaining".
 */

export interface DailyWeight {
  date: string;
  kg: number;
  n: number;
}

export function dailyWeights(measurements: BodyMeasurement[]): DailyWeight[] {
  const map = new Map<string, number[]>();
  for (const m of measurements) {
    if (m.weightKg == null) continue;
    map.set(m.date, [...(map.get(m.date) ?? []), m.weightKg]);
  }
  return [...map.entries()]
    .map(([date, ws]) => ({ date, kg: ws.reduce((a, b) => a + b, 0) / ws.length, n: ws.length }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface RollingPoint {
  date: string;
  kg: number;
  avg7: number | null;
}

/** 7-day trailing mean; requires ≥ 3 weigh-in days inside the window. */
export function rollingAverage(daily: DailyWeight[], window = 7, minPoints = 3): RollingPoint[] {
  return daily.map((d) => {
    const from = addDays(d.date, -(window - 1));
    const pts = daily.filter((x) => x.date >= from && x.date <= d.date);
    return { date: d.date, kg: d.kg, avg7: pts.length >= minPoints ? pts.reduce((a, b) => a + b.kg, 0) / pts.length : null };
  });
}

export function latestAverage(daily: DailyWeight[], today: string): number | null {
  const from = addDays(today, -6);
  const pts = daily.filter((x) => x.date >= from && x.date <= today);
  if (pts.length >= 3) return pts.reduce((a, b) => a + b.kg, 0) / pts.length;
  return null;
}

export interface Trend {
  kgPerWeek: number;
  pctPerWeek: number;
  points: number;
  spanDays: number;
  r2: number;
  meanKg: number;
}

/** Least-squares slope of daily weights within the window ending `today`. */
export function weightTrend(daily: DailyWeight[], today: string, windowDays = 14): Trend | null {
  const from = addDays(today, -(windowDays - 1));
  const pts = daily.filter((d) => d.date >= from && d.date <= today);
  if (pts.length < 6) return null;
  const span = daysBetween(pts[0].date, pts[pts.length - 1].date);
  if (span < 10) return null;
  const xs = pts.map((p) => daysBetween(from, p.date));
  const ys = pts.map((p) => p.kg);
  const n = pts.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  const slope = sxx === 0 ? 0 : sxy / sxx;
  const r2 = sxx === 0 || syy === 0 ? 0 : (sxy * sxy) / (sxx * syy);
  return { kgPerWeek: slope * 7, pctPerWeek: ((slope * 7) / my) * 100, points: n, spanDays: span, r2, meanKg: my };
}

/** Share of days in the window whose logged energy reached ≥ 60% of the target (proxy for complete logging). */
export function loggingCompleteness(logs: FoodLog[], today: string, days: number, targetKcal: number): { ratio: number; loggedDays: number; avgKcal: number | null } {
  const window = lastNDays(today, days);
  let logged = 0;
  let kcalSum = 0;
  for (const d of window) {
    const dayLogs = logs.filter((l) => l.date === d);
    if (!dayLogs.length) continue;
    const kcal = aggregate(logsToItems(dayLogs)).values.energy_kcal ?? 0;
    if (kcal >= targetKcal * 0.6) {
      logged++;
      kcalSum += kcal;
    }
  }
  return { ratio: logged / days, loggedDays: logged, avgKcal: logged ? kcalSum / logged : null };
}

export type AdjustmentStatus =
  | 'insufficient_data'
  | 'within_range'
  | 'below_range'
  | 'above_range'
  | 'improve_logging'
  | 'cooldown'
  | 'pending_proposal'
  | 'goal_reached';

export interface AdjustmentEvaluation {
  status: AdjustmentStatus;
  title: string;
  explanation: string;
  evidence: string[];
  limitations: string[];
  confidence: 'baixa' | 'moderada' | 'alta';
  trend: Trend | null;
  avg7: number | null;
  logging: { ratio: number; loggedDays: number; avgKcal: number | null };
  proposal?: Omit<NutritionPlanVersion, 'id' | 'createdAt' | 'status'>;
}

export interface EvaluateInput {
  profile: UserProfile;
  plans: NutritionPlanVersion[];
  measurements: BodyMeasurement[];
  logs: FoodLog[];
  today: string;
}

const fmt = (n: number, d = 2) => n.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d });

export function activePlan(plans: NutritionPlanVersion[]): NutritionPlanVersion | undefined {
  return plans.filter((p) => p.status === 'active').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

export function evaluateAdjustment({ profile, plans, measurements, logs, today }: EvaluateInput): AdjustmentEvaluation {
  const plan = activePlan(plans);
  const daily = dailyWeights(measurements);
  const trend = weightTrend(daily, today, 14);
  const avg7 = latestAverage(daily, today);
  const logging = loggingCompleteness(logs, today, 14, plan?.kcal ?? 2000);
  const limitations = [
    'Variações diárias de água, glicogênio, conteúdo intestinal, sódio e creatina podem mascarar a tendência real.',
    'Ganho de peso não equivale a ganho exclusivo de massa muscular.',
    `A conversão de ${'7.000'} kcal por kg é uma suposição aproximada.`,
  ];
  const base = { trend, avg7, logging, limitations };
  const evidence: string[] = [];
  if (trend) {
    evidence.push(
      `Tendência de 14 dias: ${trend.kgPerWeek >= 0 ? '+' : ''}${fmt(trend.kgPerWeek)} kg/semana (${fmt(trend.pctPerWeek)}% do peso), ${trend.points} pesagens em ${trend.spanDays} dias.`,
    );
  }
  if (avg7 != null) evidence.push(`Média móvel de 7 dias: ${fmt(avg7)} kg.`);
  evidence.push(`Registros alimentares aparentemente completos: ${logging.loggedDays} de 14 dias (${Math.round(logging.ratio * 100)}%).`);

  if (!plan) {
    return { ...base, status: 'insufficient_data', title: 'Nenhum plano ativo', explanation: 'Aprove um plano nutricional para que o motor possa avaliar ajustes.', evidence, confidence: 'baixa' };
  }

  if (avg7 != null && avg7 >= profile.goalWeightKg) {
    return {
      ...base,
      status: 'goal_reached',
      title: 'Meta de peso alcançada — hora de revisar o objetivo',
      explanation: `Sua média de 7 dias (${fmt(avg7)} kg) alcançou a meta de ${fmt(profile.goalWeightKg, 1)} kg. O sistema não recomenda continuar ganhando peso automaticamente. Revise: manter o peso, definir nova meta, ou ajustar composição corporal com orientação.`,
      evidence,
      confidence: 'moderada',
      proposal: {
        source: 'goal_review',
        kcal: plan.kcal,
        proteinG: plan.proteinG,
        carbsG: plan.carbsG,
        fatG: plan.fatG,
        fiberMinG: plan.fiberMinG,
        fiberMaxG: plan.fiberMaxG,
        reason: 'Revisão de objetivo: meta de peso alcançada. Valores mantidos até sua decisão.',
        evidence,
        basis: { weightKg: avg7, trendKgPerWeek: trend?.kgPerWeek },
        previousId: plan.id,
      },
    };
  }

  if (!trend) {
    return {
      ...base,
      status: 'insufficient_data',
      title: 'Dados insuficientes para avaliar a tendência',
      explanation: 'São necessárias pelo menos 6 pesagens distribuídas em 10+ dias dentro das últimas 2 semanas. Pese-se em condições parecidas (ao acordar, após ir ao banheiro, antes de comer).',
      evidence,
      confidence: 'baixa',
    };
  }

  const pending = plans.find((p) => p.status === 'proposed');
  if (pending) {
    return { ...base, status: 'pending_proposal', title: 'Há uma proposta aguardando sua decisão', explanation: 'Aprove, rejeite ou ajuste a proposta atual antes de uma nova avaliação.', evidence, confidence: 'moderada' };
  }

  const lastChange = plan.effectiveFrom ?? plan.createdAt.slice(0, 10);
  const sinceChange = daysBetween(lastChange, today);
  const est = estimate(profile, avg7 ?? trend.meanKg);
  const [minKg, maxKg] = est.weeklyGainRangeKg;
  const confidence = trend.points >= 10 && logging.ratio >= 0.8 ? 'alta' : 'moderada';

  let direction: 'below' | 'above' | 'within' = 'within';
  if (trend.kgPerWeek < minKg) direction = 'below';
  else if (trend.kgPerWeek > maxKg) direction = 'above';

  const rangeTxt = `${fmt(minKg * 1000, 0)}–${fmt(maxKg * 1000, 0)} g/semana`;

  if (direction === 'within') {
    return { ...base, status: 'within_range', title: 'Evolução dentro da faixa escolhida', explanation: `A tendência está dentro da faixa de ${rangeTxt}. Nenhum ajuste é sugerido.`, evidence, confidence };
  }

  if (sinceChange < 14) {
    return {
      ...base,
      status: 'cooldown',
      title: 'Aguardando efeito do último ajuste',
      explanation: `O plano atual está em vigor há ${sinceChange} dia(s). Ajustes são avaliados somente após 14 dias para não reagir a flutuações.`,
      evidence,
      confidence: 'moderada',
    };
  }

  if (logging.ratio < 0.7) {
    return {
      ...base,
      status: 'improve_logging',
      title: direction === 'below' ? 'Ganho abaixo da faixa — mas os registros estão incompletos' : 'Ganho acima da faixa — mas os registros estão incompletos',
      explanation: 'Antes de mudar as metas, registre a alimentação de forma completa por mais alguns dias. Sem isso não é possível distinguir "comer pouco" de "meta insuficiente".',
      evidence,
      confidence: 'baixa',
    };
  }

  const weight = avg7 ?? trend.meanKg;
  const gPerKg = Math.min(2.2, Math.max(1.6, plan.proteinG / (plan.basis?.weightKg ?? profile.baselineWeightKg ?? weight)));
  const proteinG = gPerKg * weight;
  const fatG = Math.max(plan.fatG, 0.6 * weight);
  let delta: number;
  let reason: string;
  if (direction === 'below') {
    delta = trend.kgPerWeek <= 0 ? 150 : 100;
    reason = `Tendência de ${fmt(trend.kgPerWeek * 1000, 0)} g/semana, abaixo da faixa de ${rangeTxt}, com registros consistentes. Sugestão: +${delta} kcal/dia, principalmente via carboidratos.`;
  } else {
    delta = trend.kgPerWeek > maxKg * 1.5 ? -150 : -100;
    reason = `Tendência de ${fmt(trend.kgPerWeek * 1000, 0)} g/semana, acima da faixa de ${rangeTxt}. Sugestão: ${delta} kcal/dia para reduzir o ganho de gordura.`;
  }
  const next = buildPlan(plan.kcal + delta, proteinG, fatG);
  return {
    ...base,
    status: direction === 'below' ? 'below_range' : 'above_range',
    title: direction === 'below' ? 'Ganho abaixo da faixa escolhida' : 'Ganho acima da faixa escolhida',
    explanation: reason,
    evidence,
    confidence,
    proposal: {
      source: 'adaptive',
      ...next,
      fiberMinG: plan.fiberMinG,
      fiberMaxG: plan.fiberMaxG,
      reason,
      evidence,
      basis: { weightKg: weight, trendKgPerWeek: trend.kgPerWeek, tdeeKcal: Math.round(est.tdee), loggingCompleteness: logging.ratio },
      previousId: plan.id,
    },
  };
}
