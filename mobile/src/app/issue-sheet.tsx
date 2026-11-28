import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  FlatList,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { Issue } from '@/api/types';
import { AppText } from '@/components/app-text';
import { IssueThumb } from '@/components/issue-thumb';
import { JoinAction } from '@/components/join-action';
import { PillButton } from '@/components/pill-button';
import { ProcessTracker } from '@/components/process-tracker';
import { SeverityDashes } from '@/components/severity-dashes';
import { Colors, Gutter, Space, severityTier } from '@/constants/theme';
import { useJoinIssue } from '@/hooks/use-join-issue';
import { useUserLocation } from '@/hooks/use-user-location';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance } from '@/lib/format';
import { mapSelection, useMapSelection } from '@/lib/map-selection';

/** Must match `sheetAllowedDetents` for `issue-sheet` in app/_layout.tsx. */
export const SHEET_DETENT = 0.5;

/**
 * The issue a map pin points at, in a native bottom sheet that rises to the middle of the screen
 * (presented from the root stack, see app/_layout.tsx). Swipe sideways for the next issue: the map
 * behind follows. Swipe the sheet down to close it.
 */
export default function IssueSheetScreen() {
  const { width, height } = useWindowDimensions();
  // A formSheet sizes to its content: `flex: 1` collapses to zero on iOS, so give it a real height.
  const sheetHeight = Math.round(height * SHEET_DETENT);
  const { location } = useUserLocation();
  const { issues, selectedId } = useMapSelection();
  const listRef = useRef<FlatList<Issue>>(null);
  const index = Math.max(0, issues.findIndex((i) => i.id === selectedId));

  // Closing the sheet clears the selection, so the map's selected pin returns to normal.
  useEffect(() => () => mapSelection.clear(), []);

  // A pin tapped on the map behind the sheet: page to it.
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: index * width, animated: true });
  }, [index, width]);

  const onSettled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    const issue = issues[Math.min(Math.max(i, 0), issues.length - 1)];
    if (issue) mapSelection.select(issue.id);
  };

  const openDetails = (id: string) => {
    router.back();
    router.push({ pathname: '/issue/[id]', params: { id } });
  };

  if (issues.length === 0) return <View style={[styles.root, { height: sheetHeight }]} />;

  return (
    <View style={[styles.root, { height: sheetHeight }]}>
      <FlatList
        style={{ height: sheetHeight }}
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
          <View style={{ width }}>
            <SheetPage
              issue={item}
              position={tr.sheet.position(i + 1, issues.length)}
              meta={[
                location ? formatDistance(distanceMeters(location, item.location)) : null,
                tr.common.reports(item.reportCount),
                formatAge(item.createdAt),
              ]
                .filter(Boolean)
                .join(' · ')}
              active={item.id === selectedId}
              onDetails={() => openDetails(item.id)}
            />
          </View>
        )}
      />
    </View>
  );
}

function SheetPage({ issue, position, meta, active, onDetails }: { issue: Issue; position: string; meta: string; active: boolean; onDetails(): void }) {
  // Join state is only resolved for the page on screen.
  const { state, join } = useJoinIssue(active ? issue : null);
  const actionable = issue.status === 'open' || issue.status === 'in_progress';

  return (
    <View style={styles.page}>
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
        {actionable && active ? (
          <View style={styles.primary}>
            <JoinAction state={state} onJoin={join} size="small" />
          </View>
        ) : null}
        <PillButton label={tr.sheet.details} variant={actionable ? 'quiet' : 'ink'} size="small" onPress={onDetails} style={actionable ? undefined : styles.primary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: Colors.surface },
  page: { paddingHorizontal: Gutter, paddingTop: Space[3], gap: Space[2] },
  head: { flexDirection: 'row', gap: Space[1.5] },
  headText: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: Space[1] },
  title: { flex: 1 },
  severity: { flexDirection: 'row', alignItems: 'center', gap: Space[1], marginTop: 2 },
  actions: { flexDirection: 'row', gap: Space[1], marginTop: Space[0.5] },
  primary: { flex: 1 },
});
