import { router } from 'expo-router';
import { useRef } from 'react';
import { templateCopyErrorMessage } from '@gymsheet/hooks';
import { ActivityIndicator, Text, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { routineCatalogService, routineRecommendationService } from '@/api/services';
import { ScreenHeader, ScrollScreen } from '@/components/layout';
import { BackLink } from '@/components/nav';
import { Button } from '@/components/ui';
import { colors, fontSizes, minTouchTarget, radii, semibold, spacing } from '@/theme';

const TEMPLATE_LIMIT = 3;

/**
 * «Elegir plantilla»: las 3 recomendaciones de `GET /routines/recommended`.
 * «Usar como base» copia la rutina (queda tuya y editable) y abre su detalle.
 */
export function TemplatePickerScreen() {
  const query = useQuery({
    queryKey: ['routines', 'recommended', TEMPLATE_LIMIT],
    queryFn: () => routineRecommendationService.recommended(TEMPLATE_LIMIT),
    staleTime: 5 * 60 * 1000,
  });
  // Un segundo toque antes del re-render no debe crear otra copia.
  const inFlight = useRef(false);
  const copy = useMutation({
    mutationFn: (id: string) => routineCatalogService.copy(id),
    onError: () => {
      inFlight.current = false;
    },
    onSuccess: (routine) => {
      router.push({ pathname: '/routines/[id]', params: { id: routine.id } });
      // La pantalla sigue montada bajo el detalle: al volver debe poder usarse otra vez.
      inFlight.current = false;
      copy.reset();
    },
  });
  const items = query.data ?? [];

  return (
    <ScrollScreen>
      <BackLink />
      <ScreenHeader detail subtitle="Parte de una rutina ya hecha y cámbiala a tu gusto." title="Elegir plantilla" />
      {query.isPending ? (
        <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: spacing.smd, paddingVertical: spacing.xl }}>
          <ActivityIndicator color={colors.textMuted} />
          <Text style={{ color: colors.textMuted, fontSize: fontSizes.footnote }}>Buscando plantillas para ti…</Text>
        </View>
      ) : query.isError ? (
        <View accessibilityRole="alert" style={{ gap: spacing.smd }}>
          <Text style={{ color: colors.text, fontSize: fontSizes.md }}>
            No pudimos cargar las plantillas. Revisa tu conexión.
          </Text>
          <Button label="Reintentar" onPress={() => void query.refetch()} style={{ minHeight: minTouchTarget }} variant="secondary" />
        </View>
      ) : items.length === 0 ? (
        <View style={{ gap: spacing.smd }}>
          <Text style={{ color: colors.textMuted, fontSize: fontSizes.md }}>
            Todavía no tenemos plantillas para recomendarte. Puedes armar la rutina tú.
          </Text>
          <Button
            label="La armo yo"
            onPress={() => router.push('/routines/new/manual')}
            style={{ minHeight: minTouchTarget }}
            variant="secondary"
          />
        </View>
      ) : (
        <View style={{ gap: spacing.smd }}>
          {items.map(({ rutina, motivo }) => (
            <View
              key={rutina.id}
              style={{
                gap: spacing.smd,
                borderRadius: radii.xl,
                borderCurve: 'continuous',
                backgroundColor: colors.surfaceLow,
                padding: spacing.md,
              }}
              testID={`template-${rutina.id}`}
            >
              <View style={{ gap: 2 }}>
                <Text style={{ color: colors.text, fontSize: fontSizes.md, fontWeight: semibold }}>{rutina.nombre}</Text>
                <Text style={{ color: colors.textMuted, fontSize: fontSizes.footnote }}>
                  {rutina.diasPorSemana} {rutina.diasPorSemana === 1 ? 'día' : 'días'} por semana
                  {rutina.ejerciciosTotal ? ` · ${rutina.ejerciciosTotal} ejercicios` : ''}
                </Text>
                {motivo ? <Text style={{ color: colors.textMuted, fontSize: fontSizes.footnote }}>{motivo}</Text> : null}
              </View>
              <Button
                accessibilityLabel={`Usar ${rutina.nombre} como base`}
                disabled={copy.isPending}
                label="Usar como base"
                onPress={() => {
                  if (inFlight.current) return;
                  inFlight.current = true;
                  copy.mutate(rutina.id);
                }}
                style={{ minHeight: minTouchTarget }}
                variant="secondary"
              />
            </View>
          ))}
        </View>
      )}
      {copy.isError ? (
        <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: fontSizes.footnote }}>
          {templateCopyErrorMessage(copy.error)}
        </Text>
      ) : null}
    </ScrollScreen>
  );
}
