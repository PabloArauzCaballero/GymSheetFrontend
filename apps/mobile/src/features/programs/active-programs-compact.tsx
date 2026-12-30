import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { isoWeekday, isProgramFinished, multiplierLabel, nextSession, shortWeekLabel, targetMinutesForWeek, weekLabel } from '@gymsheet/hooks';
import { cardioModalityLabels } from '@gymsheet/hooks';
import type { Program } from '@gymsheet/types';
import { programService, routineService, workoutService } from '@/api/services';
import { PressableScale } from '@/components/motion';
import { Text } from '@/components/text';
import { dayLabel } from '@/features/programs/labels';
import { useStartRoutine } from '@/features/routine-detail/use-start-routine';
import {
  accentContrast,
  colors,
  controlHeights,
  iconSizes,
  metricColors,
  radii,
  shadows,
  spacing,
} from '@/theme';

/**
 * Las rutinas activadas en Rutinas, en una fila de una línea cada una (~56):
 * icono 32 · título · chip «Sem 3/5» o «Terminó» · chevron. Pesas y cardio
 * conviven y dos tarjetas grandes se comían media pantalla. Tocar la fila abre
 * el programa (pesas) o «Mi rutina» en cardio; el botón redondo (la acción
 * principal, en acento) entra directo al entreno de hoy o a registrar cardio.
 * El detalle (hoy toca…, descarga, minutos) va en la etiqueta accesible y en
 * la ficha del programa, no en una segunda línea que se truncaba.
 */
export function ActiveProgramsCompact({ strength, cardio }: { strength: Program | null; cardio: Program | null }) {
  if (!strength && !cardio) return null;
  return (
    <View
      style={{
        borderRadius: radii.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.surfaceLow,
        boxShadow: shadows.e1,
        overflow: 'hidden',
      }}
      testID="active-programs"
    >
      {strength ? <StrengthRow program={strength} /> : null}
      {strength && cardio ? (
        <View style={{ height: 1, marginLeft: spacing.md + ICON_TILE + spacing.smd, backgroundColor: colors.borderSubtle }} />
      ) : null}
      {cardio ? <CardioRow program={cardio} /> : null}
    </View>
  );
}

const ICON_TILE = 32;
/** Alto de la fila: 56, el de una fila de lista compacta. */
const ROW_HEIGHT = 56;

function StrengthRow({ program }: { program: Program }) {
  const router = useRouter();
  const routine = useQuery({
    queryKey: ['routine', program.rutinaId],
    queryFn: () => routineService.get(program.rutinaId ?? ''),
    enabled: Boolean(program.rutinaId),
  });
  const start = useStartRoutine(program.rutinaId ?? '');
  const recent = useQuery({ queryKey: ['workouts', 'recent'], queryFn: () => workoutService.list(40) });
  const openSession = recent.data?.items.find((item) => item.estado === 'EN_PROGRESO');
  const next = routine.data ? nextSession(routine.data, isoWeekday(new Date())) : null;
  const over = isProgramFinished(program);
  const bonus = !over && program.multiplicador > 1 ? multiplierLabel(program.multiplicador) : null;
  const todayText = next?.esHoy ? dayLabel('Hoy', next.nombre) : null;
  const detail = over
    ? 'Terminó, decide qué sigue'
    : [weekLabel(program), bonus ? `multiplicador ${bonus}` : null, program.esDescarga ? 'Descarga' : null, todayText].filter(Boolean).join(', ');
  const canPlay = !over && Boolean(program.rutinaId) && Boolean(openSession || next?.esHoy);

  return (
    <ProgramRow
      chip={over ? 'Terminó' : bonus ? `${shortWeekLabel(program)} · ${bonus}` : shortWeekLabel(program)}
      chipTone={over ? 'attention' : 'neutral'}
      detail={detail}
      icon="barbell-outline"
      onPress={() =>
        router.push({ pathname: over ? '/routines/program/close/[id]' : '/routines/program/[id]', params: { id: program.id } })
      }
      testID="program-card-strength"
      title={program.rutinaNombre ?? 'Programa de pesas'}
      tone="weight"
      trailing={
        canPlay ? (
          <RoundAction
            accent
            icon="play"
            label={openSession ? 'Continuar rutina de hoy' : 'Iniciar rutina de hoy'}
            loading={start.isPending}
            onPress={() =>
              openSession
                ? router.push({ pathname: '/workouts/[id]', params: { id: openSession.id } })
                : start.mutate(next?.routineDayId)
            }
            testID="program-start-today"
          />
        ) : undefined
      }
    />
  );
}

function CardioRow({ program }: { program: Program }) {
  const router = useRouter();
  const plans = useQuery({ queryKey: ['cardio-plans'], queryFn: () => programService.cardioPlans() });
  const progress = useQuery({
    queryKey: ['programs', program.id, 'progress'],
    queryFn: () => programService.progress(program.id),
  });
  const plan = plans.data?.find((candidate) => candidate.id === program.cardioPlanId);
  const week = progress.data?.semanas.find((candidate) => candidate.numero === program.semanaActual);
  const target = plan && week
    ? targetMinutesForWeek(plan.minutosObjetivo, plan.progresionPctSemana, week.numero) * week.sesionesPlan
    : null;
  const minutes = Math.round(week?.minutosCardio ?? 0);
  const detail = [weekLabel(program), target !== null ? `${minutes} de ${Math.round(target)} minutos` : null]
    .filter(Boolean)
    .join(', ');

  return (
    <ProgramRow
      chip={shortWeekLabel(program)}
      chipTone="neutral"
      detail={detail}
      icon="pulse-outline"
      onPress={() => router.push({ pathname: '/routines/activa', params: { tipo: 'cardio' } })}
      testID="program-card-cardio"
      title={plan ? `Cardio · ${cardioModalityLabels[plan.modalidad]}` : 'Plan de cardio'}
      tone="volume"
      trailing={
        <RoundAction
          icon="add"
          label="Registrar cardio"
          onPress={() => router.push('/routines/cardio/log')}
          testID="cardio-log"
        />
      }
    />
  );
}

function ProgramRow({
  icon,
  tone,
  title,
  chip,
  chipTone,
  detail,
  onPress,
  trailing,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  tone: 'weight' | 'volume';
  title: string;
  /** Una palabra de estado: «Sem 3/5» o «Terminó». */
  chip: string;
  chipTone: 'neutral' | 'attention';
  /** Lo que el chip no dice, para el lector de pantalla. */
  detail: string;
  onPress: () => void;
  trailing?: ReactNode;
  testID: string;
}) {
  const ink = metricColors[tone];
  return (
    <PressableScale
      accessibilityHint="Abre tu programa"
      accessibilityLabel={`${title}. ${detail}`}
      haptic="selection"
      onPress={onPress}
      scaleTo={0.985}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.smd,
        height: ROW_HEIGHT,
        paddingHorizontal: spacing.md,
      }}
      testID={testID}
    >
      <View
        style={{
          width: ICON_TILE,
          height: ICON_TILE,
          borderRadius: radii.sm,
          borderCurve: 'continuous',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: ink.tint,
        }}
      >
        <Ionicons color={ink.ink} name={icon} size={iconSizes.sm + 2} />
      </View>
      <Text numberOfLines={1} strong style={{ flex: 1 }} variant="body">
        {title}
      </Text>
      <View
        style={{
          height: 24,
          justifyContent: 'center',
          paddingHorizontal: spacing.sm,
          borderRadius: radii.full,
          backgroundColor: colors.surfaceHighest,
        }}
      >
        <Text
          numberOfLines={1}
          strong
          style={chipTone === 'attention' ? { color: colors.warning } : undefined}
          tabular
          tone="secondary"
          variant="caption"
        >
          {chip}
        </Text>
      </View>
      {trailing ?? <Ionicons color={colors.textMuted} name="chevron-forward" size={iconSizes.sm} />}
    </PressableScale>
  );
}

/** Botón redondo de la fila: el acento solo para entrenar hoy, que es la acción principal. */
function RoundAction({
  icon,
  label,
  onPress,
  accent = false,
  loading = false,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  accent?: boolean;
  loading?: boolean;
  testID: string;
}) {
  const glyph = accent ? accentContrast() : colors.text;
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={loading}
      haptic="light"
      hitSlop={spacing.sm}
      onPress={onPress}
      scaleTo={0.92}
      style={{
        width: controlHeights.md - spacing.xs,
        height: controlHeights.md - spacing.xs,
        borderRadius: radii.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: accent ? colors.volt : colors.surfaceHigh,
      }}
      testID={testID}
    >
      {loading ? <ActivityIndicator color={glyph} /> : <Ionicons color={glyph} name={icon} size={iconSizes.md} />}
    </PressableScale>
  );
}
