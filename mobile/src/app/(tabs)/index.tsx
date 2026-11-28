import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, type Issue } from '@/api';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { IssueCard } from '@/components/map/issue-card';
import { IssueMap } from '@/components/map/issue-map';
import { MapHeader, type TierFilter } from '@/components/map/map-header';
import type { IssueMapHandle } from '@/components/map/types';
import { Colors, Elevation, Radius, Spacing, TabBarOverlap, severityTier } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useUserLocation } from '@/hooks/use-user-location';
import { tr } from '@/i18n/tr';

const CARD_GAP = Spacing.md;

/** Harita: open issues as a public map, with a swipeable card per issue. */
export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const mapRef = useRef<IssueMapHandle>(null);
  const listRef = useRef<FlatList<Issue>>(null);

  const { location, refresh: refreshLocation } = useUserLocation();
  const { data, error, loading, reload } = useAsync(() => api.getIssues({ status: 'open' }));

  // Reload when coming back to the tab (e.g. after sending a report); skip the first focus.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) void reload();
      focusedOnce.current = true;
    }, [reload]),
  );

  const [filter, setFilter] = useState<TierFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const issues = data ?? [];
  const counts = useMemo(() => {
    const c: Record<TierFilter, number> = { all: issues.length, high: 0, medium: 0, low: 0 };
    for (const i of issues) c[severityTier(i.severity)] += 1;
    return c;
  }, [issues]);
  const visible = useMemo(
    () => (filter === 'all' ? issues : issues.filter((i) => severityTier(i.severity) === filter)),
    [issues, filter],
  );
  const selected = visible.find((i) => i.id === selectedId) ?? visible[0] ?? null;

  // Measured heights of the floating UI, so the camera centres in the uncovered part of the map.
  const [headerH, setHeaderH] = useState(112);
  const [bottomH, setBottomH] = useState(200);
  const top = insets.top + Spacing.sm;
  const bottom = Platform.select({ ios: insets.bottom + TabBarOverlap, android: TabBarOverlap, default: 0 }) + Spacing.md;

  const cardWidth = width - Spacing.lg * 2 - 24; // leaves the next card peeking in
  const snap = cardWidth + CARD_GAP;

  // One place keeps map and cards in sync with the selection.
  useEffect(() => {
    if (!selected) return;
    mapRef.current?.focus(selected.location);
    const index = visible.indexOf(selected);
    if (index >= 0) listRef.current?.scrollToOffset({ offset: index * snap, animated: true });
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const onFilter = (f: TierFilter) => {
    setFilter(f);
    setSelectedId(null); // falls back to the top-priority issue of the new filter
  };

  const onCardsSettled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / snap);
    const issue = visible[Math.min(Math.max(index, 0), visible.length - 1)];
    if (issue && issue.id !== selected?.id) setSelectedId(issue.id);
  };

  const onLocate = async () => {
    const point = location ?? (await refreshLocation());
    if (point) mapRef.current?.focus(point);
  };

  const openIssue = (id: string) => router.push({ pathname: '/issue/[id]', params: { id } });

  return (
    <View style={styles.root}>
      <IssueMap
        ref={mapRef}
        issues={visible}
        selectedId={selected?.id ?? null}
        onSelect={setSelectedId}
        insets={{ top: top + headerH, bottom: bottom + bottomH }}
      />

      <View
        style={[styles.header, { top }]}
        pointerEvents="box-none"
        onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>
        <MapHeader counts={counts} filter={filter} onFilter={onFilter} />
      </View>

      <View
        style={[styles.bottom, { bottom }]}
        pointerEvents="box-none"
        onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}>
        <View style={styles.controls} pointerEvents="box-none">
          <Pressable
            onPress={onLocate}
            accessibilityRole="button"
            accessibilityLabel={tr.screens.map.locate}
            style={({ pressed }) => [styles.roundButton, Elevation.floating, pressed && styles.roundPressed]}>
            <Icon name="locate" size={18} />
          </Pressable>
        </View>

        {loading && !data ? (
          <Notice text={tr.screens.map.loading} />
        ) : error ? (
          <Notice text={tr.screens.map.error} actionLabel={tr.common.retry} onAction={reload} />
        ) : visible.length === 0 ? (
          <Notice text={tr.screens.map.empty} />
        ) : (
          <FlatList
            ref={listRef}
            data={visible}
            keyExtractor={(i) => i.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={snap}
            decelerationRate="fast"
            contentContainerStyle={styles.cards}
            ItemSeparatorComponent={CardGap}
            onMomentumScrollEnd={onCardsSettled}
            getItemLayout={(_, index) => ({ length: snap, offset: snap * index, index })}
            renderItem={({ item }) => (
              <IssueCard
                issue={item}
                width={cardWidth}
                userLocation={location}
                onPress={() => setSelectedId(item.id)}
                onOpen={() => openIssue(item.id)}
              />
            )}
          />
        )}
      </View>
    </View>
  );
}

function CardGap() {
  return <View style={{ width: CARD_GAP }} />;
}

function Notice({ text, actionLabel, onAction }: { text: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={[styles.notice, Elevation.floating]}>
      <AppText variant="small" muted style={styles.noticeText}>
        {text}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" style={styles.noticeAction}>
          <Icon name="retry" size={14} />
          <AppText variant="smallStrong">{actionLabel}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surfaceMuted },
  header: { position: 'absolute', left: Spacing.lg, right: Spacing.lg },
  bottom: { position: 'absolute', left: 0, right: 0, gap: Spacing.md },
  controls: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: Spacing.lg },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundPressed: { backgroundColor: Colors.surfaceMuted },
  cards: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xs },
  notice: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  noticeText: { flex: 1 },
  noticeAction: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
});
