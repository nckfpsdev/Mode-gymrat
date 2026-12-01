import type { FoodLog, HydrationLog, NutritionPlanVersion, RecoveryCheckIn, SleepGoals, SleepLog, WorkoutSession, CustomExercise } from './schemas';
import { addDays, hoursSince } from './time';
import { sleepMetrics } from './sleep';
import { aggregate, logsToItems } from './nutrition';
import { MUSCLE_KEYS, exerciseById, lastTrainedByMuscle, type Muscle } from './training';

/**
 * Recovery estimate — an OPTIONAL, TRANSPARENT HEURISTIC wellness indicator.
 *
 * The weights and thresholds are illustrative product assumptions, NOT a
 * clinically validated measurement, and the score is NOT a percentage of
 * muscle recovery. Every component is normalised to 0–100:
 *
 *  sleep (35%)         60% duration vs. goal minimum + 40% subjective quality
 *  soreness (20%)      mean of inverted general soreness and physical energy
 *  workload (20%)      hours since last session, penalised for large sessions
 *  readiness (10%)     mean of mental energy, motivation, inverted stress
 *  nutrition (10%)     yesterday's energy and protein vs. targets
 *  hydration (5%)      yesterday's water vs. minimum target
 *
 * Required: today's morning check-in AND last night's sleep. Missing optional
 * components are dropped and the remaining weights re-normalised; if the
 * available weight is below 65% → "Dados insuficientes".
 * Unusual pain ALWAYS raises an alert that overrides a favourable reading.
 */

export const RECOVERY_WEIGHTS = { sleep: 0.35, soreness: 0.2, workload: 0.2, readiness: 0.1, nutrition: 0.1, hydration: 0.05 } as const;
export type RecoveryComponent = keyof typeof RECOVERY_WEIGHTS;

export const COMPONENT_LABELS: Record<RecoveryComponent, string> = {
  sleep: 'Sono (duração e qualidade)',
  soreness: 'Dor muscular e fadiga',
  workload: 'Carga de treino e descanso',
  readiness: 'Energia e prontidão',
  nutrition: 'Adesão nutricional (ontem)',
  hydration: 'Hidratação (ontem)',
};

export interface RecoveryResult {
  status: 'ok' | 'insufficient';
  score: number | null;
  band: 'favorable' | 'moderate' | 'reduced' | 'poor' | null;
  components: Partial<Record<RecoveryComponent, number>>;
  coverage: number;
  missing: string[];
  painAlert: string | null;
  notes: string[];
}

export const BAND_LABEL = {
  favorable: 'Indicadores favoráveis',
  moderate: 'Indicadores moderados',
  reduced: 'Indicadores reduzidos',
  poor: 'Indicadores baixos',
} as const;

const scale = (v: number, min: number, max: number) => Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100));

export interface RecoveryInput {
  today: string;
  now: Date;
  tz: string;
  checkins: RecoveryCheckIn[];
  sleep: SleepLog[];
  sessions: WorkoutSession[];
  foodLogs: FoodLog[];
  hydration: HydrationLog[];
  plan?: NutritionPlanVersion;
  sleepGoals: SleepGoals;
  hydrationMinMl: number;
}

export function computeRecovery(i: RecoveryInput): RecoveryResult {
  const components: Partial<Record<RecoveryComponent, number>> = {};
  const missing: string[] = [];
  const notes: string[] = [];
  const checkin = i.checkins.filter((c) => c.date === i.today && c.kind === 'morning').sort((a, b) => b.at.localeCompare(a.at))[0];
  const night = i.sleep.filter((s) => s.date === i.today && s.kind === 'main').sort((a, b) => b.finalWakeAt.localeCompare(a.finalWakeAt))[0];

  if (night) {
    const m = sleepMetrics(night, i.tz);
    const dur = scale(m.asleepMin, 0, i.sleepGoals.durationMinH * 60);
    const q = night.quality != null ? scale(night.quality, 1, 5) : checkin ? scale(checkin.rested, 1, 5) : null;
    components.sleep = q == null ? dur : dur * 0.6 + q * 0.4;
  } else missing.push('Sono da última noite');

  if (checkin) {
    components.soreness = (scale(4 - checkin.soreness, 0, 4) + scale(checkin.physicalEnergy, 1, 5)) / 2;
    components.readiness = (scale(checkin.mentalEnergy, 1, 5) + scale(checkin.motivation, 1, 5) + scale(6 - checkin.stress, 1, 5)) / 3;
  } else missing.push('Check-in matinal de hoje');

  // Workload: based on recorded sessions only.
  const recent = i.sessions
    .filter((s) => s.status === 'completed' && s.finishedAt)
    .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))[0];
  if (recent?.finishedAt) {
    const h = hoursSince(recent.finishedAt, i.now);
    const sets = recent.sets.filter((s) => s.type === 'working').length;
    let w = h < 24 ? 50 : h < 48 ? 75 : 95;
    if (sets > 20 && h < 48) w -= 10;
    components.workload = Math.max(0, w);
    notes.push(`Último treino: ${recent.name}, há ${Math.round(h)} h, ${sets} séries de trabalho.`);
  } else if (i.sessions.length === 0) {
    missing.push('Histórico de treinos (nenhum registrado)');
  } else {
    components.workload = 95;
  }

  const yesterday = addDays(i.today, -1);
  const yLogs = i.foodLogs.filter((l) => l.date === yesterday);
  if (yLogs.length && i.plan) {
    const v = aggregate(logsToItems(yLogs)).values;
    const e = Math.min(1, (v.energy_kcal ?? 0) / i.plan.kcal);
    const p = Math.min(1, (v.protein_g ?? 0) / i.plan.proteinG);
    components.nutrition = ((e + p) / 2) * 100;
  } else missing.push('Alimentação de ontem');

  const yWater = i.hydration.filter((h) => h.date === yesterday);
  if (yWater.length) components.hydration = scale(yWater.reduce((a, h) => a + h.ml, 0), 0, i.hydrationMinMl);
  else missing.push('Hidratação de ontem');

  const painAlert = checkin?.unusualPain
    ? `Dor incomum relatada${checkin.painNote ? `: “${checkin.painNote}”` : ''}. Nenhum índice substitui essa informação — evite treinar a região afetada e procure avaliação profissional se a dor persistir, piorar ou vier acompanhada de inchaço, perda de força ou formigamento.`
    : null;

  const present = Object.keys(components) as RecoveryComponent[];
  const coverage = present.reduce((a, k) => a + RECOVERY_WEIGHTS[k], 0);
  if (!checkin || !night || coverage < 0.65) {
    return { status: 'insufficient', score: null, band: null, components, coverage, missing, painAlert, notes };
  }
  const score = present.reduce((a, k) => a + (components[k]! * RECOVERY_WEIGHTS[k]) / coverage, 0);
  const band = score >= 80 ? 'favorable' : score >= 60 ? 'moderate' : score >= 40 ? 'reduced' : 'poor';
  return { status: 'ok', score: Math.round(score), band, components, coverage, missing, painAlert, notes };
}

// ───────────────────────────── Muscle map ─────────────────────────────

export type MuscleState = 'no_recent' | 'residual' | 'favorable' | 'sore' | 'insufficient';

export const MUSCLE_STATE_LABEL: Record<MuscleState, string> = {
  no_recent: 'Sem treino recente',
  residual: 'Possível fadiga residual',
  favorable: 'Indicadores favoráveis',
  sore: 'Dor relatada',
  insufficient: 'Dados insuficientes',
};

export interface MuscleStatus {
  muscle: Muscle;
  state: MuscleState;
  lastAt?: string;
  hoursAgo?: number;
  directSets: number;
  indirectSets: number;
  soreness?: number;
  weekDirect: number;
  weekIndirect: number;
  guidance: string;
}

/**
 * Heuristic muscle status. Never an exact "recovery %" or repair countdown.
 * - sore: user-reported soreness ≥ 1 today
 * - residual: trained < 48 h ago with ≥ 3 direct sets
 * - favorable: trained 48 h – 7 d ago, no soreness
 * - no_recent: nothing in 7 days
 * - insufficient: no sessions recorded at all
 */
export function muscleStatuses(sessions: WorkoutSession[], checkins: RecoveryCheckIn[], today: string, now: Date, custom: CustomExercise[] = []): MuscleStatus[] {
  const last = lastTrainedByMuscle(sessions, custom);
  const todays = checkins.filter((c) => c.date === today).sort((a, b) => b.at.localeCompare(a.at))[0];
  const from = addDays(today, -6);
  const week: Record<string, { d: number; i: number }> = {};
  for (const s of sessions) {
    if (s.status === 'abandoned' || s.date < from || s.date > today) continue;
    for (const set of s.sets) {
      if (set.type !== 'working') continue;
      const def = exerciseById(set.exerciseId, custom);
      if (!def) continue;
      for (const m of def.primary) (week[m] ??= { d: 0, i: 0 }).d++;
      for (const m of def.secondary) if (!def.primary.includes(m)) (week[m] ??= { d: 0, i: 0 }).i++;
    }
  }
  const anySessions = sessions.some((s) => s.status !== 'abandoned');
  return MUSCLE_KEYS.map((m) => {
    const l = last[m];
    const sore = todays?.muscleSoreness?.[m] ?? 0;
    const h = l ? hoursSince(l.at, now) : undefined;
    let state: MuscleState;
    if (sore >= 1) state = 'sore';
    else if (!anySessions) state = 'insufficient';
    else if (!l || (h ?? 999) > 24 * 7) state = 'no_recent';
    else if ((h ?? 0) < 48 && l.directSets >= 3) state = 'residual';
    else state = 'favorable';
    const guidance = {
      sore: sore >= 3 ? 'Dor intensa relatada: priorize descanso desta região; se for dor aguda ou articular, não treine e busque avaliação.' : 'Dor leve/moderada costuma ser compatível com treino leve; evite falha e volume alto nesta região hoje.',
      residual: 'Treinado recentemente com volume relevante. Sessões pesadas para este grupo costumam ser melhor distribuídas com ~48 h de intervalo.',
      favorable: 'Sem sinais registrados de fadiga residual.',
      no_recent: 'Sem treino direto nos últimos 7 dias.',
      insufficient: 'Registre treinos e check-ins para estimar.',
    }[state];
    return {
      muscle: m,
      state,
      lastAt: l?.at,
      hoursAgo: h,
      directSets: l?.directSets ?? 0,
      indirectSets: l?.indirectSets ?? 0,
      soreness: todays ? sore : undefined,
      weekDirect: week[m]?.d ?? 0,
      weekIndirect: week[m]?.i ?? 0,
      guidance,
    };
  });
}

// ───────────────────────────── Fatigue patterns ─────────────────────────────

export interface FatigueSignal {
  key: string;
  label: string;
  detail: string;
}

export interface FatigueAnalysis {
  signals: FatigueSignal[];
  suggestions: string[];
  enoughData: boolean;
}

/** Repeated patterns over 7–14 days. Never diagnoses overtraining syndrome; never changes the program. */
export function analyzeFatigue(i: { today: string; tz: string; checkins: RecoveryCheckIn[]; sleep: SleepLog[]; sessions: WorkoutSession[]; foodLogs: FoodLog[]; plan?: NutritionPlanVersion; sleepGoals: SleepGoals }): FatigueAnalysis {
  const from = addDays(i.today, -9);
  const ci = i.checkins.filter((c) => c.kind === 'morning' && c.date >= from);
  const nights = i.sleep.filter((s) => s.kind === 'main' && s.date >= from);
  const signals: FatigueSignal[] = [];
  const enoughData = ci.length >= 4 || nights.length >= 4;
  if (ci.filter((c) => c.soreness >= 3).length >= 3) signals.push({ key: 'soreness', label: 'Dor muscular persistente', detail: `${ci.filter((c) => c.soreness >= 3).length} manhãs com dor alta (3–4).` });
  const shortNights = nights.filter((n) => sleepMetrics(n, i.tz).asleepMin < i.sleepGoals.durationMinH * 60 - 60).length;
  if (shortNights >= 3) signals.push({ key: 'sleep', label: 'Sono abaixo da meta', detail: `${shortNights} noites com mais de 1 h abaixo da meta mínima.` });
  if (ci.filter((c) => c.motivation <= 2).length >= 3) signals.push({ key: 'motivation', label: 'Motivação reduzida', detail: 'Três ou mais manhãs com motivação baixa.' });
  if (ci.filter((c) => c.stress >= 4).length >= 3) signals.push({ key: 'stress', label: 'Estresse elevado', detail: 'Três ou mais manhãs com estresse alto.' });
  if (ci.filter((c) => c.physicalEnergy <= 2).length >= 3) signals.push({ key: 'energy', label: 'Energia física baixa', detail: 'Três ou mais manhãs com energia física baixa.' });
  const hard = i.sessions.filter((s) => s.date >= from && s.status === 'completed' && (s.difficulty ?? 0) >= 9).length;
  if (hard >= 3) signals.push({ key: 'intensity', label: 'Sessões muito intensas repetidas', detail: `${hard} sessões com esforço percebido ≥ 9/10.` });
  // Performance decline: e1RM drop across ≥ 2 exercises vs previous exposure
  const declines = performanceDeclines(i.sessions, from);
  if (declines >= 2) signals.push({ key: 'performance', label: 'Queda de desempenho', detail: `${declines} exercícios com queda no 1RM estimado em relação à sessão anterior.` });
  if (i.plan) {
    const days = Array.from({ length: 7 }, (_, k) => addDays(i.today, -k - 1));
    const low = days.filter((d) => {
      const ls = i.foodLogs.filter((l) => l.date === d);
      return ls.length && (aggregate(logsToItems(ls)).values.energy_kcal ?? 0) < i.plan!.kcal * 0.8;
    }).length;
    if (low >= 4) signals.push({ key: 'intake', label: 'Ingestão energética baixa', detail: `${low} dos últimos 7 dias abaixo de 80% da meta de energia (entre dias registrados).` });
  }
  const suggestions: string[] = [];
  if (signals.length >= 3) suggestions.push('Considere uma semana de deload: mantenha os exercícios, reduza ~40–50% das séries e trabalhe com mais repetições em reserva.');
  if (signals.length >= 2) suggestions.push('Revise a intensidade de hoje: termine as séries mais longe da falha (RIR 3–4).');
  if (signals.some((s) => s.key === 'sleep')) suggestions.push('Priorize o sono: antecipe o início da rotina noturna em 30 min nesta semana.');
  if (signals.some((s) => s.key === 'intake')) suggestions.push('Melhore a consistência alimentar, especialmente carboidratos ao redor dos treinos.');
  if (signals.some((s) => s.key === 'soreness')) suggestions.push('Aumente os intervalos de descanso entre séries e considere adicionar um dia de recuperação.');
  return { signals, suggestions, enoughData };
}

function performanceDeclines(sessions: WorkoutSession[], from: string): number {
  const byEx = new Map<string, { date: string; best: number }[]>();
  for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    if (s.status !== 'completed') continue;
    const best = new Map<string, number>();
    for (const set of s.sets) {
      if (set.type !== 'working') continue;
      const e = set.loadKg * (1 + (set.reps + (set.rir ?? 0)) / 30);
      best.set(set.exerciseId, Math.max(best.get(set.exerciseId) ?? 0, e));
    }
    for (const [k, v] of best) byEx.set(k, [...(byEx.get(k) ?? []), { date: s.date, best: v }]);
  }
  let declines = 0;
  for (const hist of byEx.values()) {
    const n = hist.length;
    if (n < 2 || hist[n - 1].date < from) continue;
    if (hist[n - 1].best < hist[n - 2].best * 0.95) declines++;
  }
  return declines;
}
