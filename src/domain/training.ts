import type { CustomExercise, PlannedExercise, WorkoutSession, WorkoutSet, WorkoutTemplate } from './schemas';
import { addDays } from './time';

// ───────────────────────────── Muscles ─────────────────────────────

export const MUSCLES = {
  chest: 'Peitoral',
  upper_back: 'Dorsais superiores',
  lats: 'Latíssimo do dorso',
  delts: 'Deltoides',
  biceps: 'Bíceps e braquial',
  triceps: 'Tríceps',
  forearms: 'Antebraços',
  abs: 'Abdômen',
  glutes: 'Glúteos',
  quads: 'Quadríceps',
  hamstrings: 'Posteriores de coxa',
  calves: 'Panturrilhas',
} as const;
export type Muscle = keyof typeof MUSCLES;
export const MUSCLE_KEYS = Object.keys(MUSCLES) as Muscle[];

/** Volume groups used for weekly targets (back = lats + upper back). */
export const VOLUME_GROUPS: Record<string, { label: string; muscles: Muscle[] }> = {
  biceps: { label: 'Bíceps e braquial', muscles: ['biceps'] },
  triceps: { label: 'Tríceps', muscles: ['triceps'] },
  forearms: { label: 'Antebraços', muscles: ['forearms'] },
  shoulders: { label: 'Ombros', muscles: ['delts'] },
  back: { label: 'Costas', muscles: ['lats', 'upper_back'] },
  chest: { label: 'Peitoral', muscles: ['chest'] },
  quads: { label: 'Quadríceps', muscles: ['quads'] },
  hamstrings: { label: 'Posteriores', muscles: ['hamstrings'] },
  glutes: { label: 'Glúteos', muscles: ['glutes'] },
  calves: { label: 'Panturrilhas', muscles: ['calves'] },
  abs: { label: 'Abdômen', muscles: ['abs'] },
};

export const DEFAULT_VOLUME_TARGETS: Record<string, { min: number; max: number }> = {
  biceps: { min: 8, max: 10 },
  triceps: { min: 8, max: 10 },
  forearms: { min: 6, max: 8 },
  shoulders: { min: 8, max: 10 },
  back: { min: 10, max: 12 },
  chest: { min: 8, max: 10 },
  quads: { min: 8, max: 10 },
  hamstrings: { min: 8, max: 10 },
  glutes: { min: 6, max: 8 },
  calves: { min: 6, max: 8 },
  abs: { min: 4, max: 6 },
};

// ───────────────────────────── Exercises ─────────────────────────────

export interface Exercise {
  id: string;
  name: string;
  primary: Muscle[];
  secondary: Muscle[];
  equipment: string;
  kind: 'compound' | 'isolation';
  cues: string[];
  substitutes: string[];
  /** Smallest sensible load jump (kg) for progression suggestions. */
  increment: number;
  bodyweight?: boolean;
}

const ex = (
  id: string,
  name: string,
  primary: Muscle[],
  secondary: Muscle[],
  equipment: string,
  kind: 'compound' | 'isolation',
  cues: string[],
  substitutes: string[],
  increment: number,
  bodyweight = false,
): Exercise => ({ id, name, primary, secondary, equipment, kind, cues, substitutes, increment, bodyweight });

export const EXERCISES: Exercise[] = [
  ex('bench_press', 'Supino reto com barra', ['chest'], ['triceps', 'delts'], 'Barra e banco', 'compound',
    ['Escápulas retraídas e deprimidas', 'Pés firmes no chão', 'Barra desce na linha do esterno inferior', 'Cotovelos ~45–70° do tronco'],
    ['machine_chest_press', 'db_bench_press', 'incline_db_press'], 2.5),
  ex('machine_chest_press', 'Supino máquina (chest press)', ['chest'], ['triceps', 'delts'], 'Máquina', 'compound',
    ['Ajuste o banco para as pegadas na altura do meio do peito', 'Controle a fase excêntrica'], ['bench_press', 'db_bench_press'], 2.5),
  ex('db_bench_press', 'Supino reto com halteres', ['chest'], ['triceps', 'delts'], 'Halteres e banco', 'compound',
    ['Halteres descem até alongar o peitoral', 'Punhos alinhados aos antebraços'], ['bench_press', 'machine_chest_press'], 2),
  ex('incline_db_press', 'Supino inclinado com halteres', ['chest'], ['delts', 'triceps'], 'Halteres e banco inclinado', 'compound',
    ['Banco a 15–30°', 'Amplitude completa sem perder a retração escapular'], ['incline_machine_press', 'bench_press'], 2),
  ex('incline_machine_press', 'Supino inclinado máquina', ['chest'], ['delts', 'triceps'], 'Máquina', 'compound',
    ['Pegada na altura do peitoral superior'], ['incline_db_press'], 2.5),
  ex('lat_pulldown', 'Puxada frontal', ['lats'], ['biceps', 'upper_back'], 'Polia alta', 'compound',
    ['Tronco levemente inclinado', 'Puxe os cotovelos para baixo e para trás', 'Sem impulso do tronco'], ['assisted_pullup', 'pullup'], 2.5),
  ex('assisted_pullup', 'Barra fixa assistida', ['lats'], ['biceps', 'upper_back'], 'Máquina graviton', 'compound',
    ['Amplitude completa', 'Controle a descida'], ['lat_pulldown'], 2.5),
  ex('pullup', 'Barra fixa', ['lats'], ['biceps', 'upper_back'], 'Barra fixa', 'compound',
    ['Comece com braços estendidos', 'Peito em direção à barra'], ['lat_pulldown', 'assisted_pullup'], 1.25, true),
  ex('seated_cable_row', 'Remada sentada no cabo', ['upper_back', 'lats'], ['biceps'], 'Polia baixa', 'compound',
    ['Tronco estável', 'Leve as escápulas para trás no fim', 'Alongue na volta sem arredondar a lombar'], ['chest_supported_row', 'db_row'], 2.5),
  ex('chest_supported_row', 'Remada com apoio no peito', ['upper_back'], ['lats', 'biceps'], 'Banco inclinado + halteres ou máquina', 'compound',
    ['Peito apoiado elimina o impulso', 'Cotovelos ~45°'], ['seated_cable_row', 'db_row'], 2),
  ex('db_row', 'Remada unilateral com halter', ['upper_back', 'lats'], ['biceps'], 'Halter e banco', 'compound',
    ['Coluna neutra', 'Puxe em direção ao quadril'], ['seated_cable_row', 'chest_supported_row'], 2),
  ex('lateral_raise', 'Elevação lateral', ['delts'], [], 'Halteres ou polia', 'isolation',
    ['Leve inclinação à frente', 'Suba até a linha dos ombros', 'Sem balanço'], ['cable_lateral_raise', 'machine_lateral_raise'], 1),
  ex('cable_lateral_raise', 'Elevação lateral na polia', ['delts'], [], 'Polia baixa', 'isolation',
    ['Tensão constante', 'Cotovelo levemente flexionado'], ['lateral_raise'], 1),
  ex('machine_lateral_raise', 'Elevação lateral máquina', ['delts'], [], 'Máquina', 'isolation', ['Eixo da máquina alinhado ao ombro'], ['lateral_raise'], 2.5),
  ex('shoulder_press', 'Desenvolvimento com halteres', ['delts'], ['triceps'], 'Halteres e banco', 'compound',
    ['Banco a ~80°', 'Halteres descem até a altura das orelhas', 'Sem hiperestender a lombar'], ['machine_shoulder_press'], 2),
  ex('machine_shoulder_press', 'Desenvolvimento máquina', ['delts'], ['triceps'], 'Máquina', 'compound', ['Pegadas na altura dos ombros'], ['shoulder_press'], 2.5),
  ex('barbell_curl', 'Rosca direta com barra', ['biceps'], ['forearms'], 'Barra reta ou W', 'isolation',
    ['Cotovelos junto ao tronco', 'Sem balançar o quadril', 'Desça até estender os cotovelos'], ['ez_curl', 'cable_curl', 'db_curl'], 1),
  ex('ez_curl', 'Rosca com barra W', ['biceps'], ['forearms'], 'Barra W', 'isolation', ['Útil se a barra reta incomodar os punhos'], ['barbell_curl'], 1),
  ex('db_curl', 'Rosca alternada com halteres', ['biceps'], ['forearms'], 'Halteres', 'isolation', ['Supine o punho ao subir'], ['barbell_curl'], 1),
  ex('cable_curl', 'Rosca na polia', ['biceps'], ['forearms'], 'Polia baixa', 'isolation', ['Tensão constante'], ['barbell_curl'], 1),
  ex('incline_db_curl', 'Rosca inclinada com halteres', ['biceps'], [], 'Halteres e banco inclinado', 'isolation',
    ['Banco a ~45–60°', 'Braços pendurados atrás do tronco (bíceps alongado)', 'Sem trazer os cotovelos à frente'], ['bayesian_curl', 'db_curl'], 1),
  ex('bayesian_curl', 'Rosca bayesiana na polia', ['biceps'], [], 'Polia', 'isolation', ['De costas para a polia, braço atrás do tronco'], ['incline_db_curl'], 1),
  ex('hammer_curl', 'Rosca martelo', ['biceps'], ['forearms'], 'Halteres', 'isolation',
    ['Pegada neutra (enfatiza braquial e braquiorradial)', 'Cotovelos fixos'], ['rope_hammer_curl'], 1),
  ex('rope_hammer_curl', 'Rosca martelo na corda', ['biceps'], ['forearms'], 'Polia + corda', 'isolation', ['Pegada neutra'], ['hammer_curl'], 1),
  ex('rope_pushdown', 'Tríceps na polia com corda', ['triceps'], [], 'Polia alta + corda', 'isolation',
    ['Cotovelos fixos ao lado do tronco', 'Abra a corda no final'], ['bar_pushdown', 'skull_crusher'], 1),
  ex('bar_pushdown', 'Tríceps na polia com barra', ['triceps'], [], 'Polia alta + barra', 'isolation', ['Cotovelos fixos'], ['rope_pushdown'], 2.5),
  ex('overhead_cable_ext', 'Extensão de tríceps acima da cabeça (polia)', ['triceps'], [], 'Polia + corda', 'isolation',
    ['Enfatiza a cabeça longa em posição alongada', 'Cotovelos apontados à frente'], ['overhead_db_ext', 'skull_crusher'], 1),
  ex('overhead_db_ext', 'Extensão de tríceps acima da cabeça (halter)', ['triceps'], [], 'Halter', 'isolation', ['Desça atrás da cabeça com controle'], ['overhead_cable_ext'], 1),
  ex('skull_crusher', 'Tríceps testa', ['triceps'], [], 'Barra W ou halteres', 'isolation',
    ['Desça a barra em direção à testa/atrás da cabeça', 'Cotovelos estáveis'], ['overhead_cable_ext', 'rope_pushdown'], 1),
  ex('wrist_curl', 'Rosca de punho (flexão)', ['forearms'], [], 'Barra ou halteres', 'isolation',
    ['Antebraços apoiados', 'Amplitude completa: deixe a barra rolar até os dedos'], ['cable_wrist_curl'], 1),
  ex('cable_wrist_curl', 'Rosca de punho na polia', ['forearms'], [], 'Polia baixa', 'isolation', ['Tensão constante'], ['wrist_curl'], 1),
  ex('wrist_extension', 'Rosca de punho inversa (extensão)', ['forearms'], [], 'Barra ou halteres', 'isolation',
    ['Pegada pronada', 'Cargas leves e controle — extensores são menores'], ['reverse_curl'], 0.5),
  ex('reverse_curl', 'Rosca inversa', ['forearms'], ['biceps'], 'Barra W ou reta', 'isolation',
    ['Pegada pronada', 'Enfatiza braquiorradial e extensores'], ['rope_hammer_curl', 'hammer_curl'], 1),
  ex('farmers_walk', 'Caminhada do fazendeiro', ['forearms'], ['upper_back', 'abs'], 'Halteres pesados', 'compound',
    ['Postura ereta', 'Passos curtos', 'Registre carga e tempo/distância nas notas'], ['wrist_curl'], 2),
  ex('squat', 'Agachamento livre', ['quads'], ['glutes'], 'Barra e rack', 'compound',
    ['Profundidade confortável e consistente', 'Joelhos acompanham a ponta dos pés', 'Tronco firme'], ['leg_press', 'hack_squat', 'goblet_squat'], 2.5),
  ex('leg_press', 'Leg press 45°', ['quads'], ['glutes'], 'Máquina', 'compound',
    ['Desça até onde a lombar continua apoiada', 'Não trave os joelhos no topo'], ['squat', 'hack_squat'], 5),
  ex('hack_squat', 'Hack squat', ['quads'], ['glutes'], 'Máquina', 'compound', ['Amplitude profunda e controlada'], ['leg_press', 'squat'], 5),
  ex('goblet_squat', 'Agachamento goblet', ['quads'], ['glutes'], 'Halter', 'compound', ['Bom para aprender o padrão'], ['squat', 'leg_press'], 2),
  ex('split_squat', 'Agachamento búlgaro', ['quads', 'glutes'], [], 'Halteres e banco', 'compound',
    ['Tronco levemente inclinado aumenta glúteos', 'Joelho da frente estável'], ['leg_press', 'lunge'], 2),
  ex('lunge', 'Afundo', ['quads', 'glutes'], [], 'Halteres', 'compound', ['Passos controlados'], ['split_squat'], 2),
  ex('leg_extension', 'Cadeira extensora', ['quads'], [], 'Máquina', 'isolation', ['Eixo alinhado ao joelho', 'Segure 1 s no topo'], ['sissy_squat'], 2.5),
  ex('sissy_squat', 'Sissy squat', ['quads'], [], 'Peso corporal', 'isolation', ['Progrida com cuidado'], ['leg_extension'], 1, true),
  ex('rdl', 'Levantamento terra romeno', ['hamstrings', 'glutes'], [], 'Barra ou halteres', 'compound',
    ['Quadril para trás, joelhos levemente flexionados', 'Coluna neutra', 'Desça até sentir o alongamento dos posteriores'], ['db_rdl', 'hip_hinge_45'], 2.5),
  ex('db_rdl', 'Terra romeno com halteres', ['hamstrings', 'glutes'], [], 'Halteres', 'compound', ['Halteres próximos às pernas'], ['rdl'], 2),
  ex('hip_hinge_45', 'Extensão de quadril no banco 45°', ['hamstrings', 'glutes'], [], 'Banco romano', 'compound', ['Movimento no quadril, não na lombar'], ['rdl'], 2.5),
  ex('leg_curl', 'Mesa ou cadeira flexora', ['hamstrings'], [], 'Máquina', 'isolation',
    ['Cadeira flexora (sentado) treina posteriores em posição mais alongada', 'Controle a volta'], ['nordic_curl'], 2.5),
  ex('nordic_curl', 'Flexão nórdica', ['hamstrings'], [], 'Apoio para os pés', 'isolation', ['Muito intenso — comece com amplitude parcial'], ['leg_curl'], 1, true),
  ex('hip_thrust', 'Elevação pélvica (hip thrust)', ['glutes'], ['hamstrings'], 'Barra e banco', 'compound',
    ['Queixo levemente recolhido', 'Pausa de 1 s no topo', 'Canelas verticais no topo'], ['glute_bridge', 'machine_hip_thrust'], 5),
  ex('glute_bridge', 'Ponte de glúteos', ['glutes'], ['hamstrings'], 'Barra ou anilha', 'compound', ['Pausa no topo'], ['hip_thrust'], 5),
  ex('machine_hip_thrust', 'Hip thrust máquina', ['glutes'], ['hamstrings'], 'Máquina', 'compound', ['Pausa no topo'], ['hip_thrust'], 5),
  ex('standing_calf_raise', 'Panturrilha em pé', ['calves'], [], 'Máquina ou degrau', 'isolation',
    ['Pausa de 1–2 s alongado embaixo', 'Amplitude completa'], ['leg_press_calf', 'seated_calf_raise'], 5),
  ex('leg_press_calf', 'Panturrilha no leg press', ['calves'], [], 'Leg press', 'isolation', ['Pausa alongado'], ['standing_calf_raise'], 5),
  ex('seated_calf_raise', 'Panturrilha sentado', ['calves'], [], 'Máquina', 'isolation', ['Enfatiza o sóleo', 'Pausa alongado'], ['standing_calf_raise'], 5),
  ex('cable_crunch', 'Abdominal na polia', ['abs'], [], 'Polia alta + corda', 'isolation', ['Flexione a coluna, não o quadril'], ['crunch', 'hanging_knee_raise'], 2.5),
  ex('crunch', 'Abdominal supra', ['abs'], [], 'Colchonete', 'isolation', ['Movimento curto e controlado'], ['cable_crunch'], 1, true),
  ex('hanging_knee_raise', 'Elevação de joelhos na barra', ['abs'], [], 'Barra fixa', 'isolation', ['Retroversão do quadril no topo'], ['crunch'], 1, true),
  ex('plank', 'Prancha', ['abs'], [], 'Colchonete', 'isolation', ['Registre segundos como repetições'], ['crunch'], 1, true),
];

export const EXERCISE_INDEX: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function exerciseById(id: string, custom: CustomExercise[] = []): Exercise | undefined {
  const c = custom.find((x) => x.id === id);
  if (c) {
    return { ...c, primary: c.primary as Muscle[], secondary: c.secondary as Muscle[], substitutes: [], increment: 1 };
  }
  return EXERCISE_INDEX[id];
}

// ───────────────────────────── Default program ─────────────────────────────

const pe = (exerciseId: string, sets: number, repMin: number, repMax: number, restSec: number, rir = 2): PlannedExercise => ({
  id: exerciseId,
  exerciseId,
  sets,
  repMin,
  repMax,
  rirTarget: rir,
  restSec,
});

/**
 * Post-adaptation Upper/Lower template. Weekly DIRECT working sets per volume
 * group land inside the default targets (verified by tests):
 * chest 8 · back 11 · shoulders 8 · biceps 9 · triceps 8 · forearms 7 ·
 * quads 10 · hamstrings 10 · glutes 8 · calves 8 · abs 5.
 */
export function defaultTemplates(): WorkoutTemplate[] {
  return [
    {
      id: 'upper_a', code: 'Upper A', name: 'Superior A', weekday: 1, order: 0, emphasis: 'Bíceps e antebraços',
      exercises: [
        pe('bench_press', 4, 6, 10, 150),
        pe('lat_pulldown', 3, 8, 12, 120),
        pe('seated_cable_row', 3, 8, 12, 120),
        pe('lateral_raise', 3, 12, 20, 75),
        pe('barbell_curl', 3, 8, 12, 90),
        pe('hammer_curl', 3, 10, 15, 75),
        pe('rope_pushdown', 4, 10, 15, 75),
        pe('wrist_curl', 3, 12, 20, 60),
      ],
    },
    {
      id: 'lower_a', code: 'Lower A', name: 'Inferior A', weekday: 2, order: 1, emphasis: 'Quadríceps',
      exercises: [
        pe('squat', 4, 6, 10, 180),
        pe('leg_extension', 3, 10, 15, 90),
        pe('rdl', 2, 8, 12, 150),
        pe('leg_curl', 3, 10, 15, 90),
        pe('standing_calf_raise', 4, 10, 15, 75),
        pe('cable_crunch', 2, 10, 15, 60),
      ],
    },
    {
      id: 'upper_b', code: 'Upper B', name: 'Superior B', weekday: 4, order: 2, emphasis: 'Tríceps, antebraços e ombros',
      exercises: [
        pe('incline_db_press', 4, 8, 12, 120),
        pe('chest_supported_row', 3, 8, 12, 120),
        pe('lat_pulldown', 2, 10, 15, 90),
        pe('shoulder_press', 2, 8, 12, 120),
        pe('lateral_raise', 3, 12, 20, 75),
        pe('incline_db_curl', 3, 10, 15, 75),
        pe('overhead_cable_ext', 4, 10, 15, 75),
        pe('reverse_curl', 2, 10, 15, 60),
        pe('wrist_extension', 2, 12, 20, 60),
      ],
    },
    {
      id: 'lower_b', code: 'Lower B', name: 'Inferior B', weekday: 5, order: 3, emphasis: 'Cadeia posterior',
      exercises: [
        pe('rdl', 3, 6, 10, 180),
        pe('leg_curl', 2, 10, 15, 90),
        pe('hip_thrust', 3, 8, 12, 120),
        pe('leg_press', 3, 10, 15, 120),
        pe('seated_calf_raise', 4, 12, 20, 60),
        pe('hanging_knee_raise', 3, 8, 15, 60),
      ],
    },
  ];
}

export const WEEK_PLAN: { weekday: number; kind: 'training' | 'recovery' | 'active_recovery' | 'rest'; templateId?: string; label: string }[] = [
  { weekday: 1, kind: 'training', templateId: 'upper_a', label: 'Upper A' },
  { weekday: 2, kind: 'training', templateId: 'lower_a', label: 'Lower A' },
  { weekday: 3, kind: 'recovery', label: 'Recuperação' },
  { weekday: 4, kind: 'training', templateId: 'upper_b', label: 'Upper B' },
  { weekday: 5, kind: 'training', templateId: 'lower_b', label: 'Lower B' },
  { weekday: 6, kind: 'active_recovery', label: 'Recuperação ativa' },
  { weekday: 0, kind: 'rest', label: 'Descanso' },
];

/**
 * Adaptation mode: ~60% of the sets (min 1, max 2 for isolation / 3 compound),
 * RIR 3–4. Used for the first weeks back from inactivity.
 */
export function adaptPlanned(p: PlannedExercise, adaptation: boolean): PlannedExercise {
  if (!adaptation) return p;
  const exDef = EXERCISE_INDEX[p.exerciseId];
  const cap = exDef?.kind === 'compound' ? 3 : 2;
  return { ...p, sets: Math.max(1, Math.min(cap, Math.round(p.sets * 0.6))), rirTarget: Math.max(p.rirTarget, 3) };
}

// ───────────────────────────── Volume ─────────────────────────────

export interface GroupVolume {
  direct: number;
  indirect: number;
  /** direct + 0.5 × indirect (fractional counting, shown as context only). */
  fractional: number;
}

function groupOf(m: Muscle): string | undefined {
  return Object.entries(VOLUME_GROUPS).find(([, g]) => g.muscles.includes(m))?.[0];
}

export function addSetToVolume(vol: Record<string, GroupVolume>, exDef: Exercise, n = 1) {
  const directGroups = new Set(exDef.primary.map(groupOf).filter(Boolean) as string[]);
  const indirectGroups = new Set((exDef.secondary.map(groupOf).filter(Boolean) as string[]).filter((g) => !directGroups.has(g)));
  for (const g of directGroups) {
    vol[g] ??= { direct: 0, indirect: 0, fractional: 0 };
    vol[g].direct += n;
    vol[g].fractional += n;
  }
  for (const g of indirectGroups) {
    vol[g] ??= { direct: 0, indirect: 0, fractional: 0 };
    vol[g].indirect += n;
    vol[g].fractional += n * 0.5;
  }
}

export function emptyVolume(): Record<string, GroupVolume> {
  return Object.fromEntries(Object.keys(VOLUME_GROUPS).map((g) => [g, { direct: 0, indirect: 0, fractional: 0 }]));
}

/** Planned weekly volume from templates. */
export function plannedWeeklyVolume(templates: WorkoutTemplate[], adaptation = false, custom: CustomExercise[] = []): Record<string, GroupVolume> {
  const vol = emptyVolume();
  for (const t of templates) {
    if (t.weekday == null) continue;
    for (const p of t.exercises) {
      const def = exerciseById(p.exerciseId, custom);
      if (def) addSetToVolume(vol, def, adaptPlanned(p, adaptation).sets);
    }
  }
  return vol;
}

/** Performed working-set volume across sessions within [from, to]. */
export function performedVolume(sessions: WorkoutSession[], from: string, to: string, custom: CustomExercise[] = []): Record<string, GroupVolume> {
  const vol = emptyVolume();
  for (const s of sessions) {
    if (s.status === 'abandoned' || s.date < from || s.date > to) continue;
    for (const set of s.sets) {
      if (set.type !== 'working') continue;
      const def = exerciseById(set.exerciseId, custom);
      if (def) addSetToVolume(vol, def, 1);
    }
  }
  return vol;
}

// ───────────────────────────── Strength ─────────────────────────────

/**
 * Estimated 1RM (Epley), using reps + RIR as "reps to failure".
 * Only computed for ≤ 12 effective reps where the equation is reasonable.
 */
export function estimate1RM(loadKg: number, reps: number, rir = 0): number | null {
  const eff = reps + rir;
  if (loadKg <= 0 || reps <= 0 || eff > 12) return null;
  if (eff === 1) return loadKg;
  return loadKg * (1 + eff / 30);
}

export function bestSet(sets: WorkoutSet[]): WorkoutSet | undefined {
  return [...sets]
    .filter((s) => s.type === 'working')
    .sort((a, b) => (estimate1RM(b.loadKg, b.reps, b.rir) ?? b.loadKg) - (estimate1RM(a.loadKg, a.reps, a.rir) ?? a.loadKg))[0];
}

export interface ExerciseHistoryPoint {
  date: string;
  sessionId: string;
  sets: WorkoutSet[];
  topLoad: number;
  e1rm: number | null;
  volumeLoad: number;
}

export function exerciseHistory(sessions: WorkoutSession[], exerciseId: string): ExerciseHistoryPoint[] {
  return sessions
    .filter((s) => s.status !== 'abandoned')
    .map((s) => {
      const sets = s.sets.filter((x) => x.exerciseId === exerciseId && x.type === 'working');
      if (!sets.length) return null;
      const e1 = sets.map((x) => estimate1RM(x.loadKg, x.reps, x.rir)).filter((v): v is number => v != null);
      return {
        date: s.date,
        sessionId: s.id,
        sets,
        topLoad: Math.max(...sets.map((x) => x.loadKg)),
        e1rm: e1.length ? Math.max(...e1) : null,
        volumeLoad: sets.reduce((a, x) => a + x.loadKg * x.reps, 0),
      };
    })
    .filter((x): x is ExerciseHistoryPoint => x != null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface PersonalRecord {
  exerciseId: string;
  kind: 'e1rm' | 'load';
  value: number;
  date: string;
}

export function personalRecords(sessions: WorkoutSession[]): Record<string, { e1rm?: PersonalRecord; load?: PersonalRecord }> {
  const out: Record<string, { e1rm?: PersonalRecord; load?: PersonalRecord }> = {};
  for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    if (s.status === 'abandoned') continue;
    for (const set of s.sets) {
      if (set.type !== 'working') continue;
      const r = (out[set.exerciseId] ??= {});
      const e = estimate1RM(set.loadKg, set.reps, set.rir);
      if (e != null && (!r.e1rm || e > r.e1rm.value)) r.e1rm = { exerciseId: set.exerciseId, kind: 'e1rm', value: e, date: s.date };
      if (!r.load || set.loadKg > r.load.value) r.load = { exerciseId: set.exerciseId, kind: 'load', value: set.loadKg, date: s.date };
    }
  }
  return out;
}

export interface ProgressionSuggestion {
  action: 'increase_load' | 'increase_reps' | 'hold' | 'first_time' | 'hold_recovery';
  loadKg?: number;
  text: string;
}

/**
 * Conservative double progression driven by RIR:
 *  - All planned working sets hit the top of the rep range with RIR ≥ target → add the smallest increment.
 *  - Otherwise keep the load and aim for +1 rep on some sets.
 *  - If today's recovery indicators are reduced, hold — never push load/volume.
 */
export function suggestProgression(planned: PlannedExercise, last: ExerciseHistoryPoint | undefined, exDef: Exercise | undefined, recoveryReduced: boolean): ProgressionSuggestion {
  if (!last) return { action: 'first_time', text: `Primeira vez: escolha uma carga em que termine cada série com ~${planned.rirTarget + 1} repetições em reserva.` };
  const top = last.topLoad;
  if (recoveryReduced) return { action: 'hold_recovery', loadKg: top, text: `Indicadores de recuperação reduzidos hoje: mantenha ${top} kg ou reduza. Não é dia de progredir.` };
  const working = last.sets;
  const allTop = working.length >= planned.sets && working.every((s) => s.reps >= planned.repMax && (s.rir == null || s.rir >= planned.rirTarget));
  if (allTop) {
    const inc = exDef?.increment ?? 2.5;
    return { action: 'increase_load', loadKg: top + inc, text: `Você atingiu ${planned.repMax} repetições em todas as séries com folga. Sugestão: ${top + inc} kg (+${inc} kg) e volte ao início da faixa (${planned.repMin}).` };
  }
  const tooHard = working.some((s) => s.rir != null && s.rir < planned.rirTarget - 1);
  if (tooHard) return { action: 'hold', loadKg: top, text: `Algumas séries ficaram mais próximas da falha que o alvo (RIR ${planned.rirTarget}). Mantenha ${top} kg e priorize a técnica.` };
  return { action: 'increase_reps', loadKg: top, text: `Mantenha ${top} kg e busque +1 repetição em alguma série, até ${planned.repMax}.` };
}

/** Planned session for a calendar day. */
export function plannedDay(day: string, weekdayNum: number) {
  void day;
  return WEEK_PLAN.find((w) => w.weekday === weekdayNum)!;
}

export function lastTrainedByMuscle(sessions: WorkoutSession[], custom: CustomExercise[] = []): Record<Muscle, { at: string; directSets: number; indirectSets: number } | undefined> {
  const out = {} as Record<Muscle, { at: string; directSets: number; indirectSets: number } | undefined>;
  const sorted = [...sessions].filter((s) => s.status !== 'abandoned').sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  for (const m of MUSCLE_KEYS) {
    for (const s of sorted) {
      let d = 0;
      let i = 0;
      for (const set of s.sets) {
        if (set.type !== 'working') continue;
        const def = exerciseById(set.exerciseId, custom);
        if (!def) continue;
        if (def.primary.includes(m)) d++;
        else if (def.secondary.includes(m)) i++;
      }
      if (d + i > 0) {
        out[m] = { at: s.finishedAt ?? s.startedAt, directSets: d, indirectSets: i };
        break;
      }
    }
  }
  return out;
}

export function sessionsInWeek(sessions: WorkoutSession[], weekStartDay: string): WorkoutSession[] {
  const end = addDays(weekStartDay, 6);
  return sessions.filter((s) => s.status === 'completed' && s.date >= weekStartDay && s.date <= end);
}
