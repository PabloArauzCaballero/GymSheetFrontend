'use client';

import { useState } from 'react';
import {
  ONBOARDING_FOCUS_OPTIONS,
  ONBOARDING_LIMITATION_OPTIONS,
  ONBOARDING_MAX_FOCUS,
  ONBOARDING_MINUTES_OPTIONS,
} from '@gymsheet/hooks';

function Chips({
  label,
  hint,
  options,
  selected,
  onToggle,
}: Readonly<{
  label: string;
  hint?: string;
  options: ReadonlyArray<{ value: string | number; label: string }>;
  selected: ReadonlyArray<string | number>;
  onToggle: (value: string | number) => void;
}>) {
  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-semibold">{label}</legend>
      {hint ? <p className="text-[13px] text-[var(--text-muted)]">{hint}</p> : null}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = selected.includes(option.value);
          return (
            <button
              aria-pressed={on}
              className={`min-h-11 rounded-full border px-4 text-sm transition-colors duration-[var(--dur-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--volt)] ${on ? 'border-[var(--volt)] bg-[color-mix(in_srgb,var(--volt)_14%,transparent)]' : 'border-[var(--border-subtle)]'}`}
              key={option.value}
              onClick={() => onToggle(option.value)}
              type="button"
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function toggled<T>(list: readonly T[], value: T, max = Infinity): T[] {
  if (list.includes(value)) return list.filter((item) => item !== value);
  return list.length >= max ? [...list] : [...list, value];
}

/**
 * Preguntas opcionales que Repi aprovecha: minutos por sesión, músculos de foco
 * y molestias (estas últimas exigen el permiso de salud). Todo se puede dejar en blanco.
 */
export function OnboardingExtras({
  minutes,
  limitations,
  focus,
  onMinutes,
  onLimitations,
  onFocus,
}: Readonly<{
  minutes: number | null;
  limitations: string[];
  focus: string[];
  onMinutes: (value: number | null) => void;
  onLimitations: (value: string[]) => void;
  onFocus: (value: string[]) => void;
}>) {
  return (
    <section aria-label="Para armar tu rutina" className="grid gap-5 border-t border-[var(--border-subtle)] pt-5">
      <div className="grid gap-1">
        <h2 className="text-[17px] font-semibold">Para armar tu rutina</h2>
        <p className="text-[13px] text-[var(--text-muted)]">Opcional. Repi lo usa para no volver a preguntarte.</p>
      </div>
      <Chips
        label="Tiempo por sesión"
        onToggle={(value) => onMinutes(minutes === value ? null : Number(value))}
        options={ONBOARDING_MINUTES_OPTIONS}
        selected={minutes ? [minutes] : []}
      />
      <Chips
        hint={`Hasta ${ONBOARDING_MAX_FOCUS}.`}
        label="Músculos en los que quieres enfocarte"
        onToggle={(value) => onFocus(toggled(focus, String(value), ONBOARDING_MAX_FOCUS))}
        options={ONBOARDING_FOCUS_OPTIONS}
        selected={focus}
      />
      <Chips
        hint="Evitamos ejercicios que las empeoren. Requiere tu permiso de salud."
        label="Molestias o lesiones"
        onToggle={(value) => onLimitations(toggled(limitations, String(value)))}
        options={ONBOARDING_LIMITATION_OPTIONS}
        selected={limitations}
      />
    </section>
  );
}

/** Estado de los tres campos opcionales, sembrado con lo ya guardado en el perfil. */
export function useOnboardingExtras(initial: {
  sessionMinutes?: number | null;
  limitations?: string[] | null;
  focusMuscles?: string[] | null;
}) {
  const [minutes, onMinutes] = useState<number | null>(initial.sessionMinutes ?? null);
  const [limitations, onLimitations] = useState<string[]>(initial.limitations ?? []);
  const [focus, onFocus] = useState<string[]>(initial.focusMuscles ?? []);
  return { minutes, limitations, focus, onMinutes, onLimitations, onFocus };
}
