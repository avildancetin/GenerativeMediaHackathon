import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { IssueRow } from '@/components/issue-row';
import { ShutterButton } from '@/components/report-button';
import { Segmented } from '@/components/segmented';
import { StatusLabel } from '@/components/status-label';
import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { useMyReports } from '@/hooks/use-my-reports';
import { categoryLabel, tr } from '@/i18n/tr';
import { formatShortDate, trackingNumber } from '@/lib/format';

type Filter = 'all' | 'open' | 'resolved';

/** Bildirimlerim: everything this device has reported, and its status. */
export default function ReportsScreen() {
  const { data, loading, error } = useMyReports();
  const [filter, setFilter] = useState<Filter>('all');

  const items = useMemo(() => {
    const all = data?.items ?? [];
    if (filter === 'open') return all.filter((x) => x.issue && (x.issue.status === 'open' || x.issue.status === 'in_progress'));
    if (filter === 'resolved') return all.filter((x) => x.issue?.status === 'resolved');
    return all;
  }, [data, filter]);

  const none = data && data.items.length === 0;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="display" style={styles.headerTitle}>
            {tr.reports.title}
          </AppText>
          <ShutterButton />
        </View>

        {none ? (
          <EmptyReports />
        ) : (
          <>
            <Segmented<Filter>
              value={filter}
              onChange={(v: Filter) => setFilter(v)}
              options={(['all', 'open', 'resolved'] as const).map((v) => ({ value: v, label: tr.reports.filters[v] }))}
            />
            <View>
              {items.map(({ report, issue }, i) => (
                <IssueRow
                  key={report.id}
                  category={issue?.category ?? report.analysis.category}
                  photoUrl={report.photoUrl}
                  title={categoryLabel(issue?.category ?? report.analysis.category)}
                  meta={`${trackingNumber(report.id)} · ${formatShortDate(report.createdAt)}`}
                  trailing={<StatusLabel status={issue ? issue.status : 'rejected'} />}
                  divider={i < items.length - 1}
                  onPress={issue ? () => router.push({ pathname: '/issue/[id]', params: { id: issue.id } }) : undefined}
                />
              ))}
              {data && items.length === 0 ? <AppText muted>{tr.reports.emptyFilter}</AppText> : null}
              {loading && !data ? <AppText muted>{tr.common.loading}</AppText> : null}
              {error ? <AppText muted>{tr.common.errorGeneric}</AppText> : null}
            </View>
          </>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * First visit: a faint outline of the ticket a report becomes (the same ticket the result screen
 * hands out), so the empty page shows what will live here instead of describing it.
 */
function EmptyReports() {
  return (
    <View style={styles.empty}>
      <View style={styles.ghost} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[0, 1].map((i) => (
          <View key={i} style={[styles.ghostRow, i === 0 && styles.ghostDivider]}>
            <View style={styles.ghostThumb} />
            <View style={styles.ghostLines}>
              <View style={[styles.ghostLine, { width: i === 0 ? '58%' : '44%' }]} />
              <View style={[styles.ghostLine, styles.ghostLineThin, { width: i === 0 ? '36%' : '30%' }]} />
            </View>
            <View style={styles.ghostDot} />
          </View>
        ))}
      </View>
      <View style={styles.emptyText}>
        <AppText variant="bodyMedium">{tr.reports.emptyTitle}</AppText>
        <AppText variant="sub" muted>
          {tr.reports.emptyBody}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { gap: Space[2.5], paddingTop: Space[1] },
  ghost: { borderRadius: Radius.panel, borderWidth: 1.5, borderStyle: 'dashed', borderColor: Colors.hairline, paddingHorizontal: Space[2] },
  ghostRow: { flexDirection: 'row', alignItems: 'center', gap: Space[2], paddingVertical: Space[2] },
  ghostDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  ghostThumb: { width: 52, height: 52, borderRadius: Radius.tile, backgroundColor: Colors.sunken },
  ghostLines: { flex: 1, gap: Space[1] },
  ghostLine: { height: 10, borderRadius: 5, backgroundColor: Colors.sunken },
  ghostLineThin: { height: 8 },
  ghostDot: { width: 44, height: 8, borderRadius: 4, backgroundColor: Colors.sunken },
  emptyText: { gap: Space[0.5] },
  headerTitle: { flex: 1 },
  root: { flex: 1, backgroundColor: Colors.ground },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], paddingBottom: Space[6] * 2, gap: Space[3] },
  header: { flexDirection: 'row', alignItems: 'center', gap: Space[2], marginBottom: Space[1] },
});
