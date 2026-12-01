import type { CollectionName, EntityOf, NutritionPlanVersion, UserPreferences, UserProfile } from './schemas';
import { addDays, clockTime, fmtDuration, hm, lastNDays, weekday, zonedToInstant } from './time';
import { dayIntake, isFruitOrVeg } from './nutrition';
import { activePlan, dailyWeights, evaluateAdjustment, latestAverage, type AdjustmentEvaluation } from './adaptive';
import { computeRecovery, analyzeFatigue, type RecoveryResult } from './recovery';
import { analyzeCaffeineDay, analyzeNonRestorative, sleepMetrics, summarizeSleep } from './sleep';
import { WEEK_PLAN, performedVolume, sessionsInWeek, DEFAULT_VOLUME_TARGETS, VOLUME_GROUPS } from './training';
import { combinedIntake, inventoryStatus } from './supplements';
import { NUTRIENT_INDEX } from './nutrients';

export type Snapshot = { [C in CollectionName]: EntityOf<C>[] };

export interface Ctx {
  s: Snapshot;
  profile: UserProfile;
  prefs: UserPreferences;
  plan?: NutritionPlanVersion;
  today: string;
  now: Date;
  tz: string;
}

export function makeCtx(s: Snapshot, now = new Date()): Ctx | null {
  const profile = s.profile[0];
  const prefs = s.preferences[0];
  if (!profile || !prefs) return null;
  const tz = profile.timezone;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return { s, profile, prefs, plan: activePlan(s.nutritionPlans), today, now, tz };
}

export function currentWeight(c: Ctx): { kg: number; source: 'avg7' | 'latest' | 'baseline'; date?: string } {
  const daily = dailyWeights(c.s.measurements);
  const avg = latestAverage(daily, c.today);
  if (avg != null) return { kg: avg, source: 'avg7' };
  const last = daily[daily.length - 1];
  if (last) return { kg: last.kg, source: 'latest', date: last.date };
  return { kg: c.profile.baselineWeightKg, source: 'baseline' };
}

export function dayPlan(day: string) {
  return WEEK_PLAN.find((w) => w.weekday === weekday(day))!;
}

export function hydrationTarget(c: Ctx, day: string): { min: number; max: number } {
  const training = dayPlan(day).kind === 'training';
  const extra = training ? c.prefs.hydrationTrainingExtraMl : 0;
  return { min: c.prefs.hydrationMinMl + extra, max: c.prefs.hydrationMaxMl + extra };
}

export function todayIntake(c: Ctx, day = c.today) {
  return dayIntake(
    c.s.foodLogs.filter((l) => l.date === day),
    c.s.supplementIntakes.filter((i) => i.date === day),
  );
}

export function recoveryToday(c: Ctx): RecoveryResult {
  return computeRecovery({
    today: c.today,
    now: c.now,
    tz: c.tz,
    checkins: c.s.checkins,
    sleep: c.s.sleep,
    sessions: c.s.sessions,
    foodLogs: c.s.foodLogs,
    hydration: c.s.hydration,
    plan: c.plan,
    sleepGoals: c.prefs.sleep,
    hydrationMinMl: c.prefs.hydrationMinMl,
  });
}

export function adjustment(c: Ctx): AdjustmentEvaluation {
  return evaluateAdjustment({ profile: c.profile, plans: c.s.nutritionPlans, measurements: c.s.measurements, logs: c.s.foodLogs, today: c.today });
}

// ───────────────────────────── Daily recommendations ─────────────────────────────

export interface DailyRecommendation {
  key: string;
  priority: number; // lower = more important
  module: 'nutrition' | 'training' | 'recovery' | 'sleep' | 'hydration' | 'supplements' | 'body' | 'safety';
  title: string;
  body: string;
  evidence: string[];
  confidence: 'baixa' | 'moderada' | 'alta';
  limitations: string;
  action?: { label: string; route: string };
}

export function dailyRecommendations(c: Ctx): DailyRecommendation[] {
  const out: DailyRecommendation[] = [];
  const intake = todayIntake(c);
  const rec = recoveryToday(c);
  const todayPlan = dayPlan(c.today);
  const nowMin = hm(clockTime(c.now, c.tz));
  const lastNight = c.s.sleep.find((s) => s.date === c.today && s.kind === 'main');
  const checkin = c.s.checkins.find((x) => x.date === c.today && x.kind === 'morning');

  if (rec.painAlert) {
    out.push({ key: 'pain', priority: 0, module: 'safety', title: 'Dor incomum relatada', body: rec.painAlert, evidence: ['Check-in matinal de hoje'], confidence: 'alta', limitations: 'O app não avalia lesões.', action: { label: 'Ver Recovery Lab', route: '/recuperacao' } });
  }

  if (!checkin && nowMin < 14 * 60) {
    out.push({ key: 'checkin', priority: 2, module: 'recovery', title: 'Faça o check-in matinal', body: 'Leva menos de 1 minuto e permite estimar sua recuperação de hoje.', evidence: ['Nenhum check-in registrado hoje'], confidence: 'alta', limitations: '—', action: { label: 'Check-in', route: '/recuperacao/checkin' } });
  }
  if (!lastNight && nowMin < 14 * 60) {
    out.push({ key: 'sleeplog', priority: 3, module: 'sleep', title: 'Registre a noite de sono', body: 'Sem o registro da última noite não é possível relacionar sono e recuperação.', evidence: ['Nenhum registro de sono para hoje'], confidence: 'alta', limitations: '—', action: { label: 'Registrar sono', route: '/sono/registro' } });
  }

  if (c.plan && intake.food.items > 0) {
    const p = intake.total.protein_g ?? 0;
    const gap = c.plan.proteinG - p;
    if (gap > 5) {
      const comp = intake.food.completeness.protein_g ?? 0;
      out.push({
        key: 'protein_gap', priority: 4, module: 'nutrition',
        title: `Faltam ~${Math.round(gap)} g de proteína`,
        body: `Você registrou ${Math.round(p)} g de proteína. Faltam aproximadamente ${Math.round(gap)} g para atingir sua meta atual de ${c.plan.proteinG} g. Exemplos: ${Math.round((gap / 32) * 100)} g de frango grelhado ou ${Math.ceil(gap / 6.5)} ovos cozidos.`,
        evidence: [`${intake.food.items} alimento(s) registrados hoje`, `Completude dos dados de proteína: ${Math.round(comp * 100)}%`],
        confidence: comp > 0.95 ? 'alta' : 'moderada', limitations: 'Conta apenas o que foi registrado até agora.', action: { label: 'Adicionar alimento', route: '/nutricao' },
      });
    }
  }

  if (lastNight && checkin) {
    const m = sleepMetrics(lastNight, c.tz);
    const shortSleep = m.asleepMin < c.prefs.sleep.durationMinH * 60 - 60;
    const fatigued = checkin.physicalEnergy <= 2 || checkin.soreness >= 3 || checkin.rested <= 2;
    if ((shortSleep || (lastNight.quality ?? 3) <= 2) && fatigued && todayPlan.kind === 'training') {
      out.push({
        key: 'sleep_fatigue', priority: 1, module: 'training', title: 'Considere revisar a intensidade do treino de hoje',
        body: `Você relatou sono ${shortSleep ? `curto (${fmtDuration(m.asleepMin)})` : 'de baixa qualidade'} e fadiga elevada. Opções: manter o treino com RIR 3–4, reduzir 1 série por exercício ou trocar por recuperação ativa.`,
        evidence: [`Sono estimado: ${fmtDuration(m.asleepMin)}`, `Energia física: ${checkin.physicalEnergy}/5 · dor muscular: ${checkin.soreness}/4`],
        confidence: 'moderada', limitations: 'Heurística baseada em autorrelato; não mede recuperação muscular.', action: { label: 'Ver treino', route: '/treino' },
      });
    }
  }

  const adj = adjustment(c);
  if (adj.status === 'below_range' || adj.status === 'above_range') {
    out.push({ key: 'adaptive', priority: 5, module: 'nutrition', title: adj.title, body: `${adj.explanation} A proposta só entra em vigor se você aprovar.`, evidence: adj.evidence, confidence: adj.confidence, limitations: adj.limitations.join(' '), action: { label: 'Nutrição Adaptativa', route: '/nutricao/adaptativa' } });
  } else if (adj.status === 'improve_logging') {
    out.push({ key: 'adaptive_logging', priority: 6, module: 'nutrition', title: 'Seu peso médio pouco mudou — revise os registros', body: `${adj.explanation} Caso os registros nutricionais estejam completos, pode ser apropriado revisar sua ingestão calórica.`, evidence: adj.evidence, confidence: 'baixa', limitations: adj.limitations.join(' '), action: { label: 'Nutrição Adaptativa', route: '/nutricao/adaptativa' } });
  } else if (adj.status === 'goal_reached') {
    out.push({ key: 'goal', priority: 3, module: 'body', title: adj.title, body: adj.explanation, evidence: adj.evidence, confidence: 'moderada', limitations: 'Peso não distingue músculo de gordura.', action: { label: 'Revisar objetivo', route: '/nutricao/adaptativa' } });
  }
  if (c.s.nutritionPlans.some((p) => p.status === 'proposed')) {
    out.push({ key: 'pending_plan', priority: 4, module: 'nutrition', title: 'Proposta de ajuste aguardando sua decisão', body: 'Nada muda até você aprovar, rejeitar ou editar.', evidence: [], confidence: 'alta', limitations: '—', action: { label: 'Revisar', route: '/nutricao/adaptativa' } });
  }

  for (const d of [addDays(c.today, -1), c.today]) {
    const ca = analyzeCaffeineDay(d, c.s.caffeine, c.prefs.sleep, c.tz);
    if (ca.afterCutoff.length) {
      out.push({ key: `caffeine_${d}`, priority: 5, module: 'sleep', title: 'Cafeína após o horário limite', body: 'Você registrou cafeína após o horário limite. Observe se esse padrão está associado à pior qualidade do sono.', evidence: [ca.warning ?? ''], confidence: 'moderada', limitations: 'Modelo de decaimento educativo; sensibilidade à cafeína varia muito.', action: { label: 'Sleep Lab', route: '/sono' } });
      break;
    }
  }

  const comb = combinedIntake({ plans: c.s.supplementPlans, products: c.s.supplementProducts, foodLogs: c.s.foodLogs, today: c.today });
  for (const e of comb.excesses) {
    out.push({ key: `ul_${e.key}`, priority: 1, module: 'supplements', title: `Seu consumo combinado de ${NUTRIENT_INDEX[e.key]?.label.toLowerCase()} merece revisão`, body: e.message, evidence: ['Planos de suplementação ativos', 'Média alimentar de 7 dias'], confidence: 'moderada', limitations: 'Depende da completude dos rótulos e dos registros.', action: { label: 'Supplement Lab', route: '/suplementos' } });
  }
  for (const dup of comb.duplicates) {
    out.push({ key: `dup_${dup}`, priority: 6, module: 'supplements', title: 'Ingredientes duplicados', body: `${dup}: verifique se há sobreposição desnecessária.`, evidence: [], confidence: 'alta', limitations: '—', action: { label: 'Supplement Lab', route: '/suplementos' } });
  }

  for (const inv of c.s.supplementInventory.filter((i) => i.active)) {
    const plan = c.s.supplementPlans.find((p) => p.id === inv.planId);
    if (!plan || !plan.active) continue;
    const st = inventoryStatus(inv, c.s.supplementIntakes, plan);
    if (st.reorder) out.push({ key: `inv_${inv.id}`, priority: 8, module: 'supplements', title: `${plan.name}: estoque para ~${Math.max(0, Math.floor(st.daysLeft))} dias`, body: `Restam ~${st.remaining.toFixed(0)} ${inv.unit}.`, evidence: [], confidence: 'alta', limitations: 'Baseado nas doses registradas.', action: { label: 'Estoque', route: '/suplementos' } });
  }

  const hyd = c.s.hydration.filter((h) => h.date === c.today).reduce((a, h) => a + h.ml, 0);
  const tgt = hydrationTarget(c, c.today);
  if (nowMin >= 15 * 60 && hyd < tgt.min * 0.5) {
    out.push({ key: 'hydration', priority: 7, module: 'hydration', title: 'Hidratação abaixo da metade da meta', body: `${hyd} ml registrados até agora (meta ${tgt.min}–${tgt.max} ml). Distribua o restante ao longo da tarde e início da noite, sem exageros perto da hora de dormir.`, evidence: [], confidence: 'moderada', limitations: 'Alimentos também contêm água; necessidade varia com clima e suor.', action: { label: 'Hidratação', route: '/hidratacao' } });
  }

  const nr = analyzeNonRestorative(c.s.sleep, c.s.checkins, c.s.caffeine, c.s.sessions, c.prefs.sleep, c.tz, c.today);
  if (nr.professionalAdvice) {
    out.push({ key: 'sleep_warning', priority: 1, module: 'sleep', title: 'Sinais que merecem avaliação profissional', body: nr.warningSigns.join(' '), evidence: [`${nr.nights} noites analisadas`], confidence: 'moderada', limitations: 'O app não diagnostica distúrbios do sono.', action: { label: 'Por que não acordo descansado?', route: '/sono/nao-reparador' } });
  } else if (nr.enoughData && nr.factors.some((f) => f.present)) {
    const f = nr.factors.filter((x) => x.present).map((x) => x.label.toLowerCase());
    out.push({ key: 'sleep_factors', priority: 6, module: 'sleep', title: 'Fatores que podem afetar seu sono', body: `Padrões observados: ${f.join(', ')}.`, evidence: [`${nr.nights} noites analisadas`], confidence: 'moderada', limitations: 'Associação não implica causa.', action: { label: 'Analisar', route: '/sono/nao-reparador' } });
  }

  const fat = analyzeFatigue({ today: c.today, tz: c.tz, checkins: c.s.checkins, sleep: c.s.sleep, sessions: c.s.sessions, foodLogs: c.s.foodLogs, plan: c.plan, sleepGoals: c.prefs.sleep });
  if (fat.signals.length >= 2) {
    out.push({ key: 'fatigue', priority: 2, module: 'recovery', title: 'Padrão de fadiga acumulada', body: fat.suggestions.join(' '), evidence: fat.signals.map((s) => `${s.label}: ${s.detail}`), confidence: 'moderada', limitations: 'Não diagnostica overtraining; nenhuma mudança é aplicada automaticamente.', action: { label: 'Recovery Lab', route: '/recuperacao' } });
  }

  const dismissed = new Set(c.s.recDecisions.filter((d) => d.date === c.today).map((d) => d.key));
  return out.filter((r) => !dismissed.has(r.key)).sort((a, b) => a.priority - b.priority);
}

// ───────────────────────────── Checklist ─────────────────────────────

export interface ChecklistItem {
  key: string;
  label: string;
  auto: boolean | null; // null = cannot be determined automatically yet
  done: boolean;
  overridden: boolean;
  detail?: string;
  route?: string;
}

export function checklist(c: Ctx, day = c.today): ChecklistItem[] {
  const intake = todayIntake(c, day);
  const v = intake.total;
  const plan = c.plan;
  const dp = dayPlan(day);
  const items: Omit<ChecklistItem, 'done' | 'overridden'>[] = [];
  const within = (val: number | undefined, t: number, lo: number, hi: number) => (val == null ? false : val >= t * lo && val <= t * hi);
  const logged = intake.food.items > 0;
  if (plan) {
    items.push({ key: 'kcal', label: 'Atingir a meta calórica', auto: logged ? within(v.energy_kcal, plan.kcal, 0.95, 1.1) : null, detail: `${Math.round(v.energy_kcal ?? 0)} / ${plan.kcal} kcal`, route: '/nutricao' });
    items.push({ key: 'protein', label: 'Atingir a meta de proteína', auto: logged ? (v.protein_g ?? 0) >= plan.proteinG * 0.95 : null, detail: `${Math.round(v.protein_g ?? 0)} / ${plan.proteinG} g`, route: '/nutricao' });
    items.push({ key: 'carbfat', label: 'Atingir metas de carboidrato e gordura', auto: logged ? within(v.carbs_g, plan.carbsG, 0.9, 1.15) && within(v.fat_g, plan.fatG, 0.85, 1.2) : null, detail: `C ${Math.round(v.carbs_g ?? 0)}/${plan.carbsG} g · G ${Math.round(v.fat_g ?? 0)}/${plan.fatG} g`, route: '/nutricao' });
  }
  const fv = c.s.foodLogs.filter((l) => l.date === day && isFruitOrVeg(l.snapshot.category ?? ''));
  items.push({ key: 'fruitveg', label: 'Consumir frutas e vegetais', auto: fv.length >= 2 ? true : logged ? false : null, detail: `${fv.length} registro(s)`, route: '/nutricao' });
  const water = c.s.hydration.filter((h) => h.date === day).reduce((a, h) => a + h.ml, 0);
  const ht = hydrationTarget(c, day);
  items.push({ key: 'water', label: 'Atingir a meta de hidratação', auto: water >= ht.min, detail: `${water} / ${ht.min} ml`, route: '/hidratacao' });
  if (dp.kind === 'training') {
    const done = c.s.sessions.some((s) => s.date === day && s.status === 'completed');
    items.push({ key: 'workout', label: `Concluir o treino (${dp.label})`, auto: done, route: '/treino' });
  } else {
    items.push({ key: 'workout', label: `Cumprir o dia de ${dp.label.toLowerCase()}`, auto: null, detail: 'Confirme manualmente', route: '/recuperacao/dia' });
  }
  const activeSupp = c.s.supplementPlans.filter((p) => p.active);
  if (activeSupp.length) {
    const taken = activeSupp.filter((p) => c.s.supplementIntakes.some((i) => i.planId === p.id && i.date === day)).length;
    items.push({ key: 'supps', label: 'Seguir o plano de suplementação', auto: taken === activeSupp.length, detail: `${taken}/${activeSupp.length}`, route: '/suplementos' });
  }
  const cutoff = zonedToInstant(day, c.prefs.sleep.caffeineCutoff, c.tz);
  const late = c.s.caffeine.some((x) => x.date === day && new Date(x.at) > cutoff);
  items.push({ key: 'caffeine', label: `Respeitar o limite de cafeína (${c.prefs.sleep.caffeineCutoff})`, auto: late ? false : c.now > cutoff || day < c.today ? true : null, route: '/sono/cafeina' });
  items.push({ key: 'checkin', label: 'Check-in matinal de recuperação', auto: c.s.checkins.some((x) => x.date === day && x.kind === 'morning'), route: '/recuperacao/checkin' });
  const evening = c.prefs.routine.filter((r) => r.kind === 'evening');
  const rl = c.s.routineLogs.find((r) => r.id === `${day}:evening`);
  items.push({ key: 'routine', label: 'Completar a rotina noturna', auto: evening.length ? (rl?.done.length ?? 0) >= Math.ceil(evening.length * 0.8) : null, detail: `${rl?.done.length ?? 0}/${evening.length}`, route: '/sono/rotina' });
  const nextNight = c.s.sleep.find((s) => s.date === addDays(day, 1) && s.kind === 'main');
  items.push({ key: 'sleep', label: `Dormir ${c.prefs.sleep.durationMinH}–${c.prefs.sleep.durationMaxH} h`, auto: nextNight ? sleepMetrics(nextNight, c.tz).asleepMin >= c.prefs.sleep.durationMinH * 60 : null, detail: 'Avaliado na manhã seguinte', route: '/sono' });

  return items.map((it) => {
    const o = c.s.checklist.find((x) => x.id === `${day}:${it.key}`);
    return { ...it, done: o ? o.done : it.auto === true, overridden: !!o };
  });
}

// ───────────────────────────── Weekly report ─────────────────────────────

export interface WeeklyReport {
  from: string;
  to: string;
  improvements: string[];
  difficulties: string[];
  nutritionGaps: string[];
  recoveryConcerns: string[];
  training: string[];
  missing: string[];
  priorities: string[];
  stats: Record<string, number | null>;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function weeklyReport(c: Ctx, endDay = c.today): WeeklyReport {
  const days = lastNDays(endDay, 7);
  const prevDays = lastNDays(addDays(endDay, -7), 7);
  const from = days[0];
  const r: WeeklyReport = { from, to: endDay, improvements: [], difficulties: [], nutritionGaps: [], recoveryConcerns: [], training: [], missing: [], priorities: [], stats: {} };
  const plan = c.plan;

  const dayTotals = (ds: string[]) =>
    ds.map((d) => ({ d, logs: c.s.foodLogs.filter((l) => l.date === d) })).filter((x) => x.logs.length).map((x) => dayIntake(x.logs, c.s.supplementIntakes.filter((i) => i.date === x.d)));
  const cur = dayTotals(days);
  const prev = dayTotals(prevDays);
  r.stats.loggedDays = cur.length;
  if (cur.length < 4) r.missing.push(`Alimentação registrada em apenas ${cur.length} de 7 dias.`);
  if (plan && cur.length) {
    const p = avg(cur.map((x) => x.total.protein_g ?? 0))!;
    const e = avg(cur.map((x) => x.total.energy_kcal ?? 0))!;
    r.stats.avgProtein = p;
    r.stats.avgKcal = e;
    const pPrev = avg(prev.map((x) => x.total.protein_g ?? 0));
    if (p >= plan.proteinG * 0.95) r.improvements.push(`Proteína média de ${Math.round(p)} g/dia — meta atingida.`);
    else r.difficulties.push(`Proteína média de ${Math.round(p)} g/dia (meta ${plan.proteinG} g).`);
    if (pPrev != null && p > pPrev * 1.05) r.improvements.push(`Proteína subiu ${Math.round(p - pPrev)} g/dia em relação à semana anterior.`);
    if (e < plan.kcal * 0.9) r.difficulties.push(`Energia média de ${Math.round(e)} kcal (meta ${plan.kcal}).`);
    for (const k of ['magnesium_mg', 'calcium_mg', 'potassium_mg', 'zinc_mg', 'fiber_g', 'vitamin_c_mg']) {
      const info = NUTRIENT_INDEX[k];
      const comp = avg(cur.map((x) => x.food.completeness[k] ?? 0))!;
      const val = avg(cur.map((x) => x.total[k] ?? 0))!;
      const ref = k === 'fiber_g' ? plan.fiberMinG : info.ref?.value;
      if (!ref) continue;
      if (comp < 0.8) continue;
      if (val < ref * 0.7) r.nutritionGaps.push(`${info.label}: ${Math.round((val / ref) * 100)}% da referência (registros ${Math.round(comp * 100)}% completos).`);
    }
  }
  // Weight
  const daily = dailyWeights(c.s.measurements);
  const wNow = latestAverage(daily, endDay);
  const wPrev = latestAverage(daily, addDays(endDay, -7));
  r.stats.weightAvg = wNow;
  if (wNow != null && wPrev != null) {
    const d = wNow - wPrev;
    r.stats.weightChange = d;
    r.training.push(`Média de peso: ${wNow.toFixed(2)} kg (${d >= 0 ? '+' : ''}${(d * 1000).toFixed(0)} g vs. semana anterior).`);
  } else r.missing.push('Pesagens insuficientes para comparar médias semanais (mínimo 3 por semana).');
  // Training
  const ws = sessionsInWeek(c.s.sessions, from);
  const planned = days.filter((d) => dayPlan(d).kind === 'training').length;
  r.stats.sessions = ws.length;
  r.training.push(`${ws.length} de ${planned} treinos planejados concluídos.`);
  if (ws.length >= planned && planned > 0) r.improvements.push('Todos os treinos planejados foram concluídos.');
  const vol = performedVolume(c.s.sessions, from, endDay, c.s.customExercises);
  const targets = { ...DEFAULT_VOLUME_TARGETS, ...c.prefs.volumeTargets };
  for (const g of ['biceps', 'triceps', 'forearms']) {
    const v = vol[g];
    r.training.push(`${VOLUME_GROUPS[g].label}: ${v.direct} séries diretas (+${v.indirect} indiretas) · meta ${targets[g].min}–${targets[g].max}.`);
  }
  // Sleep & recovery
  const nights = c.s.sleep.filter((s) => s.date >= from && s.date <= endDay);
  const sum = summarizeSleep(nights, c.tz);
  r.stats.avgSleepMin = sum.avgAsleepMin;
  if (sum.nights < 4) r.missing.push(`Sono registrado em ${sum.nights} de 7 noites.`);
  if (sum.avgAsleepMin != null) {
    if (sum.avgAsleepMin >= c.prefs.sleep.durationMinH * 60) r.improvements.push(`Sono médio de ${fmtDuration(sum.avgAsleepMin)} — dentro da meta.`);
    else r.recoveryConcerns.push(`Sono médio de ${fmtDuration(sum.avgAsleepMin)} (meta ≥ ${c.prefs.sleep.durationMinH} h).`);
  }
  if (sum.regularity === 'irregular') r.recoveryConcerns.push(`Horários irregulares (variação de ±${Math.round(sum.midpointSdMin ?? 0)} min no meio do sono).`);
  const ci = c.s.checkins.filter((x) => x.kind === 'morning' && x.date >= from && x.date <= endDay);
  r.stats.checkins = ci.length;
  const nonRest = ci.filter((x) => !x.restorative).length;
  if (nonRest >= 3) r.recoveryConcerns.push(`Acordou sem se sentir descansado em ${nonRest} de ${ci.length} manhãs registradas.`);
  const energy = avg(ci.map((x) => x.physicalEnergy));
  r.stats.avgEnergy = energy;
  if (ci.length < 4) r.missing.push(`Check-ins matinais em ${ci.length} de 7 dias.`);
  // Priorities
  if (r.recoveryConcerns.length) r.priorities.push('Sono: manter horário fixo de deitar e acordar e iniciar a rotina noturna 30 min antes.');
  if (r.difficulties.some((d) => d.startsWith('Proteína'))) r.priorities.push('Proteína: incluir uma fonte proteica no lanche da tarde.');
  if (r.nutritionGaps.length) r.priorities.push('Micronutrientes: diversificar alimentos nas lacunas observadas (ver Mapa nutricional).');
  if (r.missing.length) r.priorities.push('Dados: completar registros para conclusões mais confiáveis.');
  if (!r.priorities.length) r.priorities.push('Manter a consistência da semana.');
  return r;
}
