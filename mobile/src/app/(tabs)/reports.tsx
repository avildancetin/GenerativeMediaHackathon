import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { IssueRow } from '@/components/issue-row';
import { Icon } from '@/components/icon';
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
      <ScrollView contentContainerStyle={[styles.content, none && styles.contentEmpty]}>
        <View style={styles.header}>
          <AppText variant="display">{tr.reports.title}</AppText>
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

/** First visit: what this tab will hold and how reporting works (the start is the accessory below). */
function EmptyReports() {
  return (
    <View style={styles.empty}>
      <View style={styles.lens}>
        <Icon name="camera" size={30} color={Colors.action} />
      </View>
      <View style={styles.emptyText}>
        <AppText variant="headline" style={styles.center}>
          {tr.reports.emptyTitle}
        </AppText>
        <AppText variant="body" muted style={styles.center}>
          {tr.reports.emptyBody}
        </AppText>
      </View>

      <View style={styles.steps}>
        {tr.reports.emptySteps.map((step, i) => (
          <View key={step.title} style={styles.stepRow}>
            <View style={styles.rail}>
              <View style={styles.node}>
                <AppText variant="meta" color={Colors.onAction}>
                  {i + 1}
                </AppText>
              </View>
              {i < tr.reports.emptySteps.length - 1 ? (
                <View style={styles.dashes}>
                  {[0, 1, 2].map((d) => (
                    <View key={d} style={styles.dash} />
                  ))}
                </View>
              ) : null}
            </View>
            <View style={styles.stepText}>
              <AppText variant="label">{step.title}</AppText>
              <AppText variant="sub" muted>
                {step.body}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contentEmpty: { flexGrow: 1 },
  empty: { flex: 1, justifyContent: 'center', gap: Space[3], paddingBottom: Space[6] },
  lens: { alignSelf: 'center', width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.actionSoft, alignItems: 'center', justifyContent: 'center' },
  emptyText: { gap: Space[1], paddingHorizontal: Space[2] },
  center: { textAlign: 'center' },
  steps: { backgroundColor: Colors.surface, borderRadius: Radius.panel, padding: Space[2.5] },
  stepRow: { flexDirection: 'row', gap: Space[2] },
  rail: { width: 24, alignItems: 'center' },
  node: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.action, alignItems: 'center', justifyContent: 'center' },
  dashes: { height: 36, justifyContent: 'space-evenly', marginVertical: 2 },
  dash: { width: 3, height: 7, borderRadius: 2, backgroundColor: Colors.road },
  stepText: { flex: 1, gap: 2, paddingTop: 2 },
  root: { flex: 1, backgroundColor: Colors.ground },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], paddingBottom: Space[6] * 2, gap: Space[3] },
  header: { gap: Space[0.5], marginBottom: Space[1] },
});
