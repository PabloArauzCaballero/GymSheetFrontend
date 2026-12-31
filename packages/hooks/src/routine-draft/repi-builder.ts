import {
  EQUIPMENT_PRESETS,
  type EngineInput,
  type EnginePool,
  type EquipmentPreset,
  type Goal,
  type Level,
  type Limitation,
  type Muscle,
} from '@gymsheet/routine-engine';

/**
 * Preguntas de «Repi te la arma»: la misma definición en móvil y web. Solo se
 * pregunta lo que el perfil no sabe, de un toque cada una, y todas se pueden
 * saltar (el motor entonces dice qué supuso).
 */

export type RepiQuestionId = 'goal' | 'level' | 'days' | 'place' | 'limits' | 'minutes';

export type RepiOption<T extends string | number> = { value: T; label: string; hint?: string };

export type RepiAnswers = {
  goal?: Goal;
  level?: Level;
  days?: number;
  place?: EquipmentPreset;
  minutes?: number;
  limits?: Limitation[];
  focus?: Muscle[];
};

export const REPI_GOAL_OPTIONS: RepiOption<Goal>[] = [
  { value: 'HIPERTROFIA', label: 'Ganar músculo', hint: 'Más volumen muscular' },
  { value: 'FUERZA', label: 'Ganar fuerza', hint: 'Mover más peso' },
  { value: 'PERDIDA_GRASA', label: 'Perder grasa', hint: 'Gasto y tono' },
  { value: 'SALUD_GENERAL', label: 'Estar saludable', hint: 'Moverte mejor cada día' },
  { value: 'RESISTENCIA', label: 'Más resistencia', hint: 'Aguantar más tiempo' },
  { value: 'RENDIMIENTO_DEPORTIVO', label: 'Rendir en mi deporte', hint: 'Potencia y fuerza útil' },
  { value: 'REHABILITACION', label: 'Volver tras una lesión', hint: 'Suave y progresivo' },
];

export const REPI_LEVEL_OPTIONS: RepiOption<Level>[] = [
  { value: 'BEGINNER', label: 'Principiante', hint: 'Menos de 6 meses entrenando' },
  { value: 'INTERMEDIATE', label: 'Intermedio', hint: 'De 6 meses a 2 años con constancia' },
  { value: 'ADVANCED', label: 'Avanzado', hint: 'Más de 2 años y dominas los básicos' },
];

export const REPI_DAYS_OPTIONS: RepiOption<number>[] = [2, 3, 4, 5, 6].map((value) => ({
  value,
  label: `${value} días`,
}));

export const REPI_PLACE_OPTIONS: RepiOption<EquipmentPreset>[] = [
  { value: 'gym', label: 'En el gimnasio', hint: 'Máquinas, poleas y barras' },
  { value: 'home', label: 'En casa con material', hint: 'Mancuernas, banco o bandas' },
  { value: 'none', label: 'Sin material', hint: 'Tu peso corporal y bandas' },
];

export const REPI_MINUTES_OPTIONS: RepiOption<number>[] = [30, 45, 60, 75, 90].map((value) => ({
  value,
  label: `${value} min`,
}));

export const REPI_LIMIT_OPTIONS: RepiOption<Limitation>[] = [
  { value: 'RODILLA', label: 'Rodilla' },
  { value: 'HOMBRO', label: 'Hombro' },
  { value: 'ESPALDA_BAJA', label: 'Espalda baja' },
  { value: 'CUELLO', label: 'Cuello' },
  { value: 'MUNECA', label: 'Muñeca' },
  { value: 'CODO', label: 'Codo' },
  { value: 'CADERA', label: 'Cadera' },
  { value: 'EMBARAZO', label: 'Embarazo' },
  { value: 'POSTOPERATORIO', label: 'Operación reciente' },
  { value: 'CARDIOVASCULAR', label: 'Problema de corazón' },
];

export const REPI_QUESTION_TITLES: Record<RepiQuestionId, string> = {
  goal: '¿Qué quieres lograr?',
  level: '¿Cuánta experiencia tienes?',
  days: '¿Cuántos días puedes entrenar?',
  place: '¿Dónde entrenas?',
  limits: '¿Tienes alguna molestia?',
  minutes: '¿Cuánto dura tu sesión?',
};

/** Orden de prioridad: si faltan más de 5, se quedan fuera las últimas. */
const QUESTION_ORDER: RepiQuestionId[] = ['goal', 'level', 'days', 'place', 'limits', 'minutes'];
export const MAX_REPI_QUESTIONS = 5;

/** Qué se le pregunta a la persona: solo lo que el perfil no responde, 5 como máximo. */
export function pendingQuestions(known: RepiAnswers): RepiQuestionId[] {
  const missing = QUESTION_ORDER.filter((id) => {
    switch (id) {
      case 'goal': return known.goal === undefined;
      case 'level': return known.level === undefined;
      case 'days': return known.days === undefined;
      case 'place': return known.place === undefined;
      case 'limits': return known.limits === undefined;
      case 'minutes': return known.minutes === undefined;
    }
  });
  return missing.slice(0, MAX_REPI_QUESTIONS);
}

const GOAL_FROM_PROFILE: Record<string, Goal> = {
  GAIN_MUSCLE: 'HIPERTROFIA',
  LOSE_FAT: 'PERDIDA_GRASA',
  IMPROVE_STRENGTH: 'FUERZA',
  IMPROVE_ENDURANCE: 'RESISTENCIA',
  MAINTAIN_FITNESS: 'SALUD_GENERAL',
  GENERAL_HEALTH: 'SALUD_GENERAL',
  SPORT_PERFORMANCE: 'RENDIMIENTO_DEPORTIVO',
};

const PLACE_FROM_PROFILE: Record<string, EquipmentPreset> = {
  GYM: 'gym',
  HOME: 'home',
  OUTDOORS: 'none',
  MIXED: 'gym',
};

type ProfileLike = {
  primaryGoal?: string | null;
  experienceLevel?: Level | null;
  weeklyFrequency?: number | null;
  trainingLocation?: string | null;
  sessionMinutes?: number | null;
  limitations?: string[] | null;
  focusMuscles?: string[] | null;
  consentHealth?: boolean;
};

const MUSCLE_CODES: Record<string, Muscle> = {
  CHEST: 'chest', BACK: 'back', SHOULDERS: 'shoulders', BICEPS: 'biceps', TRICEPS: 'triceps',
  QUADS: 'quads', HAMSTRINGS: 'hamstrings', GLUTES: 'glutes', CALVES: 'calves', CORE: 'core',
};

/** Lo que el perfil de la persona ya responde (solo datos de salud con su consentimiento). */
export function answersFromProfile(profile: ProfileLike | null | undefined): RepiAnswers {
  if (!profile) return {};
  const answers: RepiAnswers = {};
  const goal = profile.primaryGoal ? GOAL_FROM_PROFILE[profile.primaryGoal] : undefined;
  if (goal) answers.goal = goal;
  if (profile.experienceLevel) answers.level = profile.experienceLevel;
  if (profile.weeklyFrequency && profile.weeklyFrequency >= 2) answers.days = Math.min(6, profile.weeklyFrequency);
  const place = profile.trainingLocation ? PLACE_FROM_PROFILE[profile.trainingLocation] : undefined;
  if (place) answers.place = place;
  if (profile.sessionMinutes) answers.minutes = profile.sessionMinutes;
  if (profile.consentHealth && profile.limitations) {
    const valid = REPI_LIMIT_OPTIONS.map((o) => o.value as string);
    answers.limits = profile.limitations.filter((code): code is Limitation => valid.includes(code));
  }
  const focus = (profile.focusMuscles ?? []).map((code) => MUSCLE_CODES[code]).filter((m): m is Muscle => m !== undefined);
  if (focus.length > 0) answers.focus = focus.slice(0, 3);
  return answers;
}

/**
 * Respuestas → entrada del motor. Lo no respondido se omite (o toma un valor
 * neutro) y el motor lo declara en `assumptions`.
 */
export function answersToInput(answers: RepiAnswers, pool: EnginePool, variantSeed = 0): EngineInput {
  return {
    goal: answers.goal ?? 'SALUD_GENERAL',
    level: answers.level ?? 'BEGINNER',
    daysPerWeek: answers.days ?? 3,
    ...(answers.minutes !== undefined ? { sessionMinutes: answers.minutes } : {}),
    ...(answers.place !== undefined ? { equipment: [...EQUIPMENT_PRESETS[answers.place]] } : {}),
    ...(answers.limits && answers.limits.length > 0 ? { limitations: answers.limits } : {}),
    ...(answers.focus && answers.focus.length > 0 ? { focusMuscles: answers.focus } : {}),
    variantSeed,
    pool,
  };
}
