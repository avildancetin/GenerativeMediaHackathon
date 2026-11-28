import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import type { GeoPoint, Issue } from '@/api/types';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { Colors, Elevation, Radius, Spacing, TierColors, severityTier } from '@/constants/theme';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance } from '@/lib/format';

type Props = {
  issue: Issue;
  width: number;
  userLocation: GeoPoint | null;
  onPress(): void;
  onOpen(): void;
};

/** One issue in the bottom carousel: what it is, how serious, how many people saw it, how far. */
export function IssueCard({ issue, width, userLocation, onPress, onOpen }: Props) {
  const tint = TierColors[severityTier(issue.severity)];
  const meta = [
    tr.common.reports(issue.reportCount),
    userLocation ? formatDistance(distanceMeters(userLocation, issue.location)) : null,
    formatAge(issue.createdAt),
  ].filter(Boolean);

  return (
    <Pressable onPress={onPress} style={[styles.card, Elevation.floating, { width }]}>
      <View style={styles.top}>
        <View style={styles.severity}>
          <View style={[styles.dot, { backgroundColor: tint }]} />
          <AppText variant="caption" color={Colors.ink}>
            {tr.severity[issue.severity]}
          </AppText>
          <AppText variant="caption" muted>
            {issue.severity}/5
          </AppText>
        </View>
        <Pressable
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={tr.screens.map.openDetail}
          hitSlop={8}
          style={({ pressed }) => [styles.open, pressed && styles.openPressed]}>
          <Icon name="arrowUpRight" size={14} color={Colors.onInk} />
        </Pressable>
      </View>

      <View style={styles.body}>
        {issue.coverPhotoUrl ? (
          <Image source={issue.coverPhotoUrl} style={styles.photo} contentFit="cover" transition={150} />
        ) : null}
        <View style={styles.text}>
          <AppText variant="heading" numberOfLines={1}>
            {categoryLabel(issue.category)}
          </AppText>
          <AppText variant="small" muted numberOfLines={2} style={styles.description}>
            {issue.description}
          </AppText>
        </View>
      </View>

      <View style={styles.divider} />
      <AppText variant="caption" muted numberOfLines={1}>
        {meta.join('  ·  ')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  severity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs + 2 },
  dot: { width: 8, height: 8, borderRadius: Radius.pill },
  open: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openPressed: { backgroundColor: Colors.inkPressed },
  body: { flexDirection: 'row', gap: Spacing.md },
  photo: { width: 56, height: 56, borderRadius: Radius.sm, backgroundColor: Colors.surfaceMuted },
  text: { flex: 1, gap: Spacing.xs },
  // Always reserve two lines so every card in the carousel has the same height.
  description: { minHeight: 19 * 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.hairline },
});
