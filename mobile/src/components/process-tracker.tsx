import { StyleSheet, View } from 'react-native';

import type { Issue } from '@/api/types';
import { Colors, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { formatShortDate } from '@/lib/format';

import { AppText } from './app-text';

/** When the issue reached a stage: creation, the status history's in_progress entry, resolution. */
function stageDate(issue: Issue, i: number): string | null {
  if (i === 0) return formatShortDate(issue.createdAt);
  if (i === 2) {
    const at = [...(issue.statusHistory ?? [])].reverse().find((c) => c.to === 'in_progress')?.at;
    return at ? formatShortDate(at) : null;
  }
  if (i === 3 && issue.resolvedAt) return formatShortDate(issue.resolvedAt);
  return null;
}

/** Index of the stage an issue is in: 0 reported, 1 reviewing, 2 crew on site, 3 resolved. */
export function stageOf(issue: Issue): number {
  return { open: 1, in_progress: 2, resolved: 3, dismissed: 1 }[issue.status];
}

/**
 * Süreç: where the issue stands, across the full width, flush with the page (no card). The four
 * stages run as one road line (travelled segments in ink, the current one in emerald, the road ahead
 * pale) with the current stage's name in bold under it, so no separate stage title is needed. The full
 * version adds one line saying what the current stage means.
 */
export function ProcessTracker({ issue, compact = false }: { issue: Issue; compact?: boolean }) {
  const stage = stageOf(issue);
  const resolved = issue.status === 'resolved';
  const dismissed = issue.status === 'dismissed';
  const now = dismissed ? tr.process.dismissed : tr.process.stages[stage];

  return (
    <View style={compact ? styles.flatCompact : styles.flat}>
      {compact ? <AppText variant="label">{dismissed ? now.title : tr.process.heading}</AppText> : null}
      {!compact && dismissed ? (
        <AppText variant="headline" color={Colors.red}>
          {now.title}
        </AppText>
      ) : null}

      {dismissed ? null : (
        <View style={styles.track} accessible accessibilityLabel={tr.process.a11y(stage + 1, 4, now.title)}>
          {tr.process.stages.map((s, i) => {
            const done = i < stage || resolved;
            const current = i === stage && !resolved;
            const date = stageDate(issue, i);
            return (
              <View key={s.short} style={styles.step}>
                <View
                  style={[
                    styles.segment,
                    { backgroundColor: resolved ? Colors.action : done ? Colors.ink : current ? Colors.action : Colors.sunken },
                  ]}
                />
                <AppText variant={current ? 'label' : 'meta'} color={done || current ? Colors.ink : Colors.faint} numberOfLines={1} style={current && styles.currentLabel}>
                  {s.short}
                </AppText>
                {date ? (
                  <AppText variant="meta" muted numberOfLines={1}>
                    {date}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {compact ? null : (
        <AppText variant="sub" muted>
          {now.body}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // No box: the tracker sits on the page's left edge like every other block.
  flat: { gap: Space[2] },
  flatCompact: { gap: Space[1.5] },
  track: { flexDirection: 'row', gap: Space[0.5] },
  step: { flex: 1, gap: 6 },
  currentLabel: { fontSize: 13, lineHeight: 17 },
  segment: { height: 6, borderRadius: 3, marginBottom: 2 },
});
