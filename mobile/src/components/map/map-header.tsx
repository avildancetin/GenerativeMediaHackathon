import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Elevation, Radius, Spacing, TierColors, type SeverityTier } from '@/constants/theme';
import { tr } from '@/i18n/tr';

export type TierFilter = 'all' | SeverityTier;

type Props = {
  counts: Record<TierFilter, number>;
  filter: TierFilter;
  onFilter(f: TierFilter): void;
};

const OPTIONS: TierFilter[] = ['all', 'high', 'medium', 'low'];

/** One floating surface: the title and the severity filter that controls both map and cards. */
export function MapHeader({ counts, filter, onFilter }: Props) {
  return (
    <View style={[styles.surface, Elevation.floating]}>
      <AppText variant="heading" style={styles.title}>
        {tr.screens.map.title}
      </AppText>
      {/* Scrolls inside the card on narrow phones; insets match the card padding. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        accessibilityRole="tablist">
        {OPTIONS.map((option) => {
          const active = option === filter;
          const label = option === 'all' ? tr.screens.map.filterAll : tr.screens.map.tiers[option];
          return (
            <Pressable
              key={option}
              onPress={() => onFilter(option)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tr.screens.map.filterA11y(label, counts[option])}
              style={[styles.chip, active && styles.chipActive]}>
              {option !== 'all' ? <View style={[styles.dot, { backgroundColor: TierColors[option] }]} /> : null}
              <AppText variant="smallStrong" color={active ? Colors.onInk : Colors.ink}>
                {label}
              </AppText>
              <AppText variant="small" color={active ? 'rgba(255,255,255,0.72)' : Colors.textMuted}>
                {counts[option]}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingTop: Spacing.md + 2,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
    overflow: 'hidden',
  },
  title: { paddingHorizontal: Spacing.lg },
  row: { flexDirection: 'row', gap: Spacing.xs + 2, paddingHorizontal: Spacing.lg },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    height: 32,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceMuted,
  },
  chipActive: { backgroundColor: Colors.ink },
  dot: { width: 8, height: 8, borderRadius: Radius.pill },
});
