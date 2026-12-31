import { View } from 'react-native';
import {
  ONBOARDING_FOCUS_OPTIONS,
  ONBOARDING_LIMITATION_OPTIONS,
  ONBOARDING_MAX_FOCUS,
  ONBOARDING_MINUTES_OPTIONS,
} from '@gymsheet/hooks';
import { Text } from '@/components/text';
import { ChoiceChip } from '@/components/wizard/choice-chip';
import { spacing } from '@/theme';

function toggled(list: readonly string[], value: string, max = Infinity): string[] {
  if (list.includes(value)) return list.filter((item) => item !== value);
  return list.length >= max ? [...list] : [...list, value];
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View accessibilityRole="none" style={{ gap: spacing.xs }}>
      <Text strong variant="subhead">{title}</Text>
      {hint ? <Text tone="muted" variant="footnote">{hint}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>{children}</View>
    </View>
  );
}

/**
 * Preguntas opcionales que Repi aprovecha: minutos por sesión, músculos de foco y
 * molestias (estas exigen el permiso de salud). Todo se puede dejar en blanco.
 */
export function OnboardingExtras({
  minutes,
  limitations,
  focus,
  onMinutes,
  onLimitations,
  onFocus,
}: {
  minutes: number | null;
  limitations: string[];
  focus: string[];
  onMinutes: (value: number | null) => void;
  onLimitations: (value: string[]) => void;
  onFocus: (value: string[]) => void;
}) {
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ gap: 2 }}>
        <Text strong variant="subhead">Para armar tu rutina</Text>
        <Text tone="muted" variant="footnote">Opcional. Repi lo usa para no volver a preguntarte.</Text>
      </View>
      <Group title="Tiempo por sesión">
        {ONBOARDING_MINUTES_OPTIONS.map((option) => (
          <ChoiceChip
            key={option.value}
            label={option.label}
            onSelect={() => onMinutes(minutes === option.value ? null : option.value)}
            selected={minutes === option.value}
          />
        ))}
      </Group>
      <Group hint={`Hasta ${ONBOARDING_MAX_FOCUS}.`} title="Músculos en los que quieres enfocarte">
        {ONBOARDING_FOCUS_OPTIONS.map((option) => (
          <ChoiceChip
            key={option.value}
            label={option.label}
            onSelect={() => onFocus(toggled(focus, option.value, ONBOARDING_MAX_FOCUS))}
            selected={focus.includes(option.value)}
          />
        ))}
      </Group>
      <Group hint="Evitamos ejercicios que las empeoren. Requiere tu permiso de salud." title="Molestias o lesiones">
        {ONBOARDING_LIMITATION_OPTIONS.map((option) => (
          <ChoiceChip
            key={option.value}
            label={option.label}
            onSelect={() => onLimitations(toggled(limitations, option.value))}
            selected={limitations.includes(option.value)}
          />
        ))}
      </Group>
    </View>
  );
}
