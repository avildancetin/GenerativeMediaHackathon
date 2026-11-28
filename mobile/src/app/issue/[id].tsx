import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import type { IssueStatus } from '@/api/types';
import { AppText } from '@/components/app-text';
import { CategoryIcon } from '@/components/icon';
import { LaneSteps, type StepState } from '@/components/lane-steps';
import { PillButton } from '@/components/pill-button';
import { Section } from '@/components/section';
import { SeverityDashes } from '@/components/severity-dashes';
import { StatusLabel } from '@/components/status-label';
import { Colors, Gutter, Radius, Space, StatusColors, severityTier } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useUserLocation } from '@/hooks/use-user-location';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance, formatShortDate } from '@/lib/format';

/** How far along the 4-step status lane an issue is. */
function stepStates(status: IssueStatus): StepState[] {
  const reached = { open: 1, in_progress: 2, resolved: 4, dismissed: 1 }[status];
  return [0, 1, 2, 3].map((i) => (i < reached ? 'done' : i === reached ? 'current' : 'todo'));
}

/** Sorun detayı: one deduplicated issue, its status lane and the AI's reading of it. */
export default function IssueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { location } = useUserLocation();
  const { data, error } = useAsync(() => api.getIssue(id), [id]);

  if (!data) {
    return (
      <View style={[styles.root, styles.center]}>
        <AppText muted>{error ? tr.common.errorGeneric : tr.common.loading}</AppText>
      </View>
    );
  }

  const { issue, reports } = data;
  const firstAnalysis = reports.find((r) => r.analysis.isValid)?.analysis;
  const states = stepStates(issue.status);
  const facts: [string, string | ReactNode][] = [
    [tr.issue.status, <StatusLabel key="s" status={issue.status} />],
    [tr.issue.reports, tr.issue.reportsValue(issue.reportCount)],
    [tr.issue.firstSeen, `${formatShortDate(issue.createdAt)} · ${formatAge(issue.createdAt)}`],
    [tr.issue.priority, tr.issue.priorityValue(issue.priorityScore)],
    ...(location ? [[tr.issue.distance, formatDistance(distanceMeters(location, issue.location))] as [string, string]] : []),
  ];

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 120 }]}>
        {issue.coverPhotoUrl ? (
          <Image source={issue.coverPhotoUrl} style={styles.hero} contentFit="cover" transition={200} />
        ) : (
          <View style={styles.heroTile}>
            <CategoryIcon category={issue.category} size={56} color={Colors.muted} />
          </View>
        )}

        <View style={styles.titleBlock}>
          <AppText variant="title">{categoryLabel(issue.category)}</AppText>
          <AppText variant="body" muted>
            {issue.description}
          </AppText>
          <View style={styles.severity}>
            <SeverityDashes severity={issue.severity} size="large" />
            <AppText variant="label" color={severityTier(issue.severity) === 'high' ? Colors.red : Colors.ink}>
              {tr.severity[issue.severity]}
            </AppText>
            <AppText variant="sub" muted>
              {issue.severity}/5
            </AppText>
          </View>
        </View>

        <View>
          {facts.map(([label, value], i) => (
            <View key={label} style={[styles.fact, i < facts.length - 1 && styles.divider]}>
              <AppText variant="sub" muted>
                {label}
              </AppText>
              {typeof value === 'string' ? <AppText variant="bodyMedium">{value}</AppText> : value}
            </View>
          ))}
        </View>

        <Section title={tr.issue.timeline}>
          {issue.status === 'dismissed' ? (
            <AppText muted>{tr.issue.dismissed}</AppText>
          ) : (
            <LaneSteps
              accent={StatusColors[issue.status] === Colors.ink ? Colors.ink : StatusColors[issue.status]}
              steps={tr.issue.steps.map((label, i) => ({
                label,
                state: states[i],
                detail: i === 0 ? formatShortDate(issue.createdAt) : i === 3 && issue.resolvedAt ? formatShortDate(issue.resolvedAt) : undefined,
              }))}
            />
          )}
        </Section>

        {firstAnalysis ? (
          <Section title={tr.issue.aiNote}>
            <AppText variant="body">{firstAnalysis.severityRationale}</AppText>
            <AppText variant="meta" muted>
              {tr.issue.confidence(firstAnalysis.categoryConfidence)}
            </AppText>
          </Section>
        ) : null}

        {issue.fixPreviewUrl ? (
          <Section title={tr.issue.fixPreview}>
            <Image source={issue.fixPreviewUrl} style={styles.preview} contentFit="cover" />
            <AppText variant="meta" muted>
              {tr.issue.fixPreviewNote}
            </AppText>
          </Section>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space[2] }]}>
        <PillButton label={tr.issue.seenToo} icon="camera" variant="signal" onPress={() => router.push({ pathname: '/report', params: { camera: '1' } })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: Gutter, gap: Space[4] },
  hero: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.hero, backgroundColor: Colors.sunken },
  heroTile: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radius.hero,
    backgroundColor: Colors.sunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: { gap: Space[1] },
  severity: { flexDirection: 'row', alignItems: 'center', gap: Space[1], marginTop: Space[1] },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.panel },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Gutter,
    paddingTop: Space[1.5],
    backgroundColor: Colors.ground,
  },
});
