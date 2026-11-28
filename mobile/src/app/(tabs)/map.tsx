import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { IssueThumb } from '@/components/issue-thumb';
import { IssueMap } from '@/components/map/issue-map';
import type { IssueMapHandle } from '@/components/map/types';
import { PillButton } from '@/components/pill-button';
import { Segmented } from '@/components/segmented';
import { SeverityDashes } from '@/components/severity-dashes';
import { Colors, Float, Gutter, Radius, Space, TabBarOverlap, severityTier, type SeverityTier } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useUserLocation } from '@/hooks/use-user-location';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance } from '@/lib/format';

type Filter = 'all' | SeverityTier;

/** Harita: the public map of open issues. One selected issue at a time, shown in the bottom panel. */
export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<IssueMapHandle>(null);
  const { location, refresh } = useUserLocation();
  const { data, reload } = useAsync(() => api.getIssues({ status: 'open' }));

  useFocusEffect(
    useCallback(() => {
      void reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const visible = useMemo(
    () => (data ?? []).filter((i) => filter === 'all' || severityTier(i.severity) === filter),
    [data, filter],
  );
  const selected = visible.find((i) => i.id === selectedId) ?? visible[0] ?? null;

  useEffect(() => {
    if (selected) mapRef.current?.focus(selected.location);
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const top = insets.top + Space[1];
  const bottom = Platform.select({ ios: insets.bottom + TabBarOverlap, android: TabBarOverlap, default: 0 }) + Space[1.5];

  const onLocate = async () => {
    const p = location ?? (await refresh());
    if (p) mapRef.current?.focus(p);
  };

  return (
    <View style={styles.root}>
      <IssueMap ref={mapRef} issues={visible} selectedId={selected?.id ?? null} onSelect={setSelectedId} insets={{ top: top + 56, bottom: bottom + 200 }} />

      <View style={[styles.top, { top }]} pointerEvents="box-none">
        <Segmented
            tone="floating"
            style={Float}
            value={filter}
            onChange={(f) => {
              setFilter(f);
              setSelectedId(null);
            }}
            options={(['all', 'high', 'medium', 'low'] as const).map((v) => ({ value: v, label: tr.map.filters[v] }))}
          />
      </View>

      <View style={[styles.bottom, { bottom }]} pointerEvents="box-none">
        <View style={styles.floatRow} pointerEvents="box-none">
          <Pressable onPress={onLocate} accessibilityRole="button" accessibilityLabel={tr.map.locate} style={[styles.round, Float]}>
            <Icon name="locate" size={20} />
          </Pressable>
          <PillButton label={tr.map.report} icon="camera" variant="signal" onPress={() => router.push({ pathname: '/report', params: { camera: '1' } })} style={Float} />
        </View>

        <View style={[styles.panel, Float]}>
          {selected ? (
            <Pressable
              onPress={() => router.push({ pathname: '/issue/[id]', params: { id: selected.id } })}
              accessibilityRole="button"
              accessibilityHint={tr.map.open}
              style={styles.panelRow}>
              <IssueThumb category={selected.category} photoUrl={selected.coverPhotoUrl || undefined} size={64} />
              <View style={styles.panelText}>
                <AppText variant="headline" numberOfLines={1}>
                  {categoryLabel(selected.category)}
                </AppText>
                <AppText variant="sub" muted numberOfLines={2}>
                  {selected.description}
                </AppText>
                <View style={styles.panelMeta}>
                  <SeverityDashes severity={selected.severity} />
                  <AppText variant="meta" muted numberOfLines={1}>
                    {[
                      location ? formatDistance(distanceMeters(location, selected.location)) : null,
                      tr.common.reports(selected.reportCount),
                      formatAge(selected.createdAt),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </AppText>
                </View>
              </View>
              <Icon name="chevron" size={16} color={Colors.faint} />
            </Pressable>
          ) : (
            <AppText variant="sub" muted>
              {data ? tr.map.empty : tr.common.loading}
            </AppText>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.sunken },
  top: { position: 'absolute', left: Gutter, right: Gutter },
  bottom: { position: 'absolute', left: Gutter, right: Gutter, gap: Space[1.5] },
  floatRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: { backgroundColor: Colors.surface, borderRadius: Radius.panel, padding: Space[2] },
  panelRow: { flexDirection: 'row', alignItems: 'center', gap: Space[2] },
  panelText: { flex: 1, gap: Space[0.5] },
  panelMeta: { flexDirection: 'row', alignItems: 'center', gap: Space[1], marginTop: 2 },
});
