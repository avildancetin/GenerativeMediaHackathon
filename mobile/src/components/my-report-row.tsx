import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Space } from '@/constants/theme';
import type { MyItem } from '@/hooks/use-my-reports';
import { tr } from '@/i18n/tr';
import { formatShortDate, trackingNumber } from '@/lib/format';

import { AppText } from './app-text';
import { IssueThumb } from './issue-thumb';
import { stageOf } from './process-tracker';

/**
 * One of my reports (or an issue I joined): photo, name, how I'm involved, and a mini process line
 * across the row so where it stands reads at a glance.
 */
export function MyReportRow({ item, divider, onPress }: { item: MyItem; divider: boolean; onPress?: () => void }) {
  const { issue } = item;
  const involvement =
    item.kind === 'joined'
      ? tr.reports.joinedOn(formatShortDate(item.date))
      : `${trackingNumber(item.report!.id)} · ${formatShortDate(item.date)}`;

  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, divider && styles.divider, pressed && styles.pressed]}>
      <IssueThumb category={item.category} photoUrl={item.photoUrl} size={64} />
      <View style={styles.body}>
        <AppText variant="bodyMedium" numberOfLines={1}>
          {item.title}
        </AppText>
        <AppText variant="meta" muted numberOfLines={1}>
          {involvement}
        </AppText>
        {issue ? <MiniProcess stage={stageOf(issue)} resolved={issue.status === 'resolved'} dismissed={issue.status === 'dismissed'} /> : (
          <AppText variant="meta" color={Colors.red}>
            {tr.reports.rejected}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

function MiniProcess({ stage, resolved, dismissed }: { stage: number; resolved: boolean; dismissed: boolean }) {
  const label = dismissed ? tr.process.dismissed.title : tr.process.stages[stage].short;
  return (
    <View style={styles.mini}>
      <View style={styles.track}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              styles.seg,
              {
                backgroundColor: dismissed ? Colors.sunken : resolved ? Colors.action : i < stage ? Colors.ink : i === stage ? Colors.action : Colors.sunken,
              },
            ]}
          />
        ))}
      </View>
      <AppText variant="meta" color={resolved ? Colors.action : dismissed ? Colors.faint : Colors.ink}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Space[2], paddingVertical: Space[2] },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  pressed: { opacity: 0.6 },
  body: { flex: 1, gap: 4 },
  mini: { flexDirection: 'row', alignItems: 'center', gap: Space[1.5], marginTop: 4 },
  track: { flex: 1, flexDirection: 'row', gap: 3 },
  seg: { flex: 1, height: 4, borderRadius: 2 },
});
