import { REPI_LIMIT_OPTIONS, REPI_MINUTES_OPTIONS, type RepiAnswers, type RepiOption } from './repi-builder';

/** Músculos de foco del perfil (códigos del backend) con su nombre en español. */
export const ONBOARDING_FOCUS_OPTIONS: RepiOption<string>[] = [
  { value: 'CHEST', label: 'Pecho' },
  { value: 'BACK', label: 'Espalda' },
  { value: 'SHOULDERS', label: 'Hombros' },
  { value: 'BICEPS', label: 'Bíceps' },
  { value: 'TRICEPS', label: 'Tríceps' },
  { value: 'QUADS', label: 'Cuádriceps' },
  { value: 'HAMSTRINGS', label: 'Femorales' },
  { value: 'GLUTES', label: 'Glúteos' },
  { value: 'CALVES', label: 'Pantorrillas' },
  { value: 'CORE', label: 'Abdomen' },
];

export const ONBOARDING_MAX_FOCUS = 3;
export const ONBOARDING_MINUTES_OPTIONS = REPI_MINUTES_OPTIONS;
export const ONBOARDING_LIMITATION_OPTIONS = REPI_LIMIT_OPTIONS;

export type OnboardingExtrasInput = {
  minutes?: number | null;
  limitations?: readonly string[];
  focus?: readonly string[];
  consentHealth: boolean;
  /**
   * En el formulario de onboarding el usuario es dueño de estos campos: un campo vacío
   * viaja como `null` para borrar lo guardado. En «Guardar en mi perfil» se omite.
   */
  clearEmpty?: boolean;
};

/** Los campos opcionales de `PUT /me/onboarding/preferences`. Las molestias solo viajan con el consentimiento de salud. */
export type OnboardingExtrasPayload = {
  sessionMinutes?: number | null;
  limitations?: string[] | null;
  focusMuscles?: string[] | null;
};

export function onboardingExtras(input: OnboardingExtrasInput): OnboardingExtrasPayload {
  const payload: OnboardingExtrasPayload = {};
  const clear = input.clearEmpty === true;
  if (input.minutes) payload.sessionMinutes = input.minutes;
  else if (clear) payload.sessionMinutes = null;
  if (input.consentHealth && input.limitations && input.limitations.length > 0) {
    payload.limitations = [...input.limitations];
  } else if (clear) payload.limitations = null;
  if (input.focus && input.focus.length > 0) payload.focusMuscles = input.focus.slice(0, ONBOARDING_MAX_FOCUS);
  else if (clear) payload.focusMuscles = null;
  return payload;
}

const MUSCLE_TO_CODE: Record<string, string> = {
  chest: 'CHEST', back: 'BACK', shoulders: 'SHOULDERS', biceps: 'BICEPS', triceps: 'TRICEPS',
  quads: 'QUADS', hamstrings: 'HAMSTRINGS', glutes: 'GLUTES', calves: 'CALVES', core: 'CORE',
};

/** Respuestas de Repi → campos opcionales del perfil («Guardar en mi perfil»). */
export function extrasFromAnswers(answers: RepiAnswers, consentHealth: boolean): OnboardingExtrasPayload {
  return onboardingExtras({
    minutes: answers.minutes,
    limitations: answers.limits,
    focus: (answers.focus ?? []).flatMap((m) => (MUSCLE_TO_CODE[m] ? [MUSCLE_TO_CODE[m]] : [])),
    consentHealth,
  });
}

const sameSet = (a: readonly string[] | null | undefined, b: readonly string[] | null | undefined) => {
  const x = [...(a ?? [])].sort();
  const y = [...(b ?? [])].sort();
  return x.length === y.length && x.every((value, i) => value === y[i]);
};

/** ¿Las respuestas de Repi traen algo que el perfil todavía no sabe? Decide si se ofrece «Guardar en mi perfil». */
export function extrasDifferFromProfile(
  extras: OnboardingExtrasPayload,
  profile: { sessionMinutes?: number | null; limitations?: string[] | null; focusMuscles?: string[] | null },
): boolean {
  if (extras.sessionMinutes !== undefined && extras.sessionMinutes !== (profile.sessionMinutes ?? undefined)) return true;
  if (extras.focusMuscles && !sameSet(extras.focusMuscles, profile.focusMuscles)) return true;
  if (extras.limitations && !sameSet(extras.limitations, profile.limitations)) return true;
  return false;
}
