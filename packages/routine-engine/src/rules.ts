import type { Goal, Joint, Level, Limitation, Muscle, Pattern, Weekday } from './types';

/**
 * Tablas de las reglas R1-R8. Todo número del motor vive aquí, a la vista, para
 * poder revisarlo con un entrenador sin leer lógica. Las citas están marcadas
 * `verificar`: no salen a pantalla hasta que alguien las confirme.
 */

export const ENGINE_VERSION = '1.0.0';
export const DEFAULT_SESSION_MINUTES = 60;
export const MIN_SESSION_MINUTES = 15;
export const WARMUP_MINUTES = 6;
/** Segundos de trabajo por serie (ejecución + preparación), para estimar la duración. */
export const SET_WORK_SECONDS = 45;
export const MIN_SETS = 2;
export const MAX_SETS = 5;

/** Material por lugar de entreno (un toque en la pregunta «¿Dónde entrenas?»). */
export const EQUIPMENT_PRESETS = {
  gym: ['maquina', 'mancuernas', 'banco', 'peso_corporal', 'polea', 'barra', 'smith', 'barra_dominadas', 'banda', 'kettlebell'],
  home: ['mancuernas', 'banco', 'banda', 'peso_corporal', 'barra_dominadas', 'kettlebell'],
  none: ['peso_corporal', 'banda'],
} as const;
export type EquipmentPreset = keyof typeof EQUIPMENT_PRESETS;

// ---------------------------------------------------------------- R1 · partición
export type SlotId =
  | 'sq' | 'lunge' | 'hg' | 'glute' | 'quadExt' | 'legCurl' | 'calf' | 'core'
  | 'hPush' | 'vPush' | 'fly' | 'lateral' | 'tri'
  | 'hPull' | 'vPull' | 'rear' | 'bi';

export type Slot = { patterns: readonly Pattern[]; compound: boolean };

export const SLOTS: Record<SlotId, Slot> = {
  sq: { patterns: ['squat'], compound: true },
  lunge: { patterns: ['lunge', 'squat'], compound: true },
  hg: { patterns: ['hinge'], compound: true },
  glute: { patterns: ['hip_extension', 'hip_abduction'], compound: false },
  quadExt: { patterns: ['knee_extension', 'lunge'], compound: false },
  legCurl: { patterns: ['knee_flexion'], compound: false },
  calf: { patterns: ['calf'], compound: false },
  core: { patterns: ['core_stability', 'core_flexion', 'core_rotation'], compound: false },
  hPush: { patterns: ['horizontal_push'], compound: true },
  vPush: { patterns: ['vertical_push'], compound: true },
  fly: { patterns: ['chest_fly'], compound: false },
  lateral: { patterns: ['lateral_raise'], compound: false },
  tri: { patterns: ['elbow_extension'], compound: false },
  hPull: { patterns: ['horizontal_pull'], compound: true },
  vPull: { patterns: ['vertical_pull'], compound: true },
  rear: { patterns: ['rear_delt'], compound: false },
  bi: { patterns: ['elbow_flexion'], compound: false },
};

export type DayTemplate = { label: string; slots: readonly SlotId[] };

const FULL_A: DayTemplate = { label: 'Cuerpo completo A', slots: ['sq', 'hPush', 'hPull', 'hg', 'core', 'lateral'] };
const FULL_B: DayTemplate = { label: 'Cuerpo completo B', slots: ['hg', 'vPush', 'vPull', 'lunge', 'bi', 'tri'] };
const FULL_C: DayTemplate = { label: 'Cuerpo completo C', slots: ['sq', 'hPush', 'vPull', 'legCurl', 'rear', 'core'] };
const UPPER_A: DayTemplate = { label: 'Torso A', slots: ['hPush', 'hPull', 'vPush', 'vPull', 'tri', 'bi', 'lateral'] };
const UPPER_B: DayTemplate = { label: 'Torso B', slots: ['vPull', 'hPush', 'hPull', 'rear', 'lateral', 'bi', 'tri'] };
const LOWER_A: DayTemplate = { label: 'Pierna A', slots: ['sq', 'hg', 'quadExt', 'legCurl', 'calf', 'core'] };
const LOWER_B: DayTemplate = { label: 'Pierna B', slots: ['hg', 'lunge', 'sq', 'glute', 'calf', 'core'] };
const PUSH: DayTemplate = { label: 'Empuje', slots: ['hPush', 'vPush', 'fly', 'lateral', 'tri'] };
const PULL: DayTemplate = { label: 'Tirón', slots: ['vPull', 'hPull', 'rear', 'bi'] };
const LEGS: DayTemplate = { label: 'Pierna', slots: ['sq', 'hg', 'lunge', 'legCurl', 'calf', 'core'] };
const PUSH_B: DayTemplate = { label: 'Empuje B', slots: ['vPush', 'hPush', 'fly', 'lateral', 'tri'] };
const PULL_B: DayTemplate = { label: 'Tirón B', slots: ['hPull', 'vPull', 'rear', 'bi'] };
const LEGS_B: DayTemplate = { label: 'Pierna B', slots: ['hg', 'lunge', 'sq', 'glute', 'calf', 'core'] };

/** Cuántos días admite cada perfil: el motor baja los pedidos si se pasan. */
export function maxDays(level: Level, goal: Goal, gentle: boolean): number {
  if (gentle) return 3;
  if (goal === 'SALUD_GENERAL') return 4;
  return level === 'BEGINNER' ? 4 : 6;
}

/** Plantillas de día según los días finales, el nivel y el objetivo. */
export function templatesFor(days: number, level: Level, goal: Goal, gentle: boolean): DayTemplate[] {
  const wantsSplit =
    level !== 'BEGINNER' && (goal === 'HIPERTROFIA' || goal === 'FUERZA' || goal === 'RENDIMIENTO_DEPORTIVO');
  switch (days) {
    case 1:
    case 2:
      return [FULL_A, FULL_B];
    case 3:
      return gentle || !wantsSplit ? [FULL_A, FULL_B, FULL_C] : [PUSH, PULL, LEGS];
    case 4:
      return [UPPER_A, LOWER_A, UPPER_B, LOWER_B];
    case 5:
      return [UPPER_A, LOWER_A, PUSH, PULL, LEGS_B];
    default:
      return [PUSH, PULL, LEGS, PUSH_B, PULL_B, LEGS_B];
  }
}

/** Días de la semana por defecto (descanso entre sesiones del mismo grupo). */
export const DEFAULT_WEEKDAYS: Record<number, readonly Weekday[]> = {
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
};

// ---------------------------------------------------------------- R2 · volumen
/** Series semanales directas por músculo para un objetivo de hipertrofia, según el nivel. */
export const BASE_WEEKLY_SETS: Record<Level, number> = { BEGINNER: 8, INTERMEDIATE: 12, ADVANCED: 15 };

/** Músculos pequeños o muy trabajados de forma indirecta necesitan menos series directas. */
export const MUSCLE_FACTOR: Record<Muscle, number> = {
  chest: 1,
  back: 1.2,
  shoulders: 0.9,
  quads: 1,
  hamstrings: 0.8,
  glutes: 0.7,
  biceps: 0.7,
  triceps: 0.7,
  calves: 0.6,
  core: 0.6,
};

export const GOAL_VOLUME_FACTOR: Record<Goal, number> = {
  HIPERTROFIA: 1,
  FUERZA: 0.8,
  RENDIMIENTO_DEPORTIVO: 0.8,
  PERDIDA_GRASA: 0.8,
  RESISTENCIA: 0.7,
  SALUD_GENERAL: 0.6,
  REHABILITACION: 0.5,
};
export const FOCUS_BONUS_SETS = 3;
export const MAX_WEEKLY_SETS = 20;
export const MIN_WEEKLY_SETS = 4;

// ---------------------------------------------------------------- R3 · reps y RIR
export type RepScheme = { repsMin: number; repsMax: number; rir: number };

export function repScheme(goal: Goal, mechanics: 'compound' | 'isolation', tier: number, level: Level): RepScheme {
  const compound = mechanics === 'compound';
  // Principiantes: un RIR más (más margen para aprender la técnica).
  const beginnerRir = level === 'BEGINNER' ? 1 : 0;
  switch (goal) {
    case 'FUERZA':
      if (compound && tier === 1) return { repsMin: 3, repsMax: 6, rir: 2 + beginnerRir };
      return compound
        ? { repsMin: 6, repsMax: 10, rir: 2 + beginnerRir }
        : { repsMin: 8, repsMax: 12, rir: 2 + beginnerRir };
    case 'RENDIMIENTO_DEPORTIVO':
      return compound
        ? { repsMin: 4, repsMax: 8, rir: 2 + beginnerRir }
        : { repsMin: 8, repsMax: 12, rir: 3 };
    case 'RESISTENCIA':
      return compound ? { repsMin: 12, repsMax: 15, rir: 3 } : { repsMin: 15, repsMax: 20, rir: 3 };
    case 'PERDIDA_GRASA':
      return compound
        ? { repsMin: 8, repsMax: 12, rir: 2 + beginnerRir }
        : { repsMin: 12, repsMax: 15, rir: 2 + beginnerRir };
    case 'SALUD_GENERAL':
      return compound ? { repsMin: 8, repsMax: 12, rir: 3 } : { repsMin: 10, repsMax: 15, rir: 3 };
    case 'REHABILITACION':
      return { repsMin: 12, repsMax: 15, rir: 4 };
    case 'HIPERTROFIA':
    default:
      return compound
        ? { repsMin: 6, repsMax: 10, rir: 2 + beginnerRir }
        : { repsMin: 10, repsMax: 15, rir: 2 };
  }
}

/** R8 · plantilla suave: mucho margen y descansos holgados. */
export const GENTLE_SCHEME: RepScheme = { repsMin: 12, repsMax: 15, rir: 4 };
export const GENTLE_REST_SECONDS = 75;

// ---------------------------------------------------------------- R4 · descansos
export function restSeconds(goal: Goal, mechanics: 'compound' | 'isolation', tier: number): number {
  const compound = mechanics === 'compound';
  switch (goal) {
    case 'FUERZA':
      return compound ? (tier === 1 ? 180 : 120) : 90;
    case 'RENDIMIENTO_DEPORTIVO':
      return compound ? 150 : 75;
    case 'HIPERTROFIA':
      return compound ? (tier === 1 ? 120 : 90) : 75;
    case 'RESISTENCIA':
      return 45;
    case 'PERDIDA_GRASA':
      return compound ? 75 : 60;
    case 'SALUD_GENERAL':
      return compound ? 90 : 60;
    case 'REHABILITACION':
      return 75;
  }
}

// ---------------------------------------------------------------- R5 · selección
export const MAX_DIFFICULTY: Record<Level, number> = { BEGINNER: 2, INTERMEDIATE: 3, ADVANCED: 3 };
export const TIER_SCORE: Record<number, number> = { 1: 30, 2: 20, 3: 10 };
export const USED_PENALTY = 40;
export const STRESS_PENALTY = 3;
export const LIMITATION_STRESS1_PENALTY = 15;
export const JITTER_RANGE = 12;

export const LIMITATION_JOINT: Partial<Record<Limitation, Joint>> = {
  RODILLA: 'knee',
  HOMBRO: 'shoulder',
  ESPALDA_BAJA: 'lowBack',
  CUELLO: 'neck',
  MUNECA: 'wrist',
  CODO: 'elbow',
  CADERA: 'hip',
};

/** Limitaciones que activan la plantilla suave y el aviso profesional (R8). */
export const SAFETY_LIMITATIONS: readonly Limitation[] = ['CARDIOVASCULAR', 'EMBARAZO', 'POSTOPERATORIO'];

export const PUSH_PATTERNS: readonly Pattern[] = ['horizontal_push', 'vertical_push', 'chest_fly', 'front_raise'];
export const PULL_PATTERNS: readonly Pattern[] = ['horizontal_pull', 'vertical_pull', 'rear_delt'];

// ---------------------------------------------------------------- R7 · progresión
export function planWeeks(level: Level, goal: Goal): number {
  if (goal === 'REHABILITACION') return 6;
  return level === 'BEGINNER' ? 8 : 12;
}

export function deloadEvery(level: Level): 4 | 5 | 6 {
  return level === 'ADVANCED' ? 4 : level === 'INTERMEDIATE' ? 5 : 6;
}

export const PROGRESSION_GOALS: readonly Goal[] = ['HIPERTROFIA', 'FUERZA'];

export const GOAL_NAMES: Record<Goal, string> = {
  HIPERTROFIA: 'Hipertrofia',
  FUERZA: 'Fuerza',
  RESISTENCIA: 'Resistencia',
  PERDIDA_GRASA: 'Pérdida de grasa',
  SALUD_GENERAL: 'Salud general',
  RENDIMIENTO_DEPORTIVO: 'Rendimiento deportivo',
  REHABILITACION: 'Rehabilitación',
};

export const MUSCLE_NAMES_ES: Record<Muscle, string> = {
  chest: 'pecho',
  back: 'espalda',
  shoulders: 'hombros',
  biceps: 'bíceps',
  triceps: 'tríceps',
  quads: 'cuádriceps',
  hamstrings: 'isquiotibiales',
  glutes: 'glúteos',
  calves: 'pantorrillas',
  core: 'abdomen',
};

export const PATTERN_WHY: Record<Pattern, string> = {
  squat: 'Sentadilla: la base del tren inferior.',
  hinge: 'Bisagra de cadera: trabaja la cadena posterior.',
  lunge: 'Zancada: fuerza de pierna y equilibrio por separado.',
  hip_extension: 'Extensión de cadera: glúteos directos.',
  knee_extension: 'Extensión de rodilla: aísla el cuádriceps.',
  knee_flexion: 'Curl de pierna: aísla los isquiotibiales.',
  hip_abduction: 'Abducción: glúteo medio y estabilidad de cadera.',
  hip_adduction: 'Aducción: musculatura interna del muslo.',
  calf: 'Pantorrillas: se entrenan mejor de forma directa.',
  horizontal_push: 'Empuje horizontal: pecho, hombro y tríceps.',
  vertical_push: 'Empuje vertical: hombros y tríceps.',
  chest_fly: 'Aperturas: aíslan el pecho.',
  horizontal_pull: 'Remo: espalda media y estabilidad del hombro.',
  vertical_pull: 'Tirón vertical: dorsales y bíceps.',
  rear_delt: 'Deltoides posterior: equilibra el empuje y cuida el hombro.',
  lateral_raise: 'Elevaciones laterales: anchura del hombro.',
  front_raise: 'Elevación frontal: deltoides anterior.',
  shrug: 'Encogimientos: trapecio superior.',
  elbow_flexion: 'Flexión de codo: bíceps.',
  elbow_extension: 'Extensión de codo: tríceps.',
  core_flexion: 'Abdomen: flexión de tronco.',
  core_stability: 'Abdomen: estabilidad del tronco.',
  core_rotation: 'Abdomen: control de la rotación.',
};
