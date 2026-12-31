import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { multiplierLabel } from '@gymsheet/hooks';
import type { CloseAction } from '@gymsheet/types';
import { ApiError } from '@gymsheet/api-client';
import {
  PROGRAM_CLOSE_COPY,
  modeTierName,
  programCloseButtonLabel,
  programCloseLede,
  programClosePendingNote,
  programClosePrimaryOption,
  programCloseWeeksValue,
  summarizeProgramClose,
} from '@gymsheet/domain';
import { programService } from '@/api/services';
import { ErrorState, Skeleton } from '@/components/feedback';
import { Card, ScreenHeader, ScrollScreen, StatTile } from '@/components/layout';
import { PressableScale } from '@/components/motion';
import { BackLink } from '@/components/nav';
import { Text } from '@/components/text';
import { Button } from '@/components/ui';
import { GoalProgress } from '@/features/programs/goal-progress';
import { notify } from '@/notifications';
import { colors, comfortableTouchTarget, radii, shadows, spacing } from '@/theme';

/** Hueco inicial hasta medir el pie fijo; luego se usa su alto real. */
const FOOTER_FALLBACK = 200;

/**
 * «¿Qué sigue?» (RF-19). Nada se repite solo (D6). Jerarquía: una acción principal
 * (repetir o empezar de nuevo), «Elegir otra rutina» como secundaria y «Terminar
 * programa» como salida discreta y con confirmación. El texto y la cuenta vienen de
 * `@gymsheet/domain` para que la web diga lo mismo.
 */
export function ProgramCloseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const progress = useQuery({ queryKey: ['programs', id, 'progress'], queryFn: () => programService.progress(id), enabled: Boolean(id) });

  const close = useMutation({
    mutationFn: (action: CloseAction) => programService.close(id, action),
    onSuccess: (_result, action) => {
      const message = PROGRAM_CLOSE_COPY.done[action];
      if (message) notify.success(message);
      // Primero se navega; las listas se refrescan por detrás (si no, el botón se queda
      // «cargando» mientras refetchean todas las consultas activas).
      router.replace('/routines');
      void queryClient.invalidateQueries({ queryKey: ['programs'] });
      void queryClient.invalidateQueries({ queryKey: ['routines'] });
    },
  });
  const [footerHeight, setFooterHeight] = useState(FOOTER_FALLBACK);
  const busy = close.isPending ? (close.variables ?? null) : null;

  if (progress.isPending) {
    return (
      <ScrollScreen>
        <BackLink />
        <Skeleton height={140} />
      </ScrollScreen>
    );
  }
  if (progress.isError) {
    return (
      <ScrollScreen>
        <BackLink />
        <ErrorState error={progress.error} onRetry={() => void progress.refetch()} />
      </ScrollScreen>
    );
  }
  const { programa, semanas } = progress.data;
  const summary = summarizeProgramClose(semanas, programa.metas);
  const primary = programClosePrimaryOption(summary);
  const note = programClosePendingNote(summary);
  const goals = programa.metas.filter((lift) => lift.marcaMetaKg !== null);
  const errorText = close.isError
    ? close.error instanceof ApiError && close.error.kind === 'validation'
      ? close.error.message
      : PROGRAM_CLOSE_COPY.errorFallback
    : null;

  const confirmStop = () => {
    const copy = PROGRAM_CLOSE_COPY.stopConfirm;
    Alert.alert(copy.title, copy.body, [
      { text: copy.cancel, style: 'cancel' },
      { text: copy.confirm, style: 'destructive', onPress: () => close.mutate('STOP') },
    ]);
  };

  const footer = (
    <View
      onLayout={(event) => setFooterHeight(Math.ceil(event.nativeEvent.layout.height))}
      style={{
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radii.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.surfaceRaised,
        boxShadow: shadows.e1,
      }}
    >
      {errorText ? (
        <Text accessibilityRole="alert" tone="danger" variant="footnote">
          {errorText}
        </Text>
      ) : null}
      <Button
        accessibilityHint={primary.hint}
        disabled={busy !== null && busy !== primary.action}
        label={programCloseButtonLabel(primary.action, primary.label, busy)}
        loading={busy === primary.action}
        onPress={() => close.mutate(primary.action)}
        testID="close-primary"
      />
      <Button
        accessibilityHint={PROGRAM_CLOSE_COPY.chooseOther.hint}
        disabled={busy !== null && busy !== 'CHOOSE_OTHER'}
        label={programCloseButtonLabel('CHOOSE_OTHER', PROGRAM_CLOSE_COPY.chooseOther.label, busy)}
        loading={busy === 'CHOOSE_OTHER'}
        onPress={() => close.mutate('CHOOSE_OTHER')}
        testID="close-choose-other"
        variant="secondary"
      />
      <PressableScale
        accessibilityHint={PROGRAM_CLOSE_COPY.stop.hint}
        accessibilityLabel={PROGRAM_CLOSE_COPY.stop.label}
        accessibilityRole="button"
        accessibilityState={{ disabled: busy !== null, busy: busy === 'STOP' }}
        disabled={busy !== null}
        haptic="none"
        onPress={confirmStop}
        style={{ minHeight: comfortableTouchTarget, alignItems: 'center', justifyContent: 'center' }}
        testID="close-stop"
      >
        <Text tone={busy === null ? 'danger' : 'disabled'} variant="subhead">
          {programCloseButtonLabel('STOP', PROGRAM_CLOSE_COPY.stop.label, busy)}
        </Text>
      </PressableScale>
    </View>
  );

  return (
    <ScrollScreen overlay={footer}>
      <BackLink />
      <ScreenHeader subtitle={programCloseLede(summary)} title={PROGRAM_CLOSE_COPY.title} />
      <Text variant="headline">{programa.rutinaNombre ?? 'Programa'}</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <StatTile label="Semanas cumplidas" value={programCloseWeeksValue(summary)} />
        {summary.goalsTotal > 0 ? <StatTile label="Metas logradas" value={`${summary.goalsReached} de ${summary.goalsTotal}`} /> : null}
        <StatTile label={modeTierName(programa)} value={multiplierLabel(programa.multiplicador)} />
      </View>
      {note ? (
        <Text tone="muted" variant="footnote">
          {note}
        </Text>
      ) : null}
      {goals.length > 0 ? (
        <Card>
          <View style={{ gap: spacing.md }}>
            {goals.map((lift) => (
              <GoalProgress key={lift.ejercicioId} lift={lift} />
            ))}
          </View>
        </Card>
      ) : null}
      <View style={{ height: footerHeight + spacing.md }} />
    </ScrollScreen>
  );
}
