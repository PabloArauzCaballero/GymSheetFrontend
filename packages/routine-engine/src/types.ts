/**
 * Contrato del motor de rutinas de Repi.
 *
 * Puro y sin dependencias de runtime: el mismo código corre en el móvil, en la
 * web y en las pruebas, y con la misma entrada devuelve siempre la misma salida.
 */

export const GOALS = [
  'HIPERTROFIA',
  'FUERZA',
  'RESISTENCIA',
  'PERDIDA_GRASA',
  'SALUD_GENERAL',
  'RENDIMIENTO_DEPORTIVO',
  'REHABILITACION',
] as const;
export type Goal = (typeof GOALS)[number];

export const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;
export type Level = (typeof LEVELS)[number];

export const MUSCLES = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const PATTERNS = [
  'squat',
  'hinge',
  'lunge',
  'hip_extension',
  'knee_extension',
  'knee_flexion',
  'hip_abduction',
  'hip_adduction',
  'calf',
  'horizontal_push',
  'vertical_push',
  'chest_fly',
  'horizontal_pull',
  'vertical_pull',
  'rear_delt',
  'lateral_raise',
  'front_raise',
  'shrug',
  'elbow_flexion',
  'elbow_extension',
  'core_flexion',
  'core_stability',
  'core_rotation',
] as const;
export type Pattern = (typeof PATTERNS)[number];

export const JOINTS = ['knee', 'shoulder', 'lowBack', 'elbow', 'wrist', 'neck', 'hip'] as const;
export type Joint = (typeof JOINTS)[number];

/** Zonas con limitación (lista cerrada, igual que el onboarding del backend). */
export const LIMITATIONS = [
  'RODILLA',
  'HOMBRO',
  'ESPALDA_BAJA',
  'CUELLO',
  'MUNECA',
  'CODO',
  'CADERA',
  'CARDIOVASCULAR',
  'EMBARAZO',
  'POSTOPERATORIO',
] as const;
export type Limitation = (typeof LIMITATIONS)[number];

/** Un día de la semana, 1 = lunes … 7 = domingo (igual que el borrador de rutina). */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Un ejercicio del pool con sus rasgos de entrenamiento. */
export type PoolExercise = {
  /** Identidad que viaja a la rutina: el id real del catálogo cuando el pool viene del backend. */
  id: string;
  /** Clave curada estable (desempate determinista). Si falta, se usa `id`. */
  key?: string;
  name: string;
  nameEs: string;
  pattern: Pattern;
  primary: Muscle;
  secondary: readonly Muscle[];
  mechanics: 'compound' | 'isolation';
  /** Material necesario: hacen falta todas las etiquetas. */
  equipment: readonly string[];
  /** 1 = sencillo, 3 = técnico. */
  difficulty: number;
  /** Estrés articular 0-2 por articulación. */
  stress: Partial<Record<Joint, number>>;
  unilateral: boolean;
  /** 1 = básico imprescindible, 3 = complemento. */
  tier: number;
};

export type EnginePool = { version: string; exercises: readonly PoolExercise[] };

export type EngineInput = {
  goal: Goal;
  level: Level;
  /** Días por semana pedidos (2-6); el motor puede bajarlos y lo explica. */
  daysPerWeek: number;
  /** Minutos por sesión, 15-180. Por defecto 60. */
  sessionMinutes?: number;
  /** Etiquetas de material disponible. Por defecto, todo el pool. */
  equipment?: readonly string[];
  limitations?: readonly Limitation[];
  /** Hasta 3 músculos a priorizar. */
  focusMuscles?: readonly Muscle[];
  /** Días preferidos; se usan solo si coinciden en número con los días finales. */
  weekdays?: readonly Weekday[];
  /** Cambia la variante sin cambiar las reglas: «Otra opción». */
  variantSeed?: number;
  pool: EnginePool;
};

export type ProposalExercise = {
  exerciseId: string;
  nameEs: string;
  name: string;
  pattern: Pattern;
  primary: Muscle;
  mechanics: 'compound' | 'isolation';
  sets: number;
  repsMin: number;
  repsMax: number;
  /** Repeticiones en reserva objetivo. */
  rir: number;
  restSec: number;
  /** Por qué este ejercicio, en una frase. */
  why: string;
};

export type ProposalDay = {
  weekday: Weekday;
  /** «Torso A», «Pierna», «Cuerpo completo B». */
  label: string;
  exercises: ProposalExercise[];
  estimatedMinutes: number;
};

export type RationaleCode = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8';

export type Rationale = {
  code: RationaleCode;
  title: string;
  /** Texto en español para la persona. */
  text: string;
  /**
   * Fuente científica de la regla. Todas están marcadas `verificar: true`: no
   * se muestran al usuario hasta que una persona las revise.
   */
  evidence: { ref: string; verificar: true }[];
};

export type Progression = {
  active: boolean;
  deloadEvery: 4 | 5 | 6 | null;
  /** Progresión doble: se sube peso al llegar al tope de repeticiones en todas las series. */
  method: 'double';
};

export type RoutineProposal = {
  engineVersion: string;
  poolVersion: string;
  variantSeed: number;
  name: string;
  goal: Goal;
  level: Level;
  weeks: number;
  progression: Progression;
  days: ProposalDay[];
  /** Series semanales directas por músculo (solo los que se trabajan). */
  weeklySets: Partial<Record<Muscle, number>>;
  rationale: Rationale[];
  /** Lo que el motor dio por hecho porque faltaba el dato. */
  assumptions: string[];
  warnings: string[];
  /** `true` cuando conviene consultar a un profesional antes de empezar. */
  professionalAdvice: boolean;
};
