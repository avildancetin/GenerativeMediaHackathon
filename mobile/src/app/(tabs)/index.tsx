import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { IssueRow } from '@/components/issue-row';
import { PillLabel } from '@/components/pill-button';
import { Section } from '@/components/section';
import { SeverityDashes } from '@/components/severity-dashes';
import { StatusLabel } from '@/components/status-label';
import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useMyReports } from '@/hooks/use-my-reports';
import { usePlaceName } from '@/hooks/use-place-name';
import { useUserLocation } from '@/hooks/use-user-location';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance } from '@/lib/format';

/** Ana sayfa: where am I, the one big report action, what is broken nearby, how my reports are doing. */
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
    if (!location) return list.slice(0, 4);
    return [...list].sort((a, b) => distanceMeters(location, a.location) - distanceMeters(location, b.location)).slice(0, 4);
  }, [issues.data, location]);

  const openCount = issues.data?.length ?? 0;
  const points = mine.data?.profile.points ?? 0;
  const recent = mine.data?.items.slice(0, 2) ?? [];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="never">
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="display" numberOfLines={1} adjustsFontSizeToFit>
              {place?.primary ?? tr.home.fallbackPlace}
            </AppText>
            <AppText variant="sub" muted>
              {[place?.secondary, issues.data ? tr.home.openCount(openCount) : null].filter(Boolean).join(' · ')}
            </AppText>
          </View>
          <Pressable
            onPress={() => router.navigate('/reports')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.points, pressed && styles.pressed]}>
            <AppText variant="label">{tr.home.points(points)}</AppText>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push({ pathname: '/report', params: { camera: '1' } })}
          accessibilityRole="button"
          accessibilityLabel={`${tr.home.heroTitle} ${tr.home.heroAction}`}
          style={({ pressed }) => [styles.hero, pressed && styles.heroPressed]}>
          <AppText variant="title" color={Colors.onSignal}>
            {tr.home.heroTitle}
          </AppText>
          <AppText variant="body" color={Colors.onSignal} style={styles.heroBody}>
            {tr.home.heroBody}
          </AppText>
          <PillLabel label={tr.home.heroAction} icon="camera" variant="ink" style={styles.heroAction} />
        </Pressable>

        <Section title={tr.home.nearby} action={tr.home.seeMap} onAction={() => router.navigate('/map')}>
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
          {issues.loading && !issues.data ? <AppText muted>{tr.common.loading}</AppText> : null}
          {issues.error ? <AppText muted>{tr.common.errorGeneric}</AppText> : null}
        </Section>

        {recent.length > 0 ? (
          <Section title={tr.home.mine} action={tr.home.seeAll} onAction={() => router.navigate('/reports')}>
            {recent.map(({ report, issue }, i) => (
              <IssueRow
                key={report.id}
                category={report.analysis.category}
                photoUrl={report.photoUrl}
                title={categoryLabel(issue?.category ?? report.analysis.category)}
                meta={formatAge(report.createdAt)}
                trailing={<StatusLabel status={issue ? issue.status : 'rejected'} />}
                divider={i < recent.length - 1}
                onPress={issue ? () => router.push({ pathname: '/issue/[id]', params: { id: issue.id } }) : undefined}
              />
            ))}
          </Section>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  content: { paddingHorizontal: Gutter, paddingTop: Space[2], paddingBottom: Space[6] * 2, gap: Space[5] },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Space[2] },
  headerText: { flex: 1, gap: Space[0.5] },
  points: {
    minHeight: 44,
    paddingHorizontal: Space[2],
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Space[0.5],
  },
  pressed: { opacity: 0.6 },
  hero: { backgroundColor: Colors.signal, borderRadius: Radius.hero, padding: Space[3], paddingTop: Space[4] },
  heroPressed: { backgroundColor: Colors.signalPressed },
  heroBody: { marginTop: Space[1], opacity: 0.8, maxWidth: 300 },
  heroAction: { alignSelf: 'flex-start', marginTop: Space[3] },
});
