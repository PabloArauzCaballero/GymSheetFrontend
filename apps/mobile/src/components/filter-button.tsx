import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { BadgePop, PressableScale } from '@/components/motion';
import { Text } from '@/components/text';
import { colors, controlHeights, hitSlopFor, iconSizes, radii, spacing } from '@/theme';

/**
 * Botón de «Filtros»: cuadrado gris neutro de 40 (`controlHeights.md`), con la
 * cuenta de filtros aplicados en un globo. Con filtros pasa al gris
 * «seleccionado» de los chips (nunca blanco invertido ni acento: el volt es de
 * la acción principal). El globo usa tinta, no acento.
 */
export function FilterButton({
  count,
  onPress,
  testID = 'open-filters',
}: {
  count: number;
  onPress: () => void;
  testID?: string;
}) {
  const active = count > 0;
  return (
    <PressableScale
      accessibilityLabel={active ? `Filtros, ${count} aplicados` : 'Filtros'}
      accessibilityRole="button"
      haptic="selection"
      hitSlop={{ ...hitSlopFor(controlHeights.md), left: 2, right: 2 }}
      onPress={onPress}
      scaleTo={0.94}
      style={{
        width: controlHeights.md,
        height: controlHeights.md,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radii.md,
        borderCurve: 'continuous',
        borderWidth: active ? 1 : 0,
        borderColor: colors.borderControl,
        backgroundColor: active ? colors.chipSelectedBg : colors.surfaceHigh,
      }}
      testID={testID}
    >
      <Ionicons
        color={active ? colors.chipSelectedInk : colors.text}
        name="options-outline"
        size={iconSizes.md}
      />
      {active ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: -spacing.xs, right: -spacing.xs }}>
          <BadgePop
            style={{
              minWidth: 18,
              height: 18,
              paddingHorizontal: spacing.xs,
              borderRadius: radii.full,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.text,
            }}
            value={count}
          >
            <Text strong style={{ color: colors.background }} tabular variant="caption">
              {count}
            </Text>
          </BadgePop>
        </View>
      ) : null}
    </PressableScale>
  );
}
