import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { IssueRow } from '@/components/issue-row';
import { PillButton } from '@/components/pill-button';
import { Section } from '@/components/section';
import { Segmented } from '@/components/segmented';
import { StatusLabel } from '@/components/status-label';
import { Colors, Gutter, Space } from '@/constants/theme';
import { useMyReports } from '@/hooks/use-my-reports';
import { categoryLabel, tr } from '@/i18n/tr';
import { formatShortDate, trackingNumber } from '@/lib/format';

type Filter = 'all' | 'open' | 'resolved';

/** Bildirimlerim: everything this device has reported, its status, and the points it earned. */
export default function ReportsScreen() {
  const { data, loading, error } = useMyReports();
  const [filter, setFilter] = useState<Filter>('all');

  const items = useMemo(() => {
    const all = data?.items ?? [];
    if (filter === 'open') return all.filter((x) => x.issue && (x.issue.status === 'open' || x.issue.status === 'in_progress'));
    if (filter === 'resolved') return all.filter((x) => x.issue?.status === 'resolved');
    return all;
  }, [data, filter]);

  const profile = data?.profile;
  const none = data && data.items.length === 0;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="display">{tr.reports.title}</AppText>
          {profile ? (
            <AppText variant="sub" muted>
              {tr.reports.summary(profile.points, profile.badges.length)}
            </AppText>
          ) : null}
        </View>

        {none ? (
          <View style={styles.empty}>
            <AppText variant="title">{tr.reports.emptyTitle}</AppText>
            <AppText variant="body" muted>
              {tr.reports.emptyBody}
            </AppText>
            <PillButton label={tr.reports.emptyAction} icon="camera" variant="signal" onPress={() => router.push('/report')} style={styles.emptyAction} />
          </View>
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

        {profile && profile.badges.length > 0 ? (
          <Section title={tr.reports.badges}>
            <View>
              {profile.badges.map((b, i) => (
                <View key={b.id} style={[styles.badge, i < profile.badges.length - 1 && styles.badgeDivider]}>
                  <AppText variant="bodyMedium">{b.label}</AppText>
                  <AppText variant="sub" muted>
                    {tr.reports.badgeText[b.id] ?? b.description}
                  </AppText>
                </View>
              ))}
            </View>
          </Section>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], paddingBottom: Space[6] * 2, gap: Space[3] },
  header: { gap: Space[0.5], marginBottom: Space[1] },
  empty: { gap: Space[1.5], paddingTop: Space[4] },
  emptyAction: { alignSelf: 'flex-start', marginTop: Space[1.5] },
  badge: { paddingVertical: Space[1.5], gap: 2 },
  badgeDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
});
