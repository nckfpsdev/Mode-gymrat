import type { CaffeineLog, RecoveryCheckIn, SleepGoals, SleepLog, WorkoutSession } from './schemas';
import { addDays, clockTime, hm, minutesBetween, zonedToInstant } from './time';

/**
 * Sleep calculations from a manual diary (or device import).
 *
 *  time in bed       = out of bed − into bed
 *  sleep opportunity = final wake − attempted sleep
 *  estimated sleep   = opportunity − onset latency − awake time after onset
 *  efficiency        = estimated sleep / time in bed
 *
 * Works across midnight because all values are absolute instants. A manual
 * diary never yields sleep stages; device stages are displayed only when
 * imported, and labelled as device estimates.
 */

export interface SleepMetrics {
  timeInBedMin: number;
  opportunityMin: number;
  asleepMin: number;
  efficiency: number;
  midpointMin: number; // minutes after local midnight (can be > 1440 normalised)
  bedtimeClock: string;
  wakeClock: string;
  source: 'manual' | 'device';
}

export function sleepMetrics(log: SleepLog, tz: string): SleepMetrics {
  const timeInBed = Math.max(0, minutesBetween(log.inBedAt, log.outOfBedAt));
  const opportunity = Math.max(0, minutesBetween(log.triedSleepAt, log.finalWakeAt));
  const manualAsleep = Math.max(0, opportunity - log.latencyMin - log.awakeMin);
  const asleep = log.source === 'health_connect' && log.deviceAsleepMin != null ? log.deviceAsleepMin : manualAsleep;
  const midInstant = new Date((new Date(log.triedSleepAt).getTime() + new Date(log.finalWakeAt).getTime()) / 2);
  let mid = hm(clockTime(midInstant, tz));
  if (mid < 12 * 60) mid += 1440; // keep night midpoints continuous (e.g. 03:00 → 27:00)
  return {
    timeInBedMin: timeInBed,
    opportunityMin: opportunity,
    asleepMin: asleep,
    efficiency: timeInBed > 0 ? asleep / timeInBed : 0,
    midpointMin: mid,
    bedtimeClock: clockTime(log.triedSleepAt, tz),
    wakeClock: clockTime(log.finalWakeAt, tz),
    source: log.source === 'health_connect' ? 'device' : 'manual',
  };
}

/** Helper for forms: build ISO instants from a wake date and clock times, handling midnight crossing. */
export function instantsFromClocks(wakeDate: string, times: { inBed: string; tried: string; finalWake: string; outOfBed: string }, tz: string) {
  // Bed-side times later than the wake time belong to the previous calendar day.
  const wakeMin = hm(times.finalWake);
  const toInstant = (t: string, bedSide: boolean) => {
    const day = bedSide && hm(t) > wakeMin ? addDays(wakeDate, -1) : wakeDate;
    return zonedToInstant(day, t, tz).toISOString();
  };
  return {
    inBedAt: toInstant(times.inBed, true),
    triedSleepAt: toInstant(times.tried, true),
    finalWakeAt: toInstant(times.finalWake, false),
    outOfBedAt: toInstant(times.outOfBed, false),
  };
}

export function stdDev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
}

export interface SleepSummary {
  nights: number;
  avgAsleepMin: number | null;
  avgInBedMin: number | null;
  avgEfficiency: number | null;
  avgQuality: number | null;
  avgLatency: number | null;
  avgAwakenings: number | null;
  midpointSdMin: number | null;
  wakeSdMin: number | null;
  regularity: 'regular' | 'variável' | 'irregular' | null;
}

export function summarizeSleep(logs: SleepLog[], tz: string): SleepSummary {
  const main = logs.filter((l) => l.kind === 'main');
  if (!main.length) {
    return { nights: 0, avgAsleepMin: null, avgInBedMin: null, avgEfficiency: null, avgQuality: null, avgLatency: null, avgAwakenings: null, midpointSdMin: null, wakeSdMin: null, regularity: null };
  }
  const ms = main.map((l) => sleepMetrics(l, tz));
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const q = main.map((l) => l.quality).filter((x): x is number => x != null);
  const midSd = main.length >= 3 ? stdDev(ms.map((m) => m.midpointMin)) : null;
  const wakeSd = main.length >= 3 ? stdDev(ms.map((m) => hm(m.wakeClock))) : null;
  return {
    nights: main.length,
    avgAsleepMin: avg(ms.map((m) => m.asleepMin)),
    avgInBedMin: avg(ms.map((m) => m.timeInBedMin)),
    avgEfficiency: avg(ms.map((m) => m.efficiency)),
    avgQuality: avg(q),
    avgLatency: avg(main.map((l) => l.latencyMin)),
    avgAwakenings: avg(main.map((l) => l.awakenings)),
    midpointSdMin: midSd,
    wakeSdMin: wakeSd,
    regularity: midSd == null ? null : midSd <= 30 ? 'regular' : midSd <= 60 ? 'variável' : 'irregular',
  };
}

// ───────────────────────────── Caffeine ─────────────────────────────

/**
 * EDUCATIONAL first-order elimination model: remaining = dose × 0.5^(t / half-life).
 * Absorption is ignored (instant bolus). Caffeine half-life in healthy adults is
 * typically ~3–7 h and varies with genetics, smoking, medications and more.
 * This is NOT a blood-concentration measurement.
 */
export function caffeineRemaining(logs: Pick<CaffeineLog, 'at' | 'mg'>[], at: Date, halfLifeH: number): number {
  let total = 0;
  for (const l of logs) {
    const h = (at.getTime() - new Date(l.at).getTime()) / 3_600_000;
    if (h < 0) continue;
    total += l.mg * 0.5 ** (h / halfLifeH);
  }
  return total;
}

export function caffeineCurve(logs: CaffeineLog[], from: Date, to: Date, halfLifeH: number, stepMin = 15) {
  const pts: { t: number; mg: number }[] = [];
  for (let t = from.getTime(); t <= to.getTime(); t += stepMin * 60_000) {
    pts.push({ t, mg: caffeineRemaining(logs, new Date(t), halfLifeH) });
  }
  return pts;
}

export interface CaffeineDayAnalysis {
  totalMg: number;
  afterCutoff: CaffeineLog[];
  atBedtimeMg: number;
  bedtimeInstant: Date;
  hoursBeforeBedLast: number | null;
  warning: string | null;
}

export function analyzeCaffeineDay(day: string, logs: CaffeineLog[], goals: SleepGoals, tz: string): CaffeineDayAnalysis {
  const dayLogs = logs.filter((l) => l.date === day);
  const bedDay = hm(goals.bedtime) < 12 * 60 ? addDays(day, 1) : day;
  const bed = zonedToInstant(bedDay, goals.bedtime, tz);
  const cutoff = zonedToInstant(day, goals.caffeineCutoff, tz);
  const after = dayLogs.filter((l) => new Date(l.at) > cutoff);
  const atBed = caffeineRemaining(dayLogs, bed, goals.caffeineHalfLifeH);
  const last = dayLogs.map((l) => new Date(l.at).getTime()).sort((a, b) => b - a)[0];
  const total = dayLogs.reduce((a, l) => a + l.mg, 0);
  let warning: string | null = null;
  if (after.length) warning = `Cafeína registrada após o horário limite (${goals.caffeineCutoff}). Pelo modelo educativo, restariam ~${Math.round(atBed)} mg no horário de dormir.`;
  else if (atBed >= 50) warning = `Pelo modelo educativo, ~${Math.round(atBed)} mg ainda estariam circulando no horário de dormir.`;
  if (total > 400) warning = `${warning ? `${warning} ` : ''}Total do dia (${Math.round(total)} mg) acima de ~400 mg, valor geralmente citado como limite para adultos saudáveis.`;
  return { totalMg: total, afterCutoff: after, atBedtimeMg: atBed, bedtimeInstant: bed, hoursBeforeBedLast: last ? (bed.getTime() - last) / 3_600_000 : null, warning };
}

// ───────────────────────────── Non-restorative sleep ─────────────────────────────

export interface Factor {
  key: string;
  label: string;
  detail: string;
  present: boolean | null; // null = not enough data
}

export interface NonRestorativeAnalysis {
  nights: number;
  nonRestorativeNights: number;
  factors: Factor[];
  warningSigns: string[];
  professionalAdvice: boolean;
  enoughData: boolean;
}

/**
 * Looks for behavioural contributors to non-restorative sleep over the last
 * 14 nights. Does NOT diagnose insomnia, apnoea or any disorder. Warning signs
 * trigger guidance to seek professional evaluation.
 */
export function analyzeNonRestorative(
  logs: SleepLog[],
  checkins: RecoveryCheckIn[],
  caffeine: CaffeineLog[],
  sessions: WorkoutSession[],
  goals: SleepGoals,
  tz: string,
  today: string,
): NonRestorativeAnalysis {
  const from = addDays(today, -13);
  const nights = logs.filter((l) => l.kind === 'main' && l.date >= from && l.date <= today);
  const ci = checkins.filter((c) => c.kind === 'morning' && c.date >= from && c.date <= today);
  const enough = nights.length >= 5;
  const metrics = nights.map((n) => ({ log: n, m: sleepMetrics(n, tz) }));
  const nonRest = new Set<string>();
  for (const c of ci) if (!c.restorative) nonRest.add(c.date);
  for (const n of nights) if (n.quality != null && n.quality <= 2) nonRest.add(n.date);
  const summary = summarizeSleep(nights, tz);
  const goalMin = goals.durationMinH * 60;

  const lateCaffeineDays = new Set<string>();
  for (const n of nights) {
    const prev = addDays(n.date, -1);
    if (analyzeCaffeineDay(prev, caffeine, goals, tz).afterCutoff.length) lateCaffeineDays.add(n.date);
  }
  const eveningTrainingNights = nights.filter((n) => {
    if (n.eveningTraining) return true;
    return sessions.some((s) => s.finishedAt && minutesBetween(s.finishedAt, n.triedSleepAt) >= 0 && minutesBetween(s.finishedAt, n.triedSleepAt) < 180);
  });
  const ratio = (k: number) => (nights.length ? k / nights.length : 0);
  const stressHigh = ci.filter((c) => c.stress >= 4).length + nights.filter((n) => (n.stress ?? 0) >= 4).length;
  const env = nights.filter((n) => n.lightNoise || n.roomTemp === 'hot' || n.roomTemp === 'warm' || n.roomTemp === 'cold').length;
  const sleepy = ci.filter((c) => c.daytimeSleepiness >= 4).length + nights.filter((n) => (n.daytimeSleepiness ?? 0) >= 4).length;

  const f = (key: string, label: string, present: boolean | null, detail: string): Factor => ({ key, label, present: enough ? present : null, detail });
  const factors: Factor[] = [
    f('opportunity', 'Oportunidade de sono insuficiente', summary.avgInBedMin != null ? summary.avgInBedMin < goalMin : null,
      summary.avgInBedMin != null ? `Tempo médio na cama: ${Math.round(summary.avgInBedMin / 6) / 10} h (meta ≥ ${goals.durationMinH} h de sono).` : 'Sem dados.'),
    f('schedule', 'Horários irregulares', summary.midpointSdMin != null ? summary.midpointSdMin > 60 : null,
      summary.midpointSdMin != null ? `Variação do meio do sono: ±${Math.round(summary.midpointSdMin)} min.` : 'Sem dados.'),
    f('awakenings', 'Despertares frequentes', summary.avgAwakenings != null ? summary.avgAwakenings >= 2 : null,
      summary.avgAwakenings != null ? `Média de ${summary.avgAwakenings.toFixed(1)} despertares por noite.` : 'Sem dados.'),
    f('latency', 'Demora para adormecer', summary.avgLatency != null ? summary.avgLatency > 30 : null,
      summary.avgLatency != null ? `Latência média: ${Math.round(summary.avgLatency)} min.` : 'Sem dados.'),
    f('caffeine', 'Cafeína após o horário limite', ratio(lateCaffeineDays.size) >= 0.25, `${lateCaffeineDays.size} de ${nights.length} noites precedidas de cafeína tardia.`),
    f('evening_training', 'Treino próximo da hora de dormir', ratio(eveningTrainingNights.length) >= 0.3,
      `${eveningTrainingNights.length} noites com treino nas 3 h anteriores. Meta-análises não mostram prejuízo geral do exercício noturno, exceto treino vigoroso terminado < 1 h antes de deitar (Stutz 2019).`),
    f('stress', 'Estresse elevado', stressHigh >= 3, `${stressHigh} registros de estresse alto (4–5).`),
    f('environment', 'Ambiente (temperatura, luz, ruído)', ratio(env) >= 0.3, `${env} noites com ambiente desfavorável relatado.`),
    f('screens', 'Telas até tarde', ratio(nights.filter((n) => n.screensLate).length) >= 0.4, `${nights.filter((n) => n.screensLate).length} noites com telas até tarde.`),
    f('alcohol', 'Álcool à noite', nights.some((n) => n.alcohol), `${nights.filter((n) => n.alcohol).length} noites com álcool (fragmenta o sono na segunda metade da noite).`),
  ];

  const warningSigns: string[] = [];
  const adequateButUnrested = metrics.filter(({ log, m }) => m.asleepMin >= goalMin - 30 && nonRest.has(log.date)).length;
  if (adequateButUnrested >= 4) warningSigns.push(`Sono não reparador em ${adequateButUnrested} noites mesmo com duração adequada.`);
  if (sleepy >= 5) warningSigns.push('Sonolência diurna elevada recorrente.');
  if (nights.some((n) => n.snoring === 'loud')) warningSigns.push('Ronco alto relatado.');
  if (nights.some((n) => n.breathingInterruptions === 'witnessed')) warningSigns.push('Pausas respiratórias testemunhadas.');
  if (nights.filter((n) => n.headache).length >= 3) warningSigns.push('Dores de cabeça ao acordar recorrentes.');

  return {
    nights: nights.length,
    nonRestorativeNights: nonRest.size,
    factors,
    warningSigns,
    professionalAdvice: warningSigns.length > 0,
    enoughData: enough,
  };
}

// ───────────────────────────── Associations ─────────────────────────────

export interface SleepAssociation {
  key: string;
  label: string;
  withN: number;
  withoutN: number;
  qualityWith: number | null;
  qualityWithout: number | null;
  sleepWithMin: number;
  sleepWithoutMin: number;
}

/**
 * Compares nights WITH vs WITHOUT a behaviour. Requires ≥ 3 nights in each group.
 * Descriptive association only — never causal.
 */
export function sleepAssociations(logs: SleepLog[], caffeine: CaffeineLog[], sessions: WorkoutSession[], goals: SleepGoals, tz: string): SleepAssociation[] {
  const nights = logs.filter((l) => l.kind === 'main');
  const m = new Map(nights.map((n) => [n.id, sleepMetrics(n, tz)]));
  const factors: { key: string; label: string; test: (n: SleepLog) => boolean }[] = [
    { key: 'late_caffeine', label: 'Cafeína após o horário limite (dia anterior)', test: (n) => analyzeCaffeineDay(addDays(n.date, -1), caffeine, goals, tz).afterCutoff.length > 0 },
    { key: 'evening_training', label: 'Treino nas 3 h antes de deitar', test: (n) => n.eveningTraining || sessions.some((s) => s.finishedAt && minutesBetween(s.finishedAt, n.triedSleepAt) >= 0 && minutesBetween(s.finishedAt, n.triedSleepAt) < 180) },
    { key: 'stress', label: 'Estresse alto (4–5)', test: (n) => (n.stress ?? 0) >= 4 },
    { key: 'screens', label: 'Telas até tarde', test: (n) => n.screensLate },
    { key: 'alcohol', label: 'Álcool', test: (n) => n.alcohol },
    { key: 'late_bed', label: `Deitar > 1 h após ${goals.bedtime}`, test: (n) => { let d = hm(m.get(n.id)!.bedtimeClock) - hm(goals.bedtime); if (d < -720) d += 1440; return d > 60; } },
  ];
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const out: SleepAssociation[] = [];
  for (const f of factors) {
    const yes = nights.filter(f.test);
    const no = nights.filter((n) => !f.test(n));
    if (yes.length < 3 || no.length < 3) continue;
    out.push({
      key: f.key,
      label: f.label,
      withN: yes.length,
      withoutN: no.length,
      qualityWith: avg(yes.map((n) => n.quality).filter((q): q is number => q != null)),
      qualityWithout: avg(no.map((n) => n.quality).filter((q): q is number => q != null)),
      sleepWithMin: avg(yes.map((n) => m.get(n.id)!.asleepMin))!,
      sleepWithoutMin: avg(no.map((n) => m.get(n.id)!.asleepMin))!,
    });
  }
  return out;
}
