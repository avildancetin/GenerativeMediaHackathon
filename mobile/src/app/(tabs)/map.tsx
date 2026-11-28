import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { IssueMap } from '@/components/map/issue-map';
import type { IssueMapHandle } from '@/components/map/types';
import { ReportButton } from '@/components/report-button';
import { Colors, Float, Gutter, Radius, Space, TabBarOverlap } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useUserLocation } from '@/hooks/use-user-location';
import { tr } from '@/i18n/tr';
import { distanceMeters } from '@/lib/format';
import { mapSelection, useMapSelection } from '@/lib/map-selection';

/** Share of the screen the issue sheet covers (see the `issue-sheet` detent in app/_layout.tsx). */
const SHEET_SHARE = 0.5;

/**
 * Harita: the whole screen is the map. Tap a pin and the issue rises in a bottom sheet to the middle
 * of the screen; swipe the sheet sideways and the map follows to the next issue.
 */
export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const mapRef = useRef<IssueMapHandle>(null);
  const { location, refresh } = useUserLocation();
  const { data, reload } = useAsync(() => api.getIssues({ status: 'open' }));
  const { selectedId } = useMapSelection();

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

  // First arrival: start on the citizen (or the nearest issue when location is unavailable).
  const centred = useRef(false);
  useEffect(() => {
    if (centred.current) return;
    const p = location ?? ordered[0]?.location;
    if (p) {
      centred.current = true;
      mapRef.current?.focus(p);
    }
  }, [location, ordered]);

  const onPin = (id: string) => {
    if (mapSelection.get().selectedId) {
      mapSelection.select(id); // sheet already open: it pages to this issue
      return;
    }
    mapSelection.open(ordered, id);
    router.push('/issue-sheet');
  };

  const onLocate = async () => {
    const p = location ?? (await refresh());
    if (p) mapRef.current?.focus(p);
  };

  return (
    <View style={styles.root}>
      <IssueMap ref={mapRef} issues={ordered} selectedId={selectedId} onSelect={onPin} attributionBottom={0} />

      <View style={[styles.top, { top: insets.top + Space[1] }]} pointerEvents="box-none">
        <View style={[styles.chip, Float]}>
          <View style={styles.chipDot} />
          <AppText variant="label">{data ? tr.map.openCount(data.length) : tr.common.loading}</AppText>
        </View>
        <View style={[styles.pillShadow, Float]}>
          <ReportButton />
        </View>
      </View>

      <Pressable
        onPress={onLocate}
        accessibilityRole="button"
        accessibilityLabel={tr.map.locate}
        style={({ pressed }) => [styles.control, Float, { bottom: insets.bottom + TabBarOverlap + Space[2] }, pressed && styles.pressed]}>
        <Icon name="locate" size={20} />
      </Pressable>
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
    height: 44,
    paddingHorizontal: Space[2],
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
  },
  pillShadow: { borderRadius: Radius.pill },
  chipDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.ink },
  control: {
    position: 'absolute',
    right: Gutter,
    width: 48,
    height: 48,
    borderRadius: Radius.tile,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: Colors.sunken },
});
