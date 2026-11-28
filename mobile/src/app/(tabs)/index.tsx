import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { IssueRow } from '@/components/issue-row';
import { Section } from '@/components/section';
import { SeverityDashes } from '@/components/severity-dashes';
import { StatusLabel } from '@/components/status-label';
import { Viewfinder } from '@/components/viewfinder';
import { Colors, Gutter, Space } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useMyReports } from '@/hooks/use-my-reports';
import { usePlaceName } from '@/hooks/use-place-name';
import { useUserLocation } from '@/hooks/use-user-location';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance } from '@/lib/format';

/**
 * Ana sayfa: where am I, the camera (the viewfinder is the report action), what is broken around me,
 * and how my own reports are doing.
 */
export default function HomeScreen() {
  const { location } = useUserLocation();
  const place = usePlaceName(location);
  const issues = useAsync(() => api.getIssues({ status: 'open' }));
  const mine = useMyReports();

  useFocusEffect(
    useCallback(() => {
      void issues.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const nearby = useMemo(() => {
    const list = issues.data ?? [];
    if (!location) return list.slice(0, 5);
    return [...list].sort((a, b) => distanceMeters(location, a.location) - distanceMeters(location, b.location)).slice(0, 5);
  }, [issues.data, location]);

  const openCount = issues.data?.length ?? 0;
  const serious = (issues.data ?? []).filter((i) => i.severity >= 4).length;
  const recent = mine.data?.items.slice(0, 3) ?? [];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="display" numberOfLines={1}>
            {place?.primary ?? tr.home.fallbackPlace}
          </AppText>
          {place?.secondary ? (
            <AppText variant="sub" muted>
              {place.secondary}
            </AppText>
          ) : null}
        </View>

        <Viewfinder />

        <Section title={tr.home.nearby} action={tr.home.seeMap} onAction={() => router.navigate('/map')}>
          {issues.data ? (
            <AppText variant="sub" muted>
              {tr.home.nearbySummary(openCount, serious)}
            </AppText>
          ) : null}
          <View>
            {nearby.map((issue, i) => (
              <IssueRow
                key={issue.id}
                category={issue.category}
                photoUrl={issue.coverPhotoUrl || undefined}
                title={categoryLabel(issue.category)}
                meta={[
                  location ? formatDistance(distanceMeters(location, issue.location)) : null,
                  tr.common.reports(issue.reportCount),
                  formatAge(issue.createdAt),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                trailing={<SeverityDashes severity={issue.severity} />}
                divider={i < nearby.length - 1}
                onPress={() => router.push({ pathname: '/issue/[id]', params: { id: issue.id } })}
              />
            ))}
          </View>
          {issues.error ? <AppText muted>{tr.common.errorGeneric}</AppText> : null}
        </Section>

        {recent.length > 0 ? (
          <Section title={tr.home.mine} action={tr.home.seeAll} onAction={() => router.navigate('/reports')}>
            <View>
              {recent.map(({ report, issue }, i) => (
                <IssueRow
                  key={report.id}
                  category={issue?.category ?? report.analysis.category}
                  photoUrl={report.photoUrl}
                  title={categoryLabel(issue?.category ?? report.analysis.category)}
                  meta={formatAge(report.createdAt)}
                  trailing={<StatusLabel status={issue ? issue.status : 'rejected'} />}
                  divider={i < recent.length - 1}
                  onPress={issue ? () => router.push({ pathname: '/issue/[id]', params: { id: issue.id } }) : undefined}
                />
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
  content: { paddingHorizontal: Gutter, paddingTop: Space[1.5], paddingBottom: Space[6] * 2, gap: Space[4] },
  header: { gap: 2 },
});
