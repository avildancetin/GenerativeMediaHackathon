import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { IssueRow } from '@/components/issue-row';
import { HeroMap } from '@/components/map/hero-map';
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

const HERO = 380;

/**
 * Ana sayfa: opens on the neighbourhood itself (a full-bleed map with its open issues), glass
 * controls on top, the count as the headline; then what is nearest and how my reports are doing.
 */
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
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
  const center = location ?? nearby[0]?.location ?? null;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} contentInsetAdjustmentBehavior="never">
      <View style={[styles.hero, { height: HERO + insets.top }]}>
        {center ? <HeroMap issues={issues.data ?? []} center={center} /> : null}
        <LinearGradient
          colors={['rgba(243,242,239,0)', 'rgba(243,242,239,0.85)', Colors.ground]}
          locations={[0, 0.55, 1]}
          style={styles.fade}
          pointerEvents="none"
        />

        <View style={[styles.heroTop, { top: insets.top + Space[1] }]}>
          <Glass style={styles.place}>
            <Icon name="location" size={15} />
            <AppText variant="label" numberOfLines={1} style={styles.placeText}>
              {place?.primary ?? tr.home.fallbackPlace}
            </AppText>
          </Glass>
          <ReportButton />
        </View>

        <View style={styles.heroBottom}>
          <AppText variant="display">{issues.data ? tr.home.openCount(openCount) : tr.common.loading}</AppText>
          <View style={styles.heroMeta}>
            {serious > 0 ? (
              <View style={styles.serious}>
                <View style={styles.seriousDot} />
                <AppText variant="sub" color={Colors.red}>
                  {tr.home.seriousNearby(serious)}
                </AppText>
              </View>
            ) : null}
            <Pressable onPress={() => router.navigate('/map')} accessibilityRole="button" hitSlop={10} style={styles.mapLink}>
              <AppText variant="label">{tr.home.seeMap}</AppText>
              <Icon name="chevron" size={13} />
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.content}>
        <Section title={tr.home.nearby}>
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
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  scroll: { paddingBottom: Space[6] * 2 },
  hero: { justifyContent: 'flex-end' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 200 },
  heroTop: { position: 'absolute', left: Gutter, right: Gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Space[1.5] },
  place: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 48, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden' },
  placeText: { flexShrink: 1 },
  heroBottom: { paddingHorizontal: Gutter, paddingBottom: Space[1], gap: Space[1] },
  heroMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  serious: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  seriousDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.red },
  mapLink: { flexDirection: 'row', alignItems: 'center', gap: Space[0.5], minHeight: 44, marginLeft: 'auto' },
  content: { paddingHorizontal: Gutter, paddingTop: Space[3], gap: Space[4] },
});
