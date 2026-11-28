import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { IssueRow } from '@/components/issue-row';
import { AreaPreview } from '@/components/map/area-preview';
import { ReportButton } from '@/components/report-button';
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

/**
 * Ana sayfa: where am I and what is broken around me. "Bildir" (top right) opens the camera.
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
  const recent = mine.data?.items.slice(0, 3) ?? [];
  const center = location ?? nearby[0]?.location;
  const serious = (issues.data ?? []).filter((i) => i.severity >= 4).length;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="display" numberOfLines={1}>
              {place?.primary ?? tr.home.fallbackPlace}
            </AppText>
            {place?.secondary ? (
              <AppText variant="sub" muted>
                {place.secondary}
              </AppText>
            ) : null}
          </View>
          <ReportButton />
        </View>

        <Pressable
          onPress={() => router.navigate('/map')}
          accessibilityRole="button"
          accessibilityLabel={`${tr.home.openCount(openCount)}. ${tr.home.seeMap}`}
          style={({ pressed }) => [styles.mapCard, pressed && styles.pressed]}>
          <View style={styles.mapArea}>{center ? <AreaPreview issues={issues.data ?? []} center={center} /> : null}</View>
          <View style={styles.mapFooter}>
            <View style={styles.mapText}>
              <AppText variant="headline">{issues.data ? tr.home.openCount(openCount) : tr.common.loading}</AppText>
              {serious > 0 ? (
                <AppText variant="sub" color={Colors.red}>
                  {tr.home.seriousNearby(serious)}
                </AppText>
              ) : null}
            </View>
            <View style={styles.mapLink}>
              <AppText variant="label">{tr.home.seeMap}</AppText>
              <Icon name="chevron" size={13} />
            </View>
          </View>
        </Pressable>

        <Section title={tr.home.nearby}>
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
          {issues.error ? <AppText muted>{tr.common.errorGeneric}</AppText> : null}
        </Section>

        {recent.length > 0 ? (
          <Section title={tr.home.mine} action={tr.home.seeAll} onAction={() => router.navigate('/reports')}>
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
          </Section>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  content: { paddingHorizontal: Gutter, paddingTop: Space[1.5], paddingBottom: Space[6] * 2, gap: Space[4] },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Space[2] },
  headerText: { flex: 1, gap: 2 },
  pressed: { opacity: 0.7 },
  mapCard: { borderRadius: Radius.panel, backgroundColor: Colors.surface, overflow: 'hidden' },
  mapArea: { height: 176, backgroundColor: Colors.sunken },
  mapFooter: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Space[2], paddingVertical: Space[1.5], gap: Space[1.5] },
  mapText: { flex: 1, gap: 2 },
  mapLink: { flexDirection: 'row', alignItems: 'center', gap: Space[0.5], minHeight: 44 },
});
