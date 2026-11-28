import { StyleSheet, View } from 'react-native';

import type { Issue } from '@/api/types';
import { AppText } from '@/components/app-text';
import { Colors, Radius, Spacing, TierColors, severityTier } from '@/constants/theme';
import { categoryLabel } from '@/i18n/tr';

/**
 * Map pin. Quiet by default (white dot with the severity colour), explicit when selected
 * (ink pill with the category name). Shared by the native map and the web stand-in.
 *
 * No shadows here: Android renders marker views to a bitmap and drops them; a hairline edge reads
 * the same on both platforms.
 */
export function IssueMarker({ issue, selected }: { issue: Issue; selected: boolean }) {
  const tint = TierColors[severityTier(issue.severity)];

  if (selected) {
    return (
      <View style={styles.wrap}>
        <View style={styles.pill}>
          <View style={[styles.dot, styles.dotOnInk, { backgroundColor: tint }]} />
          <AppText variant="caption" color={Colors.onInk} numberOfLines={1}>
            {categoryLabel(issue.category)}
          </AppText>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.pin}>
        <View style={[styles.dot, { backgroundColor: tint }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Padding keeps the hairline from being clipped when the view is snapshotted.
  wrap: { padding: 2 },
  pin: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(21, 24, 29, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    height: 30,
    maxWidth: 200,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: Colors.ink,
  },
  dot: { width: 10, height: 10, borderRadius: Radius.pill },
  dotOnInk: { borderWidth: 1.5, borderColor: Colors.surface },
});
