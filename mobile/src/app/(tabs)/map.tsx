import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACTIVE_STATUSES } from '@/lib/format';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Bone, SkeletonGroup } from '@/components/skeleton';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { IssueMap } from '@/components/map/issue-map';
import { IssueSheet } from '@/components/map/issue-sheet';
import { inBounds, type IssueMapHandle, type MapBounds } from '@/components/map/types';
import { useTabBarClearance, useTabBarSpace } from '@/components/app-tabs';
import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useUserLocation } from '@/hooks/use-user-location';
import { tr } from '@/i18n/tr';
import { distanceMeters } from '@/lib/format';
import { useLiveRefresh } from '@/lib/live';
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
  const { data, reload } = useAsync(() => api.getIssues({ status: ACTIVE_STATUSES }));
  useLiveRefresh(reload, (e) => e.type === 'issue.updated');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The issues the sheet pages through: those on screen when it opened (frozen while it is open, so
  // the map following the sheet does not change the list under the citizen's thumb).
  const [sheetIds, setSheetIds] = useState<string[]>([]);
  const barSpace = useTabBarSpace();
  const sheetClearance = useTabBarClearance();
  const [sheetHeight, setSheetHeight] = useState(0);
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
    const issue = sheetIssues.find((i) => i.id === selectedId);
    if (issue) mapRef.current?.focus(issue.location, sheetHeight || height / 2);
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Start where Home is looking: the neighbourhood chosen there, else the citizen, else the nearest
  // issue. Coming back after a different neighbourhood was chosen flies there again.
  const centredOn = useRef<string | null>(null);
  const target = chosen ? chosen.point : (location ?? ordered[0]?.location ?? null);
  const targetKey = !target ? null : chosen ? `place:${target.lat.toFixed(4)},${target.lng.toFixed(4)}` : location ? 'me' : 'issue';
  const centre = useCallback(() => {
    if (!target || !targetKey || centredOn.current === targetKey) return;
    // Upgrade from a fallback (first issue) to the real position, but never override a place choice with GPS.
    if (centredOn.current?.startsWith('place:') && targetKey === 'me') return;
    centredOn.current = targetKey;
    setSelectedId(null);
    mapRef.current?.focus(target, 0, chosen ? PLACE_ZOOM : undefined);
  }, [target, targetKey, chosen]);
  useEffect(centre, [centre]);
  useFocusEffect(centre);

  // The count is what is on screen: zoom out to the whole city and it grows.
  const visible = useMemo(() => (bounds ? ordered.filter((i) => inBounds(bounds, i.location)) : ordered), [ordered, bounds]);
  const sheetIssues = useMemo(() => ordered.filter((i) => sheetIds.includes(i.id)), [ordered, sheetIds]);

  // Stable handlers (reading the latest state through a ref), so the memoised map is not re-rendered
  // by every count update while the citizen pans or zooms.
  const latest = useRef({ selectedId, sheetIds, visible });
  latest.current = { selectedId, sheetIds, visible };
  const openSheet = useCallback((id: string) => {
    const now = latest.current;
    // A pin tapped while the sheet is open stays in the same set unless it was not part of it.
    if (!now.selectedId || !now.sheetIds.includes(id)) {
      const ids = now.visible.map((i) => i.id);
      setSheetIds(ids.includes(id) ? ids : [id, ...ids]);
    }
    setSelectedId(id);
  }, []);
  const closeSheet = useCallback(() => setSelectedId(null), []);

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
        onSelect={openSheet}
        onMapPress={closeSheet}
        initialCenter={target}
        onBoundsChange={setBounds}
        attributionBottom={0}
      />

      <View style={[styles.top, { top: insets.top + Space[1] }]} pointerEvents="box-none">
        <Glass style={styles.chip}>
          <View style={styles.chipDot} />
          {data ? (
            <AppText variant="label">{tr.map.openCount(selectedId ? sheetIssues.length : visible.length)}</AppText>
          ) : (
            <SkeletonGroup label={tr.common.loading}>
              <Bone width={96} height={14} />
            </SkeletonGroup>
          )}
        </Glass>
      </View>

      {selectedId ? null : (
        <Pressable
          onPress={onLocate}
          accessibilityRole="button"
          accessibilityLabel={tr.map.locate}
          style={[styles.locate, { bottom: barSpace + RISE_CLEAR }]}>
          <Glass interactive style={styles.round}>
            <Icon name="locate" size={20} />
          </Glass>
        </Pressable>
      )}

      {selectedId ? (
        <IssueSheet
          issues={sheetIssues}
          selectedId={selectedId}
          bottomSpace={sheetClearance}
          onHeight={setSheetHeight}
          userLocation={location}
          onChange={setSelectedId}
          onDetails={(id) => router.push({ pathname: '/issue/[id]', params: { id } })}
          onClose={() => setSelectedId(null)}
        />
      ) : null}
    </View>
  );
}

/** Neighbourhood scale when opening on a place chosen on Home. */
const PLACE_ZOOM = 15;
/** Keeps the locate button clear of the camera button rising out of the tab bar. */
const RISE_CLEAR = Space[3];

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.sunken },
  top: { position: 'absolute', left: Gutter, right: Gutter, flexDirection: 'row', alignItems: 'center' },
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
