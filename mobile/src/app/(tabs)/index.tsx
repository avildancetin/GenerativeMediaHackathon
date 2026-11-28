import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { IssueRow } from '@/components/issue-row';
import { HeroMap } from '@/components/map/hero-map';
import { PlacePicker } from '@/components/place-picker';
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
import { useChosenPlace } from '@/lib/place';

/** Visible map height below the status bar before the page starts. */
const MAP_VISIBLE = 300;

/**
 * Ana sayfa: the neighbourhood map fills the top of the screen (to the very top edge); the page
 * scrolls up over it. The place chip opens the neighbourhood picker; "Bildir" opens the camera.
 */
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { location } = useUserLocation();
  const gpsPlace = usePlaceName(location);
  const chosen = useChosenPlace();
  const [pickerOpen, setPickerOpen] = useState(false);
  const issues = useAsync(() => api.getIssues({ status: 'open' }));
  const mine = useMyReports();

  useFocusEffect(
    useCallback(() => {
      void issues.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const center = chosen?.point ?? location ?? issues.data?.[0]?.location ?? null;
  const placeName = chosen?.neighbourhood ?? gpsPlace?.primary ?? tr.home.fallbackPlace;

  const nearby = useMemo(() => {
    const list = issues.data ?? [];
    if (!center) return list.slice(0, 5);
    return [...list].sort((a, b) => distanceMeters(center, a.location) - distanceMeters(center, b.location)).slice(0, 5);
  }, [issues.data, center]);

  const openCount = issues.data?.length ?? 0;
  const serious = (issues.data ?? []).filter((i) => i.severity >= 4).length;
  const recent = mine.data?.items.slice(0, 3) ?? [];
  const mapHeight = insets.top + MAP_VISIBLE + 120;

  return (
    <View style={styles.root}>
      <View style={[styles.map, { height: mapHeight }]}>{center ? <HeroMap issues={issues.data ?? []} center={center} /> : null}</View>

      <ScrollView
        style={StyleSheet.absoluteFill}
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        showsVerticalScrollIndicator={false}>
        <View style={{ height: insets.top + MAP_VISIBLE - 64 }} pointerEvents="none" />
        <LinearGradient colors={['rgba(243,242,239,0)', Colors.ground]} style={styles.fade} pointerEvents="none" />

        <View style={styles.page}>
          <View style={styles.headline}>
            <AppText variant="display">{issues.data ? tr.home.openCount(openCount) : tr.common.loading}</AppText>
            <View style={styles.headlineMeta}>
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
                {recent.map(({ key, title, category, photoUrl, date, issue }, i) => (
                  <IssueRow
                    key={key}
                    category={category}
                    photoUrl={photoUrl}
                    title={title}
                    meta={formatAge(date)}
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

      <View style={[styles.top, { top: insets.top + Space[1] }]} pointerEvents="box-none">
        <Pressable onPress={() => setPickerOpen(true)} accessibilityRole="button" accessibilityHint={tr.place.change} style={styles.placeHit}>
          <Glass interactive style={styles.place}>
            <Icon name="location" size={15} />
            <AppText variant="label" numberOfLines={1} style={styles.placeText}>
              {placeName}
            </AppText>
            <Icon name="chevronDown" size={12} color={Colors.muted} />
          </Glass>
        </Pressable>
        <ReportButton />
      </View>

      <PlacePicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        current={chosen}
        detected={[gpsPlace?.secondary, gpsPlace?.primary]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  map: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#E4E7E2' },
  scroll: { paddingBottom: Space[6] * 2 },
  fade: { height: 64 },
  page: { backgroundColor: Colors.ground, paddingHorizontal: Gutter, gap: Space[4], minHeight: 600 },
  headline: { gap: Space[1] },
  headlineMeta: { flexDirection: 'row', alignItems: 'center' },
  serious: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  seriousDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.red },
  mapLink: { flexDirection: 'row', alignItems: 'center', gap: Space[0.5], minHeight: 44, marginLeft: 'auto' },
  top: { position: 'absolute', left: Gutter, right: Gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Space[1.5] },
  placeHit: { flexShrink: 1 },
  place: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 48, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden' },
  placeText: { flexShrink: 1 },
});
