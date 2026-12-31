import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from '@/components/motion';
import { Text } from '@/components/text';
import { StyleSheet } from 'react-native';
import { useReduceMotion } from '@/notifications/use-reduce-motion';
import { colors, controlHeights, hitSlopFor, iconSizes, motion, radii, spacing } from '@/theme';

/**
 * Chip de filtro (C8.1: nunca en acento). Lo elegido va en gris neutro
 * (`chipSelectedBg`, tinta 9:1) con contorno y ✓, así que se distingue por la
 * forma y no solo por el color; se anuncia con `selected`. Lo demás va en una
 * superficie suave. 32 de alto (`controlHeights.sm`) con `hitSlop` hasta 44.
 */
export function FilterChip({
  label,
  selected,
  onPress,
  icon,
  accessibilityLabel,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const glyph = selected ? 'checkmark' : icon;
  const reduceMotion = useReduceMotion();
  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      haptic="selection"
      hitSlop={hitSlopFor(controlHeights.sm)}
      onPress={onPress}
      scaleTo={0.96}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        height: controlHeights.sm,
        paddingHorizontal: spacing.smd,
        borderRadius: radii.full,
        borderCurve: 'continuous',
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: selected ? colors.borderControl : colors.border,
        backgroundColor: selected ? colors.chipSelectedBg : colors.surfaceLow,
        // El relleno VIAJA de un estado a otro en vez de saltar (transición
        // CSS de Reanimated, en el hilo de UI). Con «Reducir movimiento», nada.
        transitionProperty: ['backgroundColor', 'borderColor'],
        transitionDuration: reduceMotion ? 0 : motion.enter,
        transitionTimingFunction: 'ease-out',
      }}
      testID={testID}
    >
      {glyph ? (
        <Ionicons
          accessibilityElementsHidden
          color={selected ? colors.chipSelectedInk : colors.textMuted}
          importantForAccessibility="no-hide-descendants"
          name={glyph}
          size={iconSizes.sm}
        />
      ) : null}
      <Text strong style={selected ? { color: colors.chipSelectedInk } : undefined} tone="secondary" variant="subhead">
        {label}
      </Text>
    </PressableScale>
  );
}
