import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { ScreenHeader, ScrollScreen } from '@/components/layout';
import { PressableScale } from '@/components/motion';
import { BackLink } from '@/components/nav';
import { Button } from '@/components/ui';
import { colors, fontSizes, iconSizes, minTouchTarget, radii, semibold, spacing } from '@/theme';

function OptionRow({
  icon,
  title,
  detail,
  onPress,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <PressableScale
      accessibilityLabel={`${title}. ${detail}`}
      haptic="selection"
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        minHeight: spacing['2xl'] + spacing.lg,
        borderRadius: radii.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.surfaceLow,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.smd,
      }}
      testID={testID}
    >
      <Ionicons color={colors.textMuted} name={icon} size={iconSizes.lg} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.text, fontSize: fontSizes.md, fontWeight: semibold }}>{title}</Text>
        <Text style={{ color: colors.textMuted, fontSize: fontSizes.footnote }}>{detail}</Text>
      </View>
      <Ionicons color={colors.textMuted} name="chevron-forward" size={iconSizes.sm} />
    </PressableScale>
  );
}

/**
 * «Crear rutina»: tres caminos. Repi te la arma es el principal (único relleno
 * de acento de la pantalla); los otros dos son filas neutras.
 */
export function RoutineStartScreen() {
  return (
    <ScrollScreen>
      <BackLink />
      <ScreenHeader detail subtitle="Elige cómo quieres empezar." title="Crear rutina" />
      <View style={{ gap: spacing.smd }}>
        <View
          style={{
            gap: spacing.smd,
            borderRadius: radii.xl,
            borderCurve: 'continuous',
            backgroundColor: colors.surfaceLow,
            padding: spacing.md,
          }}
        >
          <View style={{ gap: 2 }}>
            <Text style={{ color: colors.text, fontSize: fontSizes.subhead, fontWeight: semibold }}>
              Repi te la arma
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: fontSizes.footnote }}>
              Respondes 3 o 4 preguntas de un toque y te propone la rutina completa.
            </Text>
          </View>
          <Button
            accessibilityHint="Repi te propone una rutina según tu objetivo, nivel y tiempo"
            label="Que Repi la arme"
            onPress={() => router.push('/routines/new/repi')}
            style={{ minHeight: minTouchTarget }}
            testID="start-repi"
          />
        </View>
        <OptionRow
          detail="Eliges tú los días y los ejercicios."
          icon="create-outline"
          onPress={() => router.push('/routines/new/manual')}
          testID="start-manual"
          title="La armo yo"
        />
        <OptionRow
          detail="Parte de una rutina ya hecha y cámbiala."
          icon="albums-outline"
          onPress={() => router.push('/routines/new/plantilla')}
          testID="start-template"
          title="Elegir plantilla"
        />
      </View>
    </ScrollScreen>
  );
}
