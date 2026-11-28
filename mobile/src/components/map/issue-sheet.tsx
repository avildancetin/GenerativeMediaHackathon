import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Linking,
  PanResponder,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { GeoPoint, Issue } from '@/api/types';
import { AppText } from '@/components/app-text';
import { IssueThumb } from '@/components/issue-thumb';
import { PillButton } from '@/components/pill-button';
import { SeverityDashes } from '@/components/severity-dashes';
import { StatusLabel } from '@/components/status-label';
import { Colors, Float, Gutter, Radius, Space, severityTier } from '@/constants/theme';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance } from '@/lib/format';

export const SHEET_HEIGHT = 212;

type Props = {
  issues: Issue[];
  selectedId: string;
  userLocation: GeoPoint | null;
  bottom: number;
  onChange(id: string): void;
  onOpen(id: string): void;
  onClose(): void;
};

/**
 * The issue a pin points at, rising from the bottom. Swipe sideways for the next issue, swipe down
 * (or tap the empty map) to put it away.
 */
export function IssueSheet({ issues, selectedId, userLocation, bottom, onChange, onOpen, onClose }: Props) {
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<Issue>>(null);
  const y = useRef(new Animated.Value(SHEET_HEIGHT + bottom)).current;
  const index = Math.max(0, issues.findIndex((i) => i.id === selectedId));

  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [y]);

  // A pin tapped on the map while the sheet is open: page to it.
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: index * width, animated: true });
  }, [index, width]);

  const dismiss = () =>
    Animated.timing(y, { toValue: SHEET_HEIGHT + bottom, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(onClose);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 80 || g.vy > 0.8) dismiss();
        else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      },
    }),
  ).current;

  const onSettled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    const issue = issues[Math.min(Math.max(i, 0), issues.length - 1)];
    if (issue && issue.id !== selectedId) onChange(issue.id);
  };

  return (
    <Animated.View style={[styles.wrap, { bottom, transform: [{ translateY: y }] }]} {...pan.panHandlers}>
      <FlatList
        ref={listRef}
        data={issues}
        keyExtractor={(i) => i.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={index}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={onSettled}
        renderItem={({ item, index: i }) => (
          <View style={{ width, paddingHorizontal: Gutter }}>
            <SheetCard
              issue={item}
              position={`${i + 1} / ${issues.length}`}
              userLocation={userLocation}
              onOpen={() => onOpen(item.id)}
            />
          </View>
        )}
      />
    </Animated.View>
  );
}

function SheetCard({ issue, position, userLocation, onOpen }: { issue: Issue; position: string; userLocation: GeoPoint | null; onOpen(): void }) {
  const meta = [
    userLocation ? formatDistance(distanceMeters(userLocation, issue.location)) : null,
    tr.common.reports(issue.reportCount),
    formatAge(issue.createdAt),
  ]
    .filter(Boolean)
    .join(' · ');

  const directions = () => {
    const { lat, lng } = issue.location;
    const url = Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${lat},${lng}&dirflg=w` : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
    void Linking.openURL(url);
  };

  return (
    <View style={[styles.card, Float]}>
      <View style={styles.grabber} />
      <View style={styles.head}>
        <IssueThumb category={issue.category} photoUrl={issue.coverPhotoUrl || undefined} size={72} />
        <View style={styles.headText}>
          <View style={styles.titleRow}>
            <AppText variant="headline" numberOfLines={1} style={styles.title}>
              {categoryLabel(issue.category)}
            </AppText>
            <AppText variant="meta" muted>
              {position}
            </AppText>
          </View>
          <AppText variant="sub" muted numberOfLines={2}>
            {issue.description}
          </AppText>
        </View>
      </View>
      <View style={styles.facts}>
        <SeverityDashes severity={issue.severity} />
        <AppText variant="meta" color={severityTier(issue.severity) === 'high' ? Colors.red : Colors.ink}>
          {tr.severity[issue.severity]}
        </AppText>
        <AppText variant="meta" muted numberOfLines={1} style={styles.meta}>
          {meta}
        </AppText>
        <StatusLabel status={issue.status} />
      </View>
      <View style={styles.actions}>
        <PillButton label={tr.map.open} variant="ink" size="small" onPress={onOpen} style={styles.primary} />
        <PillButton label={tr.map.directions} icon="directions" variant="quiet" size="small" onPress={directions} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0 },
  card: { backgroundColor: Colors.surface, borderRadius: Radius.panel, padding: Space[2], paddingTop: Space[1], gap: Space[1.5], height: SHEET_HEIGHT },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: Colors.hairline, marginBottom: 2 },
  head: { flexDirection: 'row', gap: Space[1.5] },
  headText: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: Space[1] },
  title: { flex: 1 },
  facts: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  meta: { flex: 1 },
  actions: { flexDirection: 'row', gap: Space[1], marginTop: 'auto' },
  primary: { flex: 1 },
});
