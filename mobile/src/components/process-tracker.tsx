import { StyleSheet, View } from 'react-native';

import type { Issue } from '@/api/types';
import { Colors, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { formatShortDate } from '@/lib/format';

import { AppText } from './app-text';

/** Index of the stage an issue is in: 0 reported, 1 reviewing, 2 crew on site, 3 resolved. */
function stageOf(issue: Issue): number {
  return { open: 1, in_progress: 2, resolved: 3, dismissed: 1 }[issue.status];
}

/**
 * Süreç: where the issue stands, across the full width. The current stage is written out with what it
 * means, and the four stages run as one road line underneath: travelled segments in ink, the current
 * one in emerald, the road ahead pale.
 */
export function ProcessTracker({ issue, compact = false }: { issue: Issue; compact?: boolean }) {
  const stage = stageOf(issue);
  const resolved = issue.status === 'resolved';
  const dismissed = issue.status === 'dismissed';
  const now = dismissed ? tr.process.dismissed : tr.process.stages[stage];

  return (
    <View style={compact ? styles.flat : styles.panel}>
      <View style={styles.now}>
        <AppText variant={compact ? 'label' : 'headline'} color={resolved ? Colors.action : Colors.ink}>
          {now.title}
        </AppText>
        <AppText variant={compact ? 'meta' : 'sub'} muted numberOfLines={compact ? 1 : undefined}>
          {now.body}
        </AppText>
      </View>

      {dismissed ? null : (
        <View style={styles.track} accessible accessibilityLabel={tr.process.a11y(stage + 1, 4, now.title)}>
          {tr.process.stages.map((s, i) => {
            const done = i < stage || resolved;
            const current = i === stage && !resolved;
            const date = i === 0 ? formatShortDate(issue.createdAt) : i === 3 && issue.resolvedAt ? formatShortDate(issue.resolvedAt) : null;
            return (
              <View key={s.short} style={styles.step}>
                <View
                  style={[
                    styles.segment,
                    { backgroundColor: resolved ? Colors.action : done ? Colors.ink : current ? Colors.action : Colors.sunken },
                  ]}
                />
                <AppText variant="meta" color={done || current ? Colors.ink : Colors.faint} numberOfLines={1}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: Colors.surface, borderRadius: Radius.panel, padding: Space[2.5], gap: Space[2.5] },
  // Inside a sheet (already a surface): no second box.
  flat: { gap: Space[1.5] },
  now: { gap: Space[0.5] },
  track: { flexDirection: 'row', gap: Space[0.5] },
  step: { flex: 1, gap: 6 },
  segment: { height: 6, borderRadius: 3, marginBottom: 2 },
});
