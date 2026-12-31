import { Text, View } from 'react-native';
import { CATALOG_TABS, type CatalogTab } from '@gymsheet/hooks';
import { SegmentLabel, SegmentedPill } from '@/components/motion';
import { colors, controlHeights, fontSizes, hitSlopFor, radii, semibold, spacing } from '@/theme';

/** Alto visible del control: 32 de opción + 2 de relleno por lado = 36. */
const TAB_PADDING = spacing.xxs;

/**
 * Pestañas por intención: «Mis rutinas» (lo creado, lo que te compartieron y
 * las oficiales REPP como sección) y «Comunidad» (lo público). Antes eran
 * «Todas / Compartidas», nombres de alcance técnico que mezclaban cosas.
 * Control compacto de 36, solo texto, con `hitSlop` hasta 44. La invitación
 * pendiente se cuenta junto a «Mis rutinas».
 */
export function CatalogTabBar({
  value,
  onChange,
  pendingInvitations = 0,
}: {
  value: CatalogTab;
  onChange: (next: CatalogTab) => void;
  pendingInvitations?: number;
}) {
  return (
    <View accessibilityRole="tablist">
      <SegmentedPill
        fill
        itemHitSlop={{ ...hitSlopFor(controlHeights.sm + TAB_PADDING * 2), left: 0, right: 0 }}
        itemStyle={{
          height: controlHeights.sm,
          flexGrow: 1,
          flexBasis: 0,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: spacing.xs,
        }}
        onChange={onChange}
        options={CATALOG_TABS.map((tab) => ({
          value: tab.scope,
          accessibilityLabel:
            tab.scope === 'mine' && pendingInvitations > 0
              ? `Pestaña ${tab.label}, ${pendingInvitations} invitaciones pendientes`
              : `Pestaña ${tab.label}`,
        }))}
        pillColor={colors.chipSelectedBg}
        renderItem={(option, active) => {
          const tab = CATALOG_TABS.find((item) => item.scope === option.value);
          return (
            <SegmentLabel
              active={active}
              activeColor={colors.chipSelectedInk}
              inactiveColor={colors.textMuted}
              label={`${tab?.label ?? ''}${tab?.scope === 'mine' && pendingInvitations > 0 ? ` (${pendingInvitations})` : ''}`}
              style={{ fontSize: fontSizes.sm, fontWeight: semibold }}
            />
          );
        }}
        style={{
          alignSelf: 'stretch',
          borderRadius: radii.full,
          backgroundColor: colors.surfaceLow,
          padding: TAB_PADDING,
        }}
        value={value}
      />
    </View>
  );
}

/** «Mostrando 12 rutinas» con el filtro activo, para que el contador sea verificable. */
export function ResultCount({ shown, hasMore }: { shown: number; hasMore: boolean }) {
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={{ color: colors.textMuted, fontSize: fontSizes.sm }}
      testID="result-count"
    >
      {shown === 1 ? '1 rutina' : `${shown} rutinas`}
      {hasMore ? ' · hay más' : ''}
    </Text>
  );
}
