import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACTIVE_STATUSES } from '@/lib/format';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Bone, SkeletonGroup, SkeletonList } from '@/components/skeleton';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { IssueRow } from '@/components/issue-row';
import { HeroMap } from '@/components/map/hero-map';
import { PlacePicker } from '@/components/place-picker';
import { useTabBarSpace } from '@/components/app-tabs';
import { Section } from '@/components/section';
import { SeverityDashes } from '@/components/severity-dashes';
import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { usePlaceName } from '@/hooks/use-place-name';
import { useUserLocation } from '@/hooks/use-user-location';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance } from '@/lib/format';
import { useLiveRefresh } from '@/lib/live';
import { useChosenPlace } from '@/lib/place';

/** Visible map height below the status bar before the page starts. */
const MAP_VISIBLE = 300;
/** "Çevresinde" means within this distance of the place on the map. */
const AREA_RADIUS_M = 1500;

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
  const issues = useAsync(() => api.getIssues({ status: ACTIVE_STATUSES }));
  useLiveRefresh(issues.reload, (e) => e.type === 'issue.updated');

  useFocusEffect(
    useCallback(() => {
      void issues.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const center = chosen?.point ?? location ?? issues.data?.[0]?.location ?? null;
  const placeName = chosen?.neighbourhood ?? gpsPlace?.primary ?? tr.home.fallbackPlace;

  // Around the place on the map: the chosen neighbourhood, or where the citizen stands.
  // Everything open around the place on the map (the headline counts it), nearest first.
  const inArea = useMemo(() => {
    const list = issues.data ?? [];
    if (!center) return list;
    return list
      .map((issue) => ({ issue, d: distanceMeters(center, issue.location) }))
      .filter((x) => x.d <= AREA_RADIUS_M)
      .sort((a, b) => a.d - b.d)
      .map((x) => x.issue);
  }, [issues.data, center]);
  const nearby = inArea.slice(0, 6);
  const areaName = chosen?.neighbourhood ?? gpsPlace?.primary ?? null;

  // The headline is the chosen neighbourhood's (or the citizen's surroundings'), not the whole city's.
  const openCount = inArea.length;
  const mapHeight = insets.top + MAP_VISIBLE + 120;
  const barSpace = useTabBarSpace();

  return (
    <View style={styles.root}>
      <View style={[styles.map, { height: mapHeight }]}>{center ? <HeroMap issues={issues.data ?? []} center={center} /> : null}</View>

      <ScrollView
        style={StyleSheet.absoluteFill}
        contentContainerStyle={{ paddingBottom: barSpace + Space[2] }}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        showsVerticalScrollIndicator={false}>
        <View style={{ height: insets.top + MAP_VISIBLE - 64 }} pointerEvents="none" />
        <LinearGradient colors={['rgba(243,242,239,0)', Colors.ground]} style={styles.fade} pointerEvents="none" />

        <View style={styles.page}>
          <View style={styles.headline}>
            {issues.data ? (
              <AppText variant="display">{tr.home.openCount(openCount)}</AppText>
            ) : (
              <SkeletonGroup label={tr.common.loading}>
                <Bone width="72%" height={34} radius={8} style={styles.headlineBone} />
              </SkeletonGroup>
            )}
          </View>

          <Section title={areaName ? tr.home.nearbyIn(areaName) : tr.home.nearby} action={tr.home.seeMap} onAction={() => router.navigate('/map')}>
            <View>
              {nearby.map((issue, i) => (
                <IssueRow
                  key={issue.id}
                  category={issue.category}
                  photoUrl={issue.coverPhotoUrl || undefined}
                  title={categoryLabel(issue.category)}
                  meta={[
                    !chosen && location ? formatDistance(distanceMeters(location, issue.location)) : null,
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
            {!issues.data && !issues.error ? <SkeletonList rows={4} label={tr.common.loading} /> : null}
            {issues.data && nearby.length === 0 ? (
              <AppText variant="sub" muted>
                {tr.home.emptyArea}
              </AppText>
            ) : null}
            {issues.error ? <AppText muted>{tr.common.errorGeneric}</AppText> : null}
          </Section>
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
  fade: { height: 64 },
  page: { backgroundColor: Colors.ground, paddingHorizontal: Gutter, gap: Space[4], minHeight: 600 },
  headline: { gap: Space[1] },
  headlineBone: { marginVertical: 1 },
  top: { position: 'absolute', left: Gutter, right: Gutter, flexDirection: 'row', alignItems: 'center', gap: Space[1.5] },
  placeHit: { flexShrink: 1 },
  place: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 48, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden' },
  placeText: { flexShrink: 1 },
});
