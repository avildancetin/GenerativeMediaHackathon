import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  PanResponder,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { GeoPoint, Issue } from '@/api/types';
import { AppText } from '@/components/app-text';
import { IssueThumb } from '@/components/issue-thumb';
import { JoinAction } from '@/components/join-action';
import { PillButton } from '@/components/pill-button';
import { ProcessTracker } from '@/components/process-tracker';
import { SeverityDashes } from '@/components/severity-dashes';
import { Colors, Gutter, Radius, Space, severityTier } from '@/constants/theme';
import { useJoinIssue } from '@/hooks/use-join-issue';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance } from '@/lib/format';

/** Content height until the first page has measured itself. */
const CONTENT_GUESS = 330;
/** Grabber zone above the pages. */
const GRABBER = 22;

type Props = {
  issues: Issue[];
  selectedId: string;
  userLocation: GeoPoint | null;
  /** Space at the bottom the content must stay clear of (tab bar and its camera button). */
  bottomSpace: number;
  /** Reports the sheet's height, so the map can keep the selected issue above it. */
  onHeight?(height: number): void;
  onChange(id: string): void;
  onDetails(id: string): void;
  onClose(): void;
};

/**
 * Bottom sheet for the issue a pin points at: rises from the bottom edge to the middle of the screen.
 * Swipe sideways for the next issue (the map follows), drag down to close.
 */
export function IssueSheet({ issues, selectedId, userLocation, bottomSpace, onHeight, onChange, onDetails, onClose }: Props) {
  const { width } = useWindowDimensions();
  // Fit the content: the actions sit just above the tab bar instead of floating mid-air.
  // One height for every page (the tallest measured), so paging never makes the sheet jump.
  const measured = useRef(new Map<string, number>());
  const [contentH, setContentH] = useState(CONTENT_GUESS);
  const onMeasure = (key: string, h: number) => {
    measured.current.set(key, h);
    const tallest = Math.max(...measured.current.values());
    setContentH((c) => (Math.abs(c - tallest) > 1 ? tallest : c));
  };
  const height = GRABBER + contentH + bottomSpace;
  useEffect(() => onHeight?.(height), [height, onHeight]);
  // Swiping past the last card wraps to the first: the list carries a copy of the first card at its end.
  const pages = issues.length > 1 ? [...issues, issues[0]] : issues;
  const listRef = useRef<FlatList<Issue>>(null);
  const y = useRef(new Animated.Value(height)).current;
  const index = Math.max(0, issues.findIndex((i) => i.id === selectedId));

  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [y]);

  // Only the citizen's own swipes change the selection. Programmatic scrolls (opening on a pin, a
  // pin tapped while open) also end in a "settled" event and used to reset it to the first issue.
  const dragging = useRef(false);
  const shownIndex = useRef(index);
  const pinned = useRef(false);
  useEffect(() => {
    if (shownIndex.current === index) return;
    shownIndex.current = index;
    listRef.current?.scrollToOffset({ offset: index * width, animated: true });
  }, [index, width]);

  const close = () =>
    Animated.timing(y, { toValue: height, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(onClose);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 0.8) close();
        else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      },
    }),
  ).current;

  const onSettled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!dragging.current) return;
    dragging.current = false;
    let i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i >= issues.length) {
      // Landed on the copy of the first card: jump to the real one without animation.
      i = 0;
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
    shownIndex.current = i;
    const issue = issues[Math.min(Math.max(i, 0), issues.length - 1)];
    if (issue && issue.id !== selectedId) onChange(issue.id);
  };

  return (
    <Animated.View style={[styles.sheet, { height, paddingBottom: bottomSpace, transform: [{ translateY: y }] }]} {...pan.panHandlers}>
      <View style={styles.grabberZone}>
        <View style={styles.grabber} />
      </View>
      <FlatList
        ref={listRef}
        data={pages}
        keyExtractor={(i, n) => (n === issues.length ? `${i.id}:wrap` : i.id)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={index}
        contentOffset={{ x: index * width, y: 0 }}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        // initialScrollIndex can apply before the content is wide enough and clamp to 0 (seen on web):
        // pin the opening page once the content can hold it.
        onContentSizeChange={(w) => {
          if (pinned.current || w < (shownIndex.current + 1) * width) return;
          pinned.current = true;
          listRef.current?.scrollToOffset({ offset: shownIndex.current * width, animated: false });
        }}
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onMomentumScrollEnd={onSettled}
        renderItem={({ item, index: i }) => (
          <View style={{ width }}>
            <SheetPage
              issue={item}
              position={tr.sheet.position((i % issues.length) + 1, issues.length)}
              meta={[
                userLocation ? formatDistance(distanceMeters(userLocation, item.location)) : null,
                tr.common.reports(item.reportCount),
                formatAge(item.createdAt),
              ]
                .filter(Boolean)
                .join(' · ')}
              onDetails={() => onDetails(item.id)}
              onMeasure={(h) => onMeasure(item.id, h)}
            />
          </View>
        )}
      />
    </Animated.View>
  );
}

function SheetPage({
  issue,
  position,
  meta,
  onDetails,
  onMeasure,
}: {
  issue: Issue;
  position: string;
  meta: string;
  onDetails(): void;
  onMeasure(height: number): void;
}) {
  // Resolved for every page (not only the one on screen) so the actions are already in place while
  // a neighbouring card slides in.
  const { state, join } = useJoinIssue(issue);
  const actionable = issue.status === 'open' || issue.status === 'in_progress';

  return (
    <View style={styles.page} onLayout={(e) => onMeasure(Math.ceil(e.nativeEvent.layout.height))}>
      <View style={styles.head}>
        <IssueThumb category={issue.category} photoUrl={issue.coverPhotoUrl || undefined} size={64} />
        <View style={styles.headText}>
          <View style={styles.titleRow}>
            <AppText variant="headline" numberOfLines={1} style={styles.title}>
              {categoryLabel(issue.category)}
            </AppText>
            <AppText variant="meta" muted>
              {position}
            </AppText>
          </View>
          <AppText variant="meta" muted numberOfLines={1}>
            {meta}
          </AppText>
          <View style={styles.severity}>
            <SeverityDashes severity={issue.severity} />
            <AppText variant="meta" color={severityTier(issue.severity) === 'high' ? Colors.red : Colors.ink}>
              {tr.severity[issue.severity]}
            </AppText>
          </View>
        </View>
      </View>

      <AppText variant="sub" muted numberOfLines={2}>
        {issue.description}
      </AppText>

      <ProcessTracker issue={issue} compact />

      <View style={styles.actions}>
        {actionable ? (
          <View style={styles.primary}>
            {/* Same footprint while the join state loads, so "Ayrıntılar" never jumps. */}
            {state === 'unknown' ? <View style={styles.joinPlaceholder} /> : <JoinAction state={state} onJoin={join} size="small" />}
          </View>
        ) : null}
        <PillButton label={tr.sheet.details} variant={actionable ? 'quiet' : 'ink'} size="small" onPress={onDetails} style={actionable ? undefined : styles.primary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.hero,
    borderTopRightRadius: Radius.hero,
    boxShadow: '0 -8px 32px rgba(20, 20, 20, 0.12)',
  },
  grabberZone: { height: GRABBER, alignItems: 'center', justifyContent: 'center' },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.hairline },
  page: { paddingHorizontal: Gutter, paddingTop: Space[1], gap: Space[2] },
  head: { flexDirection: 'row', gap: Space[1.5] },
  headText: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: Space[1] },
  title: { flex: 1 },
  severity: { flexDirection: 'row', alignItems: 'center', gap: Space[1], marginTop: 2 },
  actions: { flexDirection: 'row', gap: Space[1], marginTop: Space[0.5] },
  primary: { flex: 1 },
  joinPlaceholder: { height: 44 },
});
