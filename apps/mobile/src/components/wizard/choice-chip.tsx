import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { useReduceMotion } from '@/notifications/use-reduce-motion';
import {
  accentContrast,
  colors,
  fontSizes,
  iconSizes,
  minTouchTarget,
  motion,
  radii,
  semibold,
  spacing,
} from '@/theme';

/**
 * Opción seleccionable. Las fichas ganan a un selector nativo en estos grupos
 * porque todas las opciones caben en pantalla: la elección se ve, no se esconde
 * detrás de un modal.
 *
 * Lo seleccionado se distingue por relleno Y por el estado de accesibilidad
 * `selected` (que es lo que anuncia VoiceOver); el color nunca es la única pista.
 *
 * `variant`: `neutral` (por omisión) es el gris «seleccionado» de todos los
 * chips; `accent` queda para el raro caso en que la ficha ES la acción
 * principal de la pantalla (regla del acento: volt solo ahí).
 */
export function ChoiceChip({
  label,
  icon,
  selected,
  onSelect,
  accessibilityLabel,
  testID,
  minWidth,
  variant = 'neutral',
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  selected: boolean;
  onSelect: () => void;
  accessibilityLabel?: string;
  testID?: string;
  minWidth?: number;
  variant?: 'neutral' | 'accent';
}) {
  const reduceMotion = useReduceMotion();
  const fill = variant === 'accent' ? colors.volt : colors.chipSelectedBg;
  const edge = variant === 'accent' ? colors.volt : colors.borderControl;
  const ink = variant === 'accent' ? accentContrast() : colors.chipSelectedInk;
  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      haptic="selection"
      onPress={onSelect}
      scaleTo={0.95}
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: minTouchTarget,
        minWidth: minWidth ?? minTouchTarget,
        borderRadius: radii.md,
        borderWidth: 1,
        borderColor: selected ? edge : colors.border,
        backgroundColor: selected ? fill : colors.surface,
        paddingHorizontal: spacing.md,
        // El relleno viaja de un estado a otro; con «Reducir movimiento», nada.
        transitionProperty: ['backgroundColor', 'borderColor'],
        transitionDuration: reduceMotion ? 0 : motion.enter,
        transitionTimingFunction: 'ease-out',
      }}
      testID={testID}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon ? (
          <Ionicons
            color={selected ? ink : colors.textMuted}
            name={icon}
            size={iconSizes.sm}
          />
        ) : null}
        <Text
          style={{
            color: selected ? ink : colors.text,
            fontSize: fontSizes.sm,
            fontWeight: semibold,
          }}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}
