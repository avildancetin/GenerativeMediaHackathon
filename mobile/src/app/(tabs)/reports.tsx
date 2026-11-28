import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { IssueRow } from '@/components/issue-row';
import { ReportButton } from '@/components/report-button';
import { Section } from '@/components/section';
import { Segmented } from '@/components/segmented';
import { SeverityDashes } from '@/components/severity-dashes';
import { StatusLabel } from '@/components/status-label';
import { Colors, Gutter, Space } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useMyReports } from '@/hooks/use-my-reports';
import { useUserLocation } from '@/hooks/use-user-location';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatDistance, formatShortDate, trackingNumber } from '@/lib/format';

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
          <ReportButton />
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
 * First visit: say plainly that nothing is here yet, then show what is already reported nearby, so
 * the first step can be "I saw that too" rather than a lecture on how reporting works.
 */
function EmptyReports() {
  const { location } = useUserLocation();
  const nearby = useAsync(() => api.getIssues({ status: 'open' }));
  const list = useMemo(() => {
    const all = nearby.data ?? [];
    const sorted = location ? [...all].sort((a, b) => distanceMeters(location, a.location) - distanceMeters(location, b.location)) : all;
    return sorted.slice(0, 4);
  }, [nearby.data, location]);

  return (
    <View style={styles.empty}>
      <View style={styles.emptyText}>
        <AppText variant="title">{tr.reports.emptyTitle}</AppText>
        <AppText variant="body" muted>
          {tr.reports.emptyBody}
        </AppText>
      </View>

      {list.length > 0 ? (
        <Section title={tr.reports.nearbyTitle}>
          <AppText variant="sub" muted style={styles.nearbyHint}>
            {tr.reports.nearbyHint}
          </AppText>
          {list.map((issue, i) => (
            <IssueRow
              key={issue.id}
              category={issue.category}
              photoUrl={issue.coverPhotoUrl || undefined}
              title={categoryLabel(issue.category)}
              meta={[location ? formatDistance(distanceMeters(location, issue.location)) : null, tr.common.reports(issue.reportCount)]
                .filter(Boolean)
                .join(' · ')}
              trailing={<SeverityDashes severity={issue.severity} />}
              divider={i < list.length - 1}
              onPress={() => router.push({ pathname: '/issue/[id]', params: { id: issue.id } })}
            />
          ))}
        </Section>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { gap: Space[4], paddingTop: Space[1] },
  emptyText: { gap: Space[1] },
  nearbyHint: { marginTop: -Space[0.5], marginBottom: Space[0.5] },
  headerTitle: { flex: 1 },
  root: { flex: 1, backgroundColor: Colors.ground },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], paddingBottom: Space[6] * 2, gap: Space[3] },
  header: { flexDirection: 'row', alignItems: 'center', gap: Space[2], marginBottom: Space[1] },
});
