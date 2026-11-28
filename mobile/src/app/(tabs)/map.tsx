import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { IssueMap } from '@/components/map/issue-map';
import { IssueSheet, SHEET_SHARE } from '@/components/map/issue-sheet';
import { inBounds, type IssueMapHandle, type MapBounds } from '@/components/map/types';
import { ReportButton } from '@/components/report-button';
import { Colors, Gutter, Radius, Space, TabBarOverlap } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useUserLocation } from '@/hooks/use-user-location';
import { tr } from '@/i18n/tr';
import { distanceMeters } from '@/lib/format';
import { useChosenPlace } from '@/lib/place';

/**
 * Harita: the whole screen is the map, with glass controls floating on it. Tap a pin and the issue
 * rises in a bottom sheet to the middle of the screen; swipe it sideways and the map follows.
 */
export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const mapRef = useRef<IssueMapHandle>(null);
  const { location, refresh } = useUserLocation();
  const { data, reload } = useAsync(() => api.getIssues({ status: 'open' }));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const chosen = useChosenPlace();

  useFocusEffect(
    useCallback(() => {
      void reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Nearest first, so swiping the sheet walks outward from where the citizen stands.
  const ordered = useMemo(() => {
    const list = data ?? [];
    return location ? [...list].sort((a, b) => distanceMeters(location, a.location) - distanceMeters(location, b.location)) : list;
  }, [data, location]);

  // Follow the sheet: keep the selected issue in the visible top half of the map.
  useEffect(() => {
    const issue = ordered.find((i) => i.id === selectedId);
    if (issue) mapRef.current?.focus(issue.location, height * SHEET_SHARE);
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Start where Home is looking: the neighbourhood chosen there, else the citizen, else the nearest
  // issue. Coming back after a different neighbourhood was chosen flies there again.
  const centredOn = useRef<string | null>(null);
  const target = chosen?.point ?? location ?? ordered[0]?.location ?? null;
  const targetKey = chosen ? `place:${chosen.province}/${chosen.district}/${chosen.neighbourhood}` : location ? 'me' : target ? 'issue' : null;
  const centre = useCallback(() => {
    if (!target || !targetKey || centredOn.current === targetKey) return;
    // Upgrade from a fallback (first issue) to the real position, but never override a place choice with GPS.
    if (centredOn.current?.startsWith('place:') && targetKey === 'me') return;
    centredOn.current = targetKey;
    mapRef.current?.focus(target);
  }, [target, targetKey]);
  useEffect(centre, [centre]);
  useFocusEffect(centre);

  // The count is what is on screen: zoom out to the whole city and it grows.
  const visibleCount = bounds ? (data ?? []).filter((i) => inBounds(bounds, i.location)).length : (data?.length ?? 0);

  const onLocate = async () => {
    const p = location ?? (await refresh());
    if (p) mapRef.current?.focus(p);
  };

  return (
    <View style={styles.root}>
      <IssueMap
        ref={mapRef}
        issues={ordered}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onMapPress={() => setSelectedId(null)}
        initialCenter={target}
        onBoundsChange={setBounds}
        attributionBottom={0}
      />

      <View style={[styles.top, { top: insets.top + Space[1] }]} pointerEvents="box-none">
        <Glass style={styles.chip}>
          <View style={styles.chipDot} />
          <AppText variant="label">{data ? tr.map.openCount(visibleCount) : tr.common.loading}</AppText>
        </Glass>
        <ReportButton />
      </View>

      {selectedId ? null : (
        <Pressable
          onPress={onLocate}
          accessibilityRole="button"
          accessibilityLabel={tr.map.locate}
          style={[styles.locate, { bottom: insets.bottom + TabBarOverlap + Space[2] }]}>
          <Glass interactive style={styles.round}>
            <Icon name="locate" size={20} />
          </Glass>
        </Pressable>
      )}

      {selectedId ? (
        <IssueSheet
          issues={ordered}
          selectedId={selectedId}
          userLocation={location}
          onChange={setSelectedId}
          onDetails={(id) => router.push({ pathname: '/issue/[id]', params: { id } })}
          onClose={() => setSelectedId(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.sunken },
  top: { position: 'absolute', left: Gutter, right: Gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[1],
    height: 48,
    paddingHorizontal: Space[2],
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  chipDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.ink },
  locate: { position: 'absolute', right: Gutter },
  round: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
