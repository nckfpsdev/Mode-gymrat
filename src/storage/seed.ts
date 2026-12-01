import type { Snapshot } from '@/domain/insights';
import type { NutritionPlanVersion, Reminder, UserPreferences, UserProfile } from '@/domain/schemas';
import { DEFAULT_VOLUME_TARGETS, defaultTemplates } from '@/domain/training';
import { DEFAULT_TZ, dayKey } from '@/domain/time';

/**
 * First-run data. Only facts provided by the user in the specification are
 * seeded: profile, the approved initial plan, the baseline weight (a single
 * entry dated on installation — no fabricated history), training templates,
 * routines and the creatine plan the user defined. Reminders start disabled
 * until notification permission is granted.
 */
export function initialData(now = new Date()): Partial<Snapshot> {
  const iso = now.toISOString();
  const today = dayKey(now, DEFAULT_TZ);
  const profile: UserProfile = {
    id: 'me', name: '', age: 25, heightCm: 174, sex: 'male', baselineWeightKg: 63.9, goalWeightKg: 68,
    goalRateMinPct: 0.25, goalRateMaxPct: 0.5, primaryGoal: 'Hipertrofia muscular', secondaryGoal: 'Estética física masculina',
    activityLevel: 'moderate', trainingDaysPerWeek: 4, priorityMuscles: ['biceps', 'triceps', 'forearms'],
    timezone: DEFAULT_TZ, currency: 'BRL', allergies: '', conditions: '', medications: '', professionalRestrictions: '', updatedAt: iso,
  };
  const preferences: UserPreferences = {
    id: 'me', theme: 'dark', reducedMotion: 'system', haptics: true,
    sleep: { durationMinH: 8, durationMaxH: 9, bedtime: '22:00', wake: '06:30', caffeineCutoff: '14:00', caffeineHalfLifeH: 5 },
    hydrationMinMl: 2500, hydrationMaxMl: 3000, hydrationTrainingExtraMl: 500,
    quietStart: '22:00', quietEnd: '06:30',
    meals: [
      { id: 'breakfast', time: '07:00', label: 'Café da manhã' },
      { id: 'morning_snack', time: '10:00', label: 'Lanche da manhã' },
      { id: 'lunch', time: '12:00', label: 'Almoço' },
      { id: 'afternoon', time: '16:30', label: 'Lanche da tarde / pré-treino' },
      { id: 'dinner', time: '19:00', label: 'Jantar / pós-treino' },
      { id: 'evening', time: '21:00', label: 'Ceia (opcional)' },
    ],
    routine: [
      { id: 'dinner', time: '19:00', label: 'Jantar', kind: 'evening' },
      { id: 'dim', time: '20:30', label: 'Reduzir a iluminação artificial', kind: 'evening' },
      { id: 'shower', time: '21:00', label: 'Banho morno', kind: 'evening' },
      { id: 'read', time: '21:15', label: 'Leitura e relaxamento', kind: 'evening' },
      { id: 'room', time: '21:30', label: 'Preparar o quarto', kind: 'evening' },
      { id: 'calm', time: '21:45', label: 'Encerrar atividades estimulantes', kind: 'evening' },
      { id: 'bed', time: '22:00', label: 'Deitar', kind: 'evening' },
      { id: 'wake', time: '06:30', label: 'Acordar no horário fixo', kind: 'morning' },
      { id: 'light', time: '06:40', label: 'Luz natural da manhã (sem olhar para o sol)', kind: 'morning' },
      { id: 'water', time: '06:45', label: 'Hidratar', kind: 'morning' },
      { id: 'move', time: '06:50', label: 'Movimento leve', kind: 'morning' },
      { id: 'breakfast', time: '07:00', label: 'Café da manhã', kind: 'morning' },
      { id: 'checkin', time: '07:15', label: 'Check-in de recuperação', kind: 'morning' },
    ],
    adaptationMode: true, adaptationStartedOn: today,
    volumeTargets: DEFAULT_VOLUME_TARGETS,
    recoveryScoreEnabled: true, healthConnectConsent: false, onboardingDone: false, updatedAt: iso,
  };
  const plan: NutritionPlanVersion = {
    id: 'plan_initial', createdAt: iso, status: 'active', source: 'initial', effectiveFrom: today, decidedAt: iso,
    kcal: 2450, proteinG: 125, carbsG: 330, fatG: 70, fiberMinG: 30, fiberMaxG: 38,
    reason: 'Plano inicial informado na configuração. Estimativa de partida — não é prescrição clínica individualizada.',
    evidence: ['Proteína 125 g = 1,96 g/kg (faixa 1,6–2,2 g/kg)', '125×4 + 330×4 + 70×9 = 2.450 kcal'], basis: { weightKg: 63.9 },
  };
  const r = (id: string, kind: Reminder['kind'], label: string, body: string, time: string, weekdays = [0, 1, 2, 3, 4, 5, 6], refId?: string): Reminder =>
    ({ id, kind, label, body, time, weekdays, enabled: false, refId });
  const reminders: Reminder[] = [
    ...preferences.meals.slice(0, 5).map((m) => r(`meal_${m.id}`, 'meal', m.label, 'Hora da refeição. Registre no diário.', m.time, undefined, m.id)),
    r('hyd_1', 'hydration', 'Hidratação', 'Beba água.', '10:30'),
    r('hyd_2', 'hydration', 'Hidratação', 'Beba água.', '15:00'),
    r('hyd_3', 'hydration', 'Hidratação', 'Beba água.', '18:00'),
    r('creatine', 'creatine', 'Creatina', 'Creatina: 3 g hoje.', '12:30', undefined, 'supp_creatine'),
    r('workout', 'workout', 'Treino de hoje', 'Seu treino está agendado.', '16:00', [1, 2, 4, 5]),
    r('checkin', 'checkin', 'Check-in matinal', 'Como você acordou hoje?', '07:15'),
    r('caffeine', 'caffeine_cutoff', 'Limite de cafeína', 'A partir de agora, evite cafeína.', '13:45'),
    r('routine', 'routine', 'Rotina noturna', 'Hora de reduzir as luzes e desacelerar.', '20:30'),
    r('bedtime', 'bedtime', 'Hora de deitar', 'Prepare-se para dormir.', '21:45'),
    r('measure', 'measurement', 'Pesagem', 'Pese-se ao acordar, após ir ao banheiro.', '06:40', [1, 3, 5]),
    r('inventory', 'inventory', 'Estoque de suplementos', 'Verifique o estoque.', '09:00', [6]),
  ];
  return {
    profile: [profile],
    preferences: [preferences],
    nutritionPlans: [plan],
    measurements: [{ id: 'baseline', date: today, takenAt: iso, weightKg: 63.9, source: 'baseline', note: 'Peso inicial informado na configuração (63,90 kg).' }],
    templates: defaultTemplates(),
    supplementPlans: [{
      id: 'supp_creatine', ingredientId: 'creatine', name: 'Creatina monohidratada', dose: 3, doseUnit: 'g', servingsPerDay: 1,
      times: ['12:30'], everyDay: true, active: true, startedOn: today, remindersEnabled: false, createdAt: iso,
      note: 'Configuração inicial definida por você: 3 g/dia, todos os dias (inclusive descanso), sem saturação, sem ciclagem.',
    }],
    reminders,
    syncState: [{ id: 'health_connect', granted: [] }],
  };
}
