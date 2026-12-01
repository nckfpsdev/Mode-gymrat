import { z } from 'zod';

/**
 * Persisted entities. Zod schemas are the single source of truth: they validate
 * backups on import and form input, and the TypeScript types are inferred.
 *
 * Provenance vocabulary (shown in the UI as badges):
 *  - measured:      objective measurement typed by the user (scale, tape)
 *  - self_reported: subjective self-assessment (energy, soreness, quality)
 *  - estimated:     calculated by the app from other data
 *  - device:        imported from a device via Health Connect
 */
export const Provenance = z.enum(['measured', 'self_reported', 'estimated', 'device']);
export type Provenance = z.infer<typeof Provenance>;

const id = z.string().min(1);
const iso = z.string().min(10); // ISO-8601 instant
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const clock = z.string().regex(/^\d{2}:\d{2}$/);
const nutrientMap = z.record(z.string(), z.number());

// ───────────────────────────── Profile & preferences ─────────────────────────────

export const ActivityLevel = z.enum(['sedentary', 'light', 'moderate', 'very', 'extra']);
export type ActivityLevel = z.infer<typeof ActivityLevel>;

export const UserProfile = z.object({
  id: z.literal('me'),
  name: z.string().default(''),
  age: z.number().int().min(14).max(100),
  heightCm: z.number().min(120).max(230),
  sex: z.enum(['male', 'female']),
  baselineWeightKg: z.number().min(30).max(250),
  goalWeightKg: z.number().min(30).max(250),
  goalRateMinPct: z.number().min(0).max(1.5),
  goalRateMaxPct: z.number().min(0).max(1.5),
  primaryGoal: z.string(),
  secondaryGoal: z.string(),
  activityLevel: ActivityLevel,
  trainingDaysPerWeek: z.number().int().min(0).max(7),
  priorityMuscles: z.array(z.string()),
  timezone: z.string(),
  currency: z.string(),
  allergies: z.string().default(''),
  conditions: z.string().default(''),
  medications: z.string().default(''),
  professionalRestrictions: z.string().default(''),
  updatedAt: iso,
});
export type UserProfile = z.infer<typeof UserProfile>;

export const SleepGoals = z.object({
  durationMinH: z.number(),
  durationMaxH: z.number(),
  bedtime: clock,
  wake: clock,
  caffeineCutoff: clock,
  caffeineHalfLifeH: z.number().min(2).max(10),
});
export type SleepGoals = z.infer<typeof SleepGoals>;

export const RoutineStep = z.object({ id, time: clock, label: z.string(), kind: z.enum(['evening', 'morning']) });
export type RoutineStep = z.infer<typeof RoutineStep>;

export const MealSlot = z.object({ id, time: clock, label: z.string() });
export type MealSlot = z.infer<typeof MealSlot>;

export const VolumeTarget = z.object({ min: z.number(), max: z.number() });

export const UserPreferences = z.object({
  id: z.literal('me'),
  theme: z.enum(['dark', 'light', 'system']),
  reducedMotion: z.enum(['system', 'on', 'off']),
  haptics: z.boolean(),
  sleep: SleepGoals,
  hydrationMinMl: z.number(),
  hydrationMaxMl: z.number(),
  hydrationTrainingExtraMl: z.number(),
  quietStart: clock,
  quietEnd: clock,
  meals: z.array(MealSlot),
  routine: z.array(RoutineStep),
  adaptationMode: z.boolean(),
  adaptationStartedOn: day.optional(),
  volumeTargets: z.record(z.string(), VolumeTarget),
  recoveryScoreEnabled: z.boolean(),
  healthConnectConsent: z.boolean(),
  onboardingDone: z.boolean(),
  updatedAt: iso,
});
export type UserPreferences = z.infer<typeof UserPreferences>;

// ───────────────────────────── Nutrition ─────────────────────────────

export const NutritionPlanVersion = z.object({
  id,
  createdAt: iso,
  status: z.enum(['active', 'superseded', 'proposed', 'rejected']),
  source: z.enum(['initial', 'adaptive', 'manual', 'goal_review']),
  effectiveFrom: day.optional(),
  decidedAt: iso.optional(),
  kcal: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  fiberMinG: z.number(),
  fiberMaxG: z.number(),
  reason: z.string(),
  evidence: z.array(z.string()).default([]),
  basis: z
    .object({
      weightKg: z.number().optional(),
      trendKgPerWeek: z.number().optional(),
      tdeeKcal: z.number().optional(),
      loggingCompleteness: z.number().optional(),
    })
    .default({}),
  previousId: z.string().optional(),
});
export type NutritionPlanVersion = z.infer<typeof NutritionPlanVersion>;

export const FoodSource = z.enum(['taco', 'usda', 'label', 'user', 'recipe']);
export const Verification = z.enum(['reference_table', 'manufacturer_label', 'user_verified', 'unverified']);

export const Portion = z.object({ label: z.string(), grams: z.number().positive() });

export const Food = z.object({
  id,
  name: z.string().min(1),
  brand: z.string().optional(),
  category: z.string(),
  state: z.enum(['raw', 'cooked', 'as_sold']),
  per: z.number().positive(), // reference amount (g or ml)
  unit: z.enum(['g', 'ml']),
  nutrients: nutrientMap,
  traces: z.array(z.string()).default([]),
  notApplicable: z.array(z.string()).default([]),
  unknown: z.array(z.string()).default([]),
  portions: z.array(Portion).default([]),
  barcode: z.string().optional(),
  source: FoodSource,
  verification: Verification,
  sourceNote: z.string().optional(),
  ingredients: z.array(z.object({ foodId: z.string(), grams: z.number() })).optional(),
  recipeYieldG: z.number().optional(),
  favorite: z.boolean().optional(),
  createdAt: iso.optional(),
});
export type Food = z.infer<typeof Food>;

/** A snapshot of the food at logging time, so later edits never rewrite history. */
export const FoodSnapshot = Food.pick({
  name: true,
  category: true,
  brand: true,
  per: true,
  unit: true,
  nutrients: true,
  unknown: true,
  source: true,
  verification: true,
  state: true,
});

export const FoodLog = z.object({
  id,
  date: day,
  mealId: z.string(),
  foodId: z.string(),
  snapshot: FoodSnapshot,
  amount: z.number().positive(), // grams or ml
  portionLabel: z.string().optional(),
  note: z.string().optional(),
  photoDataUrl: z.string().optional(),
  createdAt: iso,
});
export type FoodLog = z.infer<typeof FoodLog>;

export const SavedMeal = z.object({
  id,
  name: z.string(),
  items: z.array(z.object({ foodId: z.string(), amount: z.number() })),
  createdAt: iso,
});
export type SavedMeal = z.infer<typeof SavedMeal>;

export const MealPlanEntry = z.object({
  id,
  date: day,
  mealId: z.string(),
  foodId: z.string(),
  amount: z.number(),
});
export type MealPlanEntry = z.infer<typeof MealPlanEntry>;

// ───────────────────────────── Body ─────────────────────────────

export const MeasurementFields = [
  'weightKg',
  'chestCm',
  'shouldersCm',
  'waistCm',
  'hipCm',
  'armLeftCm',
  'armRightCm',
  'forearmLeftCm',
  'forearmRightCm',
  'thighLeftCm',
  'thighRightCm',
  'calfLeftCm',
  'calfRightCm',
  'bodyFatPct',
] as const;
export type MeasurementField = (typeof MeasurementFields)[number];

export const BodyMeasurement = z.object({
  id,
  date: day,
  takenAt: iso,
  weightKg: z.number().min(30).max(250).optional(),
  chestCm: z.number().optional(),
  shouldersCm: z.number().optional(),
  waistCm: z.number().optional(),
  hipCm: z.number().optional(),
  armLeftCm: z.number().optional(),
  armRightCm: z.number().optional(),
  forearmLeftCm: z.number().optional(),
  forearmRightCm: z.number().optional(),
  thighLeftCm: z.number().optional(),
  thighRightCm: z.number().optional(),
  calfLeftCm: z.number().optional(),
  calfRightCm: z.number().optional(),
  bodyFatPct: z.number().optional(),
  bodyFatMethod: z.string().optional(),
  conditions: z.string().optional(), // e.g. "jejum, após banheiro"
  source: z.enum(['manual', 'baseline', 'health_connect']),
  note: z.string().optional(),
});
export type BodyMeasurement = z.infer<typeof BodyMeasurement>;

export const ProgressPhoto = z.object({
  id,
  date: day,
  pose: z.enum(['front', 'side', 'back', 'arms', 'other']),
  dataUrl: z.string(),
  note: z.string().optional(),
  createdAt: iso,
});
export type ProgressPhoto = z.infer<typeof ProgressPhoto>;

export const HydrationLog = z.object({
  id,
  date: day,
  at: iso,
  ml: z.number().positive().max(5000),
  kind: z.enum(['water', 'electrolyte', 'other']),
  sodiumMg: z.number().optional(),
  potassiumMg: z.number().optional(),
});
export type HydrationLog = z.infer<typeof HydrationLog>;

// ───────────────────────────── Training ─────────────────────────────

export const PlannedExercise = z.object({
  id,
  exerciseId: z.string(),
  sets: z.number().int().min(1).max(10),
  repMin: z.number().int().min(1),
  repMax: z.number().int().min(1),
  rirTarget: z.number().min(0).max(5),
  restSec: z.number().int().min(15).max(600),
  note: z.string().optional(),
});
export type PlannedExercise = z.infer<typeof PlannedExercise>;

export const WorkoutTemplate = z.object({
  id,
  name: z.string(),
  code: z.string(),
  weekday: z.number().int().min(0).max(6).nullable(),
  emphasis: z.string(),
  exercises: z.array(PlannedExercise),
  order: z.number(),
});
export type WorkoutTemplate = z.infer<typeof WorkoutTemplate>;

export const WorkoutSet = z.object({
  id,
  exerciseId: z.string(),
  plannedId: z.string().optional(),
  type: z.enum(['warmup', 'working']),
  reps: z.number().int().min(0).max(100),
  loadKg: z.number().min(0).max(1000),
  rir: z.number().min(0).max(10).optional(),
  restSec: z.number().optional(),
  completedAt: iso,
  note: z.string().optional(),
});
export type WorkoutSet = z.infer<typeof WorkoutSet>;

export const WorkoutSession = z.object({
  id,
  date: day,
  templateId: z.string().nullable(),
  name: z.string(),
  startedAt: iso,
  finishedAt: iso.optional(),
  status: z.enum(['in_progress', 'completed', 'abandoned']),
  sets: z.array(WorkoutSet),
  substitutions: z.record(z.string(), z.string()).default({}),
  difficulty: z.number().min(1).max(10).optional(), // session RPE
  notes: z.string().optional(),
  source: z.enum(['manual', 'health_connect']).default('manual'),
});
export type WorkoutSession = z.infer<typeof WorkoutSession>;

export const CustomExercise = z.object({
  id,
  name: z.string(),
  primary: z.array(z.string()),
  secondary: z.array(z.string()),
  equipment: z.string(),
  kind: z.enum(['compound', 'isolation']),
  cues: z.array(z.string()).default([]),
  custom: z.literal(true),
});
export type CustomExercise = z.infer<typeof CustomExercise>;

// ───────────────────────────── Recovery & sleep ─────────────────────────────

export const RecoveryCheckIn = z.object({
  id,
  date: day,
  kind: z.enum(['morning', 'evening']),
  at: iso,
  rested: z.number().min(1).max(5),
  physicalEnergy: z.number().min(1).max(5),
  mentalEnergy: z.number().min(1).max(5),
  stress: z.number().min(1).max(5),
  soreness: z.number().min(0).max(4),
  muscleSoreness: z.record(z.string(), z.number().min(0).max(3)).default({}),
  jointDiscomfort: z.number().min(0).max(3),
  unusualPain: z.boolean(),
  painNote: z.string().optional(),
  motivation: z.number().min(1).max(5),
  daytimeSleepiness: z.number().min(1).max(5),
  restorative: z.boolean(),
});
export type RecoveryCheckIn = z.infer<typeof RecoveryCheckIn>;

export const SleepLog = z.object({
  id,
  date: day, // the morning (wake-up) date
  kind: z.enum(['main', 'nap']),
  inBedAt: iso,
  triedSleepAt: iso,
  latencyMin: z.number().min(0).max(600),
  awakenings: z.number().int().min(0).max(50),
  awakeMin: z.number().min(0).max(600),
  finalWakeAt: iso,
  outOfBedAt: iso,
  quality: z.number().min(1).max(5).optional(),
  morningEnergy: z.number().min(1).max(5).optional(),
  daytimeSleepiness: z.number().min(1).max(5).optional(),
  headache: z.boolean().default(false),
  snoring: z.enum(['none', 'some', 'loud', 'unknown']).default('unknown'),
  breathingInterruptions: z.enum(['none', 'witnessed', 'unknown']).default('unknown'),
  alcohol: z.boolean().default(false),
  eveningTraining: z.boolean().default(false),
  screensLate: z.boolean().default(false),
  stress: z.number().min(1).max(5).optional(),
  roomTemp: z.enum(['cold', 'ok', 'warm', 'hot']).optional(),
  lightNoise: z.boolean().default(false),
  note: z.string().optional(),
  source: z.enum(['manual', 'health_connect']),
  deviceAsleepMin: z.number().optional(),
  deviceStages: z.record(z.string(), z.number()).optional(), // minutes per stage
  deviceOrigin: z.string().optional(),
});
export type SleepLog = z.infer<typeof SleepLog>;

export const CaffeineLog = z.object({
  id,
  date: day,
  at: iso,
  source: z.string(),
  mg: z.number().min(0).max(1000),
  verified: z.boolean(),
  productId: z.string().optional(),
});
export type CaffeineLog = z.infer<typeof CaffeineLog>;

export const RoutineLog = z.object({
  id, // `${date}:${kind}`
  date: day,
  kind: z.enum(['evening', 'morning', 'bedroom']),
  done: z.array(z.string()),
});
export type RoutineLog = z.infer<typeof RoutineLog>;

// ───────────────────────────── Supplements ─────────────────────────────

export const LabelLine = z.object({
  key: z.string(), // nutrient key or active ingredient id
  label: z.string(),
  amount: z.number(),
  unit: z.string(),
  dvPct: z.number().optional(),
  elemental: z.boolean().optional(),
});

export const SupplementLabel = z.object({
  servingSize: z.number(),
  servingUnit: z.string(),
  servingDescription: z.string().optional(),
  lines: z.array(LabelLine),
  ingredients: z.string().optional(),
  allergens: z.string().optional(),
  warnings: z.string().optional(),
});
export type SupplementLabel = z.infer<typeof SupplementLabel>;

export const SupplementProduct = z.object({
  id,
  name: z.string(),
  manufacturer: z.string(),
  ingredientId: z.string(),
  category: z.string(),
  flavor: z.string().optional(),
  packageSize: z.number().optional(),
  packageUnit: z.enum(['g', 'ml', 'caps', 'tabs', 'units']).optional(),
  servings: z.number().optional(),
  label: SupplementLabel.optional(),
  officialUrl: z.string().optional(),
  purchaseUrl: z.string().optional(),
  imageDataUrl: z.string().optional(),
  imageSource: z.string().optional(),
  priceBRL: z.number().optional(),
  priceVerifiedAt: day.optional(),
  priceSource: z.string().optional(),
  anvisa: z.string().optional(),
  certifications: z.string().optional(),
  labelSource: z.string().optional(),
  verifiedAt: day.optional(),
  verification: z.enum(['manufacturer_page', 'user_label', 'unverified']),
  completeness: z.number().min(0).max(1).optional(),
  createdBy: z.enum(['catalog', 'user']),
  labelHistory: z.array(z.object({ changedAt: iso, label: SupplementLabel })).default([]),
});
export type SupplementProduct = z.infer<typeof SupplementProduct>;

export const SupplementPlan = z.object({
  id,
  ingredientId: z.string(),
  productId: z.string().optional(),
  name: z.string(),
  dose: z.number().positive(),
  doseUnit: z.string(),
  servingsPerDay: z.number().positive(),
  times: z.array(clock),
  everyDay: z.boolean(),
  active: z.boolean(),
  startedOn: day,
  remindersEnabled: z.boolean(),
  createdAt: iso,
  note: z.string().optional(),
});
export type SupplementPlan = z.infer<typeof SupplementPlan>;

export const SupplementIntake = z.object({
  id, // `${planId}:${date}:${slot}` prevents duplicates
  planId: z.string(),
  date: day,
  slot: z.number().int().min(0),
  takenAt: iso,
  dose: z.number(),
  doseUnit: z.string(),
  productId: z.string().optional(),
  labelSnapshot: SupplementLabel.optional(),
  nutrients: nutrientMap.default({}),
});
export type SupplementIntake = z.infer<typeof SupplementIntake>;

export const SupplementInventory = z.object({
  id,
  planId: z.string(),
  productId: z.string().optional(),
  openedOn: day,
  packageAmount: z.number().positive(),
  unit: z.string(),
  priceBRL: z.number().optional(),
  active: z.boolean(),
});
export type SupplementInventory = z.infer<typeof SupplementInventory>;

export const AdverseEffect = z.object({
  id,
  date: day,
  planId: z.string().optional(),
  description: z.string(),
  severity: z.enum(['mild', 'moderate', 'severe']),
});
export type AdverseEffect = z.infer<typeof AdverseEffect>;

// ───────────────────────────── System ─────────────────────────────

export const Reminder = z.object({
  id,
  kind: z.enum([
    'meal',
    'hydration',
    'creatine',
    'supplement',
    'workout',
    'checkin',
    'caffeine_cutoff',
    'routine',
    'bedtime',
    'measurement',
    'inventory',
  ]),
  label: z.string(),
  body: z.string(),
  time: clock,
  weekdays: z.array(z.number().int().min(0).max(6)),
  enabled: z.boolean(),
  refId: z.string().optional(),
});
export type Reminder = z.infer<typeof Reminder>;

export const ChecklistOverride = z.object({ id, date: day, task: z.string(), done: z.boolean() });
export type ChecklistOverride = z.infer<typeof ChecklistOverride>;

export const ImportedHealthRecord = z.object({
  id, // `${type}:${originId}` — duplicate prevention
  type: z.enum(['sleep', 'weight', 'steps', 'resting_hr', 'hrv', 'exercise', 'active_energy']),
  start: iso,
  end: iso,
  value: z.number(),
  unit: z.string(),
  origin: z.string(),
  importedAt: iso,
});
export type ImportedHealthRecord = z.infer<typeof ImportedHealthRecord>;

export const SyncState = z.object({
  id: z.literal('health_connect'),
  lastSyncAt: iso.optional(),
  lastError: z.string().optional(),
  granted: z.array(z.string()).default([]),
});
export type SyncState = z.infer<typeof SyncState>;

export const RecommendationDecision = z.object({
  id, // `${date}:${key}`
  date: day,
  key: z.string(),
  action: z.enum(['dismissed', 'done']),
});
export type RecommendationDecision = z.infer<typeof RecommendationDecision>;

/** Collection name → schema. Order matters for backup readability only. */
export const COLLECTIONS = {
  profile: UserProfile,
  preferences: UserPreferences,
  nutritionPlans: NutritionPlanVersion,
  foods: Food,
  foodLogs: FoodLog,
  savedMeals: SavedMeal,
  mealPlan: MealPlanEntry,
  measurements: BodyMeasurement,
  photos: ProgressPhoto,
  hydration: HydrationLog,
  templates: WorkoutTemplate,
  sessions: WorkoutSession,
  customExercises: CustomExercise,
  checkins: RecoveryCheckIn,
  sleep: SleepLog,
  caffeine: CaffeineLog,
  routineLogs: RoutineLog,
  supplementProducts: SupplementProduct,
  supplementPlans: SupplementPlan,
  supplementIntakes: SupplementIntake,
  supplementInventory: SupplementInventory,
  adverseEffects: AdverseEffect,
  reminders: Reminder,
  checklist: ChecklistOverride,
  healthRecords: ImportedHealthRecord,
  syncState: SyncState,
  recDecisions: RecommendationDecision,
} as const;

export type CollectionName = keyof typeof COLLECTIONS;
export type EntityOf<C extends CollectionName> = z.infer<(typeof COLLECTIONS)[C]>;
export const COLLECTION_NAMES = Object.keys(COLLECTIONS) as CollectionName[];
