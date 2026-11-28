import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { IssueMap } from '@/components/map/issue-map';
import { IssueSheet, SHEET_HEIGHT } from '@/components/map/issue-sheet';
import { ACCESSORY_CLEARANCE } from '@/components/report-accessory';
import type { IssueMapHandle } from '@/components/map/types';
import { Colors, Float, Gutter, Radius, Space, TabBarOverlap } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useUserLocation } from '@/hooks/use-user-location';
import { tr } from '@/i18n/tr';
import { distanceMeters } from '@/lib/format';

/**
 * Harita: the whole screen is the map. Tap a pin and the issue rises from the bottom; swipe through
 * nearby issues, or swipe down / tap the map to put it away. Reporting is in the tab bar accessory.
 */
export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<IssueMapHandle>(null);
  const { location, refresh } = useUserLocation();
  const { data, reload } = useAsync(() => api.getIssues({ status: 'open' }));
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Sheet order: nearest first, so swiping walks outward from where the citizen stands.
  const ordered = useMemo(() => {
    const list = data ?? [];
    return location ? [...list].sort((a, b) => distanceMeters(location, a.location) - distanceMeters(location, b.location)) : list;
  }, [data, location]);

  const selected = ordered.find((i) => i.id === selectedId) ?? null;
  // Above the tab bar and the report accessory.
  const bottom = insets.bottom + TabBarOverlap + ACCESSORY_CLEARANCE + Space[1];

  useEffect(() => {
    if (selected) mapRef.current?.focus(selected.location, SHEET_HEIGHT + bottom);
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const onLocate = async () => {
    const p = location ?? (await refresh());
    if (p) mapRef.current?.focus(p, selected ? SHEET_HEIGHT + bottom : 0);
  };

  return (
    <View style={styles.root}>
      <IssueMap
        ref={mapRef}
        issues={ordered}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onMapPress={() => setSelectedId(null)}
        attributionBottom={0}
      />

      <View style={[styles.top, { top: insets.top + Space[1] }]} pointerEvents="box-none">
        <View style={[styles.chip, Float]}>
          <View style={styles.chipDot} />
          <AppText variant="label">{data ? tr.map.openCount(data.length) : tr.common.loading}</AppText>
        </View>
        <Pressable
          onPress={onLocate}
          accessibilityRole="button"
          accessibilityLabel={tr.map.locate}
          style={({ pressed }) => [styles.control, Float, pressed && styles.pressed]}>
          <Icon name="locate" size={20} color={Colors.action} />
        </Pressable>
      </View>

      {selected ? (
        <IssueSheet
          issues={ordered}
          selectedId={selected.id}
          userLocation={location}
          bottom={bottom}
          onChange={setSelectedId}
          onOpen={(id) => router.push({ pathname: '/issue/[id]', params: { id } })}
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
    height: 44,
    paddingHorizontal: Space[2],
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
  },
  chipDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.ink },
  control: { width: 48, height: 48, borderRadius: Radius.tile, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: Colors.sunken },
});
