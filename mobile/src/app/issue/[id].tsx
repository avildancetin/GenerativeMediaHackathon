import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Bone, SkeletonGroup } from '@/components/skeleton';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { JoinAction } from '@/components/join-action';
import { LocationPreview } from '@/components/map/location-preview';
import { ProcessTracker } from '@/components/process-tracker';
import { Section } from '@/components/section';
import { SeverityDashes } from '@/components/severity-dashes';
import { Colors, Fonts, Gutter, Radius, Space, StatusColors, severityTier } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useJoinIssue } from '@/hooks/use-join-issue';
import { usePlaceName } from '@/hooks/use-place-name';
import { useUserLocation } from '@/hooks/use-user-location';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance } from '@/lib/format';
import { useLiveRefresh } from '@/lib/live';

/** How far the page reaches up over the hero. */
const OVERLAP = 28;

/**
 * Sorun detayı: the photo (or, without one, the map of the spot) fills the top; the page slides up
 * over it with what it is, how serious, three plain numbers, where it stands and where it is. The
 * "Ben de gördüm" action stays at the bottom.
 */
export default function IssueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { location } = useUserLocation();
  const { data, error, reload } = useAsync(() => api.getIssue(id), [id]);
  useLiveRefresh(reload, (e) => e.type === 'issue.updated' && e.issue.id === id);
  const { state: joinState, join, added } = useJoinIssue(data?.issue ?? null);
  const place = usePlaceName(data?.issue.location ?? null);
  const scrollY = useRef(new Animated.Value(0)).current;

  // "Geri" and the status ride together at the top; once the hero has scrolled away, a ground-coloured
  // bar fades in behind them so they never sit on top of text.
  const barH = insets.top + Space[1] + 44 + Space[1];
  const topBar = (fadeFrom: number) => (
    <>
      <Animated.View
        pointerEvents="none"
        style={[styles.topFill, { height: barH, opacity: scrollY.interpolate({ inputRange: [fadeFrom - 40, fadeFrom], outputRange: [0, 1], extrapolate: 'clamp' }) }]}
      />
      <View style={[styles.topBar, { top: insets.top + Space[1] }]} pointerEvents="box-none">
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" hitSlop={6}>
          <Glass interactive style={styles.capsule}>
            <View style={styles.flip}>
              <Icon name="chevron" size={14} />
            </View>
            <AppText variant="label">{tr.common.back}</AppText>
          </Glass>
        </Pressable>
        {data ? (
          <Glass style={styles.capsule}>
            <View style={[styles.statusDot, { backgroundColor: StatusColors[data.issue.status] }]} />
            <AppText variant="label">{tr.status[data.issue.status]}</AppText>
          </Glass>
        ) : null}
      </View>
    </>
  );

  if (!data) {
    if (error) {
      return (
        <View style={[styles.root, styles.center]}>
          <AppText muted>{tr.common.errorGeneric}</AppText>
          {topBar(0)}
        </View>
      );
    }
    // The page's own shape while it loads: hero, title, severity, the three numbers, a section.
    return (
      <View style={styles.root}>
        <SkeletonGroup label={tr.common.loading}>
          <Bone width="100%" height={Math.round(width * 0.72) + insets.top} radius={0} />
          <View style={styles.skeletonPage}>
            <Bone width="62%" height={30} radius={8} />
            <Bone width="90%" height={14} />
            <Bone width={120} height={10} />
            <View style={styles.skeletonNumbers}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={styles.skeletonNumber}>
                  <Bone width={44} height={24} />
                  <Bone width="70%" height={11} />
                </View>
              ))}
            </View>
            <Bone width={110} height={18} />
            <Bone width="100%" height={4} radius={2} />
          </View>
        </SkeletonGroup>
        {topBar(0)}
      </View>
    );
  }

  const { issue } = data;
  const actionable = issue.status === 'open' || issue.status === 'in_progress';
  const showFooter = actionable && joinState !== 'unknown';
  const hasPhoto = !!issue.coverPhotoUrl;
  const heroH = Math.round(width * (hasPhoto ? 0.92 : 0.72)) + insets.top;
  const high = severityTier(issue.severity) === 'high';
  const where = [place?.primary, place?.secondary].filter(Boolean).join(', ');

  const numbers = [
    { label: tr.issue.reports, value: String(issue.reportCount + added) },
    { label: tr.issue.priority, value: String(issue.priorityScore) },
    location
      ? { label: tr.issue.distance, value: formatDistance(distanceMeters(location, issue.location)) }
      : { label: tr.issue.firstSeen, value: formatAge(issue.createdAt) },
  ];

  return (
    <View style={styles.root}>
      <Animated.ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + (showFooter ? 150 : Space[6]) }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}>
        <View style={[styles.hero, { height: heroH }]}>
          {hasPhoto ? (
            <Image source={issue.coverPhotoUrl} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
          ) : (
            <LocationPreview point={issue.location} zoom={17} />
          )}
        </View>

        <View style={styles.page}>
          <View style={styles.titleBlock}>
            <AppText variant="display">{categoryLabel(issue.category)}</AppText>
            <View style={styles.severity}>
              <SeverityDashes severity={issue.severity} size="large" />
              <AppText variant="label" color={high ? Colors.red : Colors.ink}>
                {tr.severity[issue.severity]}
              </AppText>
              <AppText variant="sub" muted>
                · {formatAge(issue.createdAt)}
              </AppText>
            </View>
            {issue.description ? (
              <AppText variant="body" muted style={styles.description}>
                {issue.description}
              </AppText>
            ) : null}
          </View>

          <View style={styles.numbers}>
            {numbers.map((n, i) => (
              <View key={n.label} style={[styles.number, i > 0 && styles.numberDivider]}>
                <AppText variant="display" style={styles.numberValue} numberOfLines={1}>
                  {n.value}
                </AppText>
                <AppText variant="meta" muted>
                  {n.label}
                </AppText>
              </View>
            ))}
          </View>

          <Section title={tr.issue.process}>
            <ProcessTracker issue={issue} />
          </Section>

          {hasPhoto ? (
            <Section title={tr.issue.where}>
              <View style={styles.mapTile}>
                <LocationPreview point={issue.location} />
              </View>
              {where ? (
                <AppText variant="sub" muted>
                  {where}
                </AppText>
              ) : null}
            </Section>
          ) : where ? (
            <View style={styles.whereRow}>
              <Icon name="location" size={15} color={Colors.muted} />
              <AppText variant="sub" muted>
                {where}
              </AppText>
            </View>
          ) : null}
        </View>
      </Animated.ScrollView>

      {topBar(heroH - OVERLAP - barH)}

      {showFooter ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + Space[2] }]}>
          <JoinAction state={joinState} onJoin={join} />
          {joinState === 'idle' || joinState === 'failed' ? (
            <AppText variant="meta" muted style={styles.hint}>
              {tr.issue.seenTooHint}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  center: { alignItems: 'center', justifyContent: 'center' },

  hero: { width: '100%', backgroundColor: Colors.sunken, overflow: 'hidden' },
  topFill: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: Colors.ground, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  topBar: { position: 'absolute', left: Gutter, right: Gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  capsule: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 44, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden' },
  flip: { transform: [{ rotate: '180deg' }] },

  page: {
    marginTop: -OVERLAP,
    backgroundColor: Colors.ground,
    borderTopLeftRadius: Radius.hero,
    borderTopRightRadius: Radius.hero,
    paddingHorizontal: Gutter,
    paddingTop: Space[3],
    gap: Space[4],
  },
  titleBlock: { gap: Space[1] },
  severity: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  description: { marginTop: Space[0.5] },

  numbers: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: Colors.hairline, paddingVertical: Space[2] },
  number: { flex: 1, gap: 2, paddingHorizontal: Space[1.5] },
  numberDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: Colors.hairline },
  numberValue: { fontFamily: Fonts.light, fontVariant: ['tabular-nums'] },

  mapTile: { width: '100%', aspectRatio: 16 / 9, borderRadius: Radius.tile, overflow: 'hidden', backgroundColor: Colors.sunken, marginBottom: Space[1] },
  whereRow: { flexDirection: 'row', alignItems: 'center', gap: Space[1], marginTop: -Space[2] },

  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Gutter,
    paddingTop: Space[1.5],
    gap: Space[1],
    backgroundColor: Colors.ground,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.hairline,
  },
  hint: { textAlign: 'center' },
  skeletonPage: { marginTop: -Radius.hero, borderTopLeftRadius: Radius.hero, borderTopRightRadius: Radius.hero, backgroundColor: Colors.ground, paddingHorizontal: Gutter, paddingTop: Space[4], gap: Space[2] },
  skeletonNumbers: { flexDirection: 'row', gap: Space[2], marginVertical: Space[1] },
  skeletonNumber: { flex: 1, gap: Space[1] },
});
