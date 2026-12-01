import { useEffect, useMemo, useState } from 'react';
import { store, useSnapshot } from './store';
import { makeCtx, type Ctx } from '@/domain/insights';
import type {
  BodyMeasurement,
  CaffeineLog,
  Food,
  FoodLog,
  HydrationLog,
  NutritionPlanVersion,
  RecoveryCheckIn,
  SleepLog,
  SupplementPlan,
  UserPreferences,
  UserProfile,
  WorkoutSession,
  WorkoutSet,
} from '@/domain/schemas';
import { snapshotOf } from '@/domain/nutrition';
import { intakeId, intakeNutrients } from '@/domain/supplements';
import { newId, dayKey } from '@/domain/time';
import { success } from '@/native/haptics';

/** Current time, refreshed every minute so time-dependent views update. */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function useCtx(): Ctx {
  const s = useSnapshot();
  const now = useNow();
  return useMemo(() => makeCtx(s, now)!, [s, now]);
}

const nowIso = () => new Date().toISOString();

export const actions = {
  // ── profile & preferences
  async updateProfile(patch: Partial<UserProfile>) {
    const p = store.snapshot.profile[0];
    await store.upsert('profile', { ...p, ...patch, updatedAt: nowIso() });
  },
  async updatePrefs(patch: Partial<UserPreferences>) {
    const p = store.snapshot.preferences[0];
    await store.upsert('preferences', { ...p, ...patch, updatedAt: nowIso() });
  },

  // ── nutrition
  async logFood(food: Food, amount: number, mealId: string, date: string, portionLabel?: string) {
    const log: FoodLog = { id: newId('fl'), date, mealId, foodId: food.id, snapshot: snapshotOf(food), amount, portionLabel, createdAt: nowIso() };
    await store.upsert('foodLogs', log);
    success();
    return log;
  },
  async updateFoodLog(log: FoodLog, patch: Partial<FoodLog>) {
    await store.upsert('foodLogs', { ...log, ...patch });
  },
  async removeFoodLog(id: string) {
    await store.remove('foodLogs', id);
  },
  async copyMeal(fromDate: string, fromMeal: string, toDate: string, toMeal: string) {
    const src = store.snapshot.foodLogs.filter((l) => l.date === fromDate && l.mealId === fromMeal);
    await store.upsertMany('foodLogs', src.map((l) => ({ ...l, id: newId('fl'), date: toDate, mealId: toMeal, createdAt: nowIso() })));
    return src.length;
  },
  async saveFood(food: Food) {
    await store.upsert('foods', food);
  },
  async deleteFood(id: string) {
    await store.remove('foods', id);
  },

  // ── plans
  async proposePlan(p: Omit<NutritionPlanVersion, 'id' | 'createdAt' | 'status'>) {
    const v: NutritionPlanVersion = { ...p, id: newId('plan'), createdAt: nowIso(), status: 'proposed' };
    await store.upsert('nutritionPlans', v);
    return v;
  },
  async approvePlan(id: string, edits?: Partial<NutritionPlanVersion>) {
    const today = dayKey(new Date(), store.snapshot.profile[0].timezone);
    const all = store.snapshot.nutritionPlans;
    const target = all.find((p) => p.id === id)!;
    const updates = all.filter((p) => p.status === 'active').map((p) => ({ ...p, status: 'superseded' as const }));
    await store.upsertMany('nutritionPlans', [...updates, { ...target, ...edits, status: 'active', decidedAt: nowIso(), effectiveFrom: today }]);
    success();
  },
  async rejectPlan(id: string) {
    const target = store.snapshot.nutritionPlans.find((p) => p.id === id)!;
    await store.upsert('nutritionPlans', { ...target, status: 'rejected', decidedAt: nowIso() });
  },

  // ── hydration & body
  async addWater(ml: number, date: string, kind: HydrationLog['kind'] = 'water') {
    const h: HydrationLog = { id: newId('h'), date, at: nowIso(), ml, kind };
    await store.upsert('hydration', h);
    success();
    return h;
  },
  async addMeasurement(m: Omit<BodyMeasurement, 'id'>) {
    await store.upsert('measurements', { ...m, id: newId('m') });
    success();
  },

  // ── training
  async startSession(templateId: string | null, name: string, date: string): Promise<WorkoutSession> {
    const existing = store.snapshot.sessions.find((s) => s.status === 'in_progress');
    if (existing) return existing;
    const s: WorkoutSession = { id: newId('ws'), date, templateId, name, startedAt: nowIso(), status: 'in_progress', sets: [], substitutions: {}, source: 'manual' };
    await store.upsert('sessions', s);
    return s;
  },
  async saveSession(s: WorkoutSession) {
    await store.upsert('sessions', s);
  },
  async addSet(sessionId: string, set: Omit<WorkoutSet, 'id' | 'completedAt'>) {
    const s = store.snapshot.sessions.find((x) => x.id === sessionId)!;
    await store.upsert('sessions', { ...s, sets: [...s.sets, { ...set, id: newId('set'), completedAt: nowIso() }] });
    success();
  },
  async removeSet(sessionId: string, setId: string) {
    const s = store.snapshot.sessions.find((x) => x.id === sessionId)!;
    await store.upsert('sessions', { ...s, sets: s.sets.filter((x) => x.id !== setId) });
  },
  async finishSession(sessionId: string, difficulty?: number, notes?: string) {
    const s = store.snapshot.sessions.find((x) => x.id === sessionId)!;
    await store.upsert('sessions', { ...s, status: 'completed', finishedAt: nowIso(), difficulty, notes });
    success();
  },
  async abandonSession(sessionId: string) {
    const s = store.snapshot.sessions.find((x) => x.id === sessionId)!;
    await store.upsert('sessions', { ...s, status: 'abandoned', finishedAt: nowIso() });
  },

  // ── recovery & sleep
  async saveCheckin(c: Omit<RecoveryCheckIn, 'id' | 'at'> & { id?: string }) {
    await store.upsert('checkins', { ...c, id: c.id ?? `${c.date}:${c.kind}`, at: nowIso() });
    success();
  },
  async saveSleep(s: Omit<SleepLog, 'id'> & { id?: string }) {
    await store.upsert('sleep', { ...s, id: s.id ?? newId('sl') } as SleepLog);
    success();
  },
  async addCaffeine(c: Omit<CaffeineLog, 'id'>) {
    await store.upsert('caffeine', { ...c, id: newId('cf') });
  },
  async toggleRoutine(date: string, kind: 'evening' | 'morning' | 'bedroom', stepId: string) {
    const id = `${date}:${kind}`;
    const cur = store.snapshot.routineLogs.find((r) => r.id === id) ?? { id, date, kind, done: [] };
    const done = cur.done.includes(stepId) ? cur.done.filter((x) => x !== stepId) : [...cur.done, stepId];
    await store.upsert('routineLogs', { ...cur, done });
  },

  // ── supplements
  async registerIntake(plan: SupplementPlan, date: string, slot = 0) {
    const id = intakeId(plan.id, date, slot);
    if (store.snapshot.supplementIntakes.some((i) => i.id === id)) return { duplicate: true as const };
    const product = store.snapshot.supplementProducts.find((p) => p.id === plan.productId);
    const nutrients = intakeNutrients(product?.label, plan.dose, plan.doseUnit, plan.ingredientId);
    await store.upsert('supplementIntakes', { id, planId: plan.id, date, slot, takenAt: nowIso(), dose: plan.dose, doseUnit: plan.doseUnit, productId: product?.id, labelSnapshot: product?.label, nutrients });
    // Stimulant-containing supplements feed caffeine tracking automatically.
    if (nutrients.caffeine_mg) {
      await store.upsert('caffeine', { id: `cf_${id}`, date, at: nowIso(), source: product?.name ?? plan.name, mg: nutrients.caffeine_mg, verified: !!product?.label, productId: product?.id });
    }
    success();
    return { duplicate: false as const };
  },
  async undoIntake(id: string) {
    await store.remove('supplementIntakes', id);
    if (store.snapshot.caffeine.some((c) => c.id === `cf_${id}`)) await store.remove('caffeine', `cf_${id}`);
  },

  // ── system
  async setChecklist(date: string, task: string, done: boolean) {
    await store.upsert('checklist', { id: `${date}:${task}`, date, task, done });
  },
  async clearChecklistOverride(date: string, task: string) {
    await store.remove('checklist', `${date}:${task}`);
  },
  async dismissRec(date: string, key: string) {
    await store.upsert('recDecisions', { id: `${date}:${key}`, date, key, action: 'dismissed' });
  },
};
