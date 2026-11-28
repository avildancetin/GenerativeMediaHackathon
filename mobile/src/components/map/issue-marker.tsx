import { StyleSheet, View } from 'react-native';

import type { Issue } from '@/api/types';
import { AppText } from '@/components/app-text';
import { Colors, Radius, severityTier } from '@/constants/theme';
import { categoryLabel } from '@/i18n/tr';

/**
 * Map pin: a small white disc with a dot (red when serious, ink otherwise); the selected issue
 * becomes an ink pill with its name. No shadows: Android snapshots marker views and drops them.
 */
export function IssueMarker({ issue, selected }: { issue: Issue; selected: boolean }) {
  const dot = severityTier(issue.severity) === 'high' ? Colors.red : Colors.ink;
  return (
    <View style={styles.wrap}>
      {selected ? (
        <View style={styles.pill}>
          <View style={[styles.dot, styles.dotRing, { backgroundColor: dot }]} />
          <AppText variant="meta" color={Colors.onInk} numberOfLines={1}>
            {categoryLabel(issue.category)}
          </AppText>
        </View>
      ) : (
        <View style={styles.pin}>
          <View style={[styles.dot, { backgroundColor: dot }]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 2 },
  pin: {
    width: 26,
    height: 26,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(20, 20, 20, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    maxWidth: 220,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.ink,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotRing: { borderWidth: 1.5, borderColor: Colors.surface },
});
