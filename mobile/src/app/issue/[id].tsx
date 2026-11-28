import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { CategoryIcon, Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { ProcessTracker } from '@/components/process-tracker';
import { Section } from '@/components/section';
import { SeverityDashes } from '@/components/severity-dashes';
import { Colors, Gutter, Radius, Space, severityTier } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useUserLocation } from '@/hooks/use-user-location';
import { categoryLabel, tr } from '@/i18n/tr';
import { distanceMeters, formatAge, formatDistance, formatShortDate } from '@/lib/format';
import { getConfirmedIssueIds, getMyReportIds, rememberConfirmation } from '@/lib/my-reports';
import { getReporterId } from '@/lib/reporter-id';

/** Sorun detayı: what it is, how serious, where it stands; the rest of the facts below. */
export default function IssueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { location } = useUserLocation();
  const { data, error } = useAsync(() => api.getIssue(id), [id]);
  // Has this device already reported or joined this issue? Unknown until loaded: no button flash.
  const involvement = useAsync(async () => ({ reports: await getMyReportIds(), joined: await getConfirmedIssueIds() }));
  const [joinState, setJoinState] = useState<'idle' | 'sending' | 'joined' | 'failed'>('idle');
  const [extraCount, setExtraCount] = useState(0);

  if (!data) {
    return (
      <View style={[styles.root, styles.center]}>
        <AppText muted>{error ? tr.common.errorGeneric : tr.common.loading}</AppText>
      </View>
    );
  }

  const { issue } = data;
  const reportedByMe = involvement.data ? issue.reportIds.some((r) => involvement.data!.reports.includes(r)) : null;
  const joined = joinState === 'joined' || !!involvement.data?.joined.includes(issue.id);
  const actionable = issue.status === 'open' || issue.status === 'in_progress';
  const showFooter = actionable && reportedByMe === false;

  const join = async () => {
    setJoinState('sending');
    try {
      await api.confirmIssue(issue.id, await getReporterId());
      await rememberConfirmation(issue.id);
      setExtraCount(1);
      setJoinState('joined');
    } catch {
      setJoinState('failed');
    }
  };

  const facts: [string, string][] = [
    [tr.issue.reports, tr.issue.reportsValue(issue.reportCount + extraCount)],
    [tr.issue.firstSeen, `${formatShortDate(issue.createdAt)} · ${formatAge(issue.createdAt)}`],
    [tr.issue.priority, tr.issue.priorityValue(issue.priorityScore)],
    ...(location ? [[tr.issue.distance, formatDistance(distanceMeters(location, issue.location))] as [string, string]] : []),
  ];

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + (showFooter ? 160 : 48) }]}>
        {issue.coverPhotoUrl ? (
          <Image source={issue.coverPhotoUrl} style={styles.hero} contentFit="cover" transition={200} />
        ) : (
          <View style={styles.heroTile}>
            <CategoryIcon category={issue.category} size={56} color={Colors.muted} />
          </View>
        )}

        <View style={styles.titleBlock}>
          <AppText variant="display">{categoryLabel(issue.category)}</AppText>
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

        <Section title={tr.issue.process}>
          <ProcessTracker issue={issue} />
        </Section>

        <Section title={tr.issue.details}>
          <View>
            {facts.map(([label, value], i) => (
              <View key={label} style={[styles.fact, i < facts.length - 1 && styles.divider]}>
                <AppText variant="sub" muted>
                  {label}
                </AppText>
                <AppText variant="bodyMedium">{value}</AppText>
              </View>
            ))}
          </View>
        </Section>
      </ScrollView>

      {showFooter ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + Space[2] }]}>
          {joined ? (
            <View style={styles.joined}>
              <View style={styles.check}>
                <Icon name="check" size={16} color={Colors.onAction} />
              </View>
              <View style={styles.joinedText}>
                <AppText variant="label">{tr.issue.joined}</AppText>
                <AppText variant="meta" muted>
                  {tr.issue.joinedHint}
                </AppText>
              </View>
            </View>
          ) : (
            <>
              <PillButton label={tr.issue.seenToo} icon="people" variant="action" onPress={join} disabled={joinState === 'sending'} />
              <AppText variant="meta" color={joinState === 'failed' ? Colors.red : Colors.muted} style={styles.hint}>
                {joinState === 'failed' ? tr.issue.joinFailed : tr.issue.seenTooHint}
              </AppText>
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: Gutter, gap: Space[4] },
  hero: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.hero, backgroundColor: Colors.sunken },
  heroTile: { width: '100%', aspectRatio: 16 / 9, borderRadius: Radius.hero, backgroundColor: Colors.sunken, alignItems: 'center', justifyContent: 'center' },
  titleBlock: { gap: Space[1] },
  severity: { flexDirection: 'row', alignItems: 'center', gap: Space[1], marginTop: Space[0.5] },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Gutter, paddingTop: Space[1.5], gap: Space[1], backgroundColor: Colors.ground },
  hint: { textAlign: 'center' },
  joined: { flexDirection: 'row', alignItems: 'center', gap: Space[1.5], minHeight: 56, paddingHorizontal: Space[2], borderRadius: Radius.pill, backgroundColor: Colors.actionSoft },
  check: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.action, alignItems: 'center', justifyContent: 'center' },
  joinedText: { flex: 1 },
});
