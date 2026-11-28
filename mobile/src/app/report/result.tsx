import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SeverityDashes } from '@/components/severity-dashes';
import { Colors, Gutter, Radius, Space, Type } from '@/constants/theme';
import { categoryLabel, tr } from '@/i18n/tr';
import { trackingNumber } from '@/lib/format';
import { registerForPush } from '@/lib/push';
import { exitReportFlow, reportSession } from '@/lib/report-session';

/** Bildirim sonucu: the verdict, a ticket for the report, and what to do next. */
export default function ResultScreen() {
  const insets = useSafeAreaInsets();
  const res = reportSession.result();

  const close = () => exitReportFlow();

  // First accepted report: the moment it makes sense to ask "notify me when this changes".
  useEffect(() => {
    if (res && res.verdict !== 'rejected') void registerForPush({ ask: true });
  }, [res]);

  if (!res) {
    return (
      <View style={[styles.root, styles.center]}>
        <PillButton label={tr.result.done} onPress={close} />
      </View>
    );
  }

  const { verdict, report, issue } = res;
  // The public photo is published only after the privacy checks (seconds later); meanwhile show the
  // photo the citizen just took, which never leaves this phone in that form.
  const photo = report.photoUrl || reportSession.draft()?.photoUri;
  const rejected = verdict === 'rejected';
  const a = report.analysis;

  const title = rejected ? tr.result.rejected.title : verdict === 'merged' ? tr.result.merged.title : tr.result.accepted.title;
  const body = rejected
    ? a.rejectReason
      ? tr.rejectReason[a.rejectReason]
      : tr.rejectReason.low_confidence
    : verdict === 'merged' && issue
      ? tr.result.merged.body(Math.max(1, issue.reportCount - 1))
      : tr.result.accepted.body;

  const openIssue = () => {
    if (!issue) return close();
    exitReportFlow();
    router.push({ pathname: '/issue/[id]', params: { id: issue.id } });
  };

  const retake = () => router.replace('/report/camera');
  const badge = rejected ? tr.result.badge.rejected : verdict === 'merged' ? tr.result.badge.merged : tr.result.badge.accepted;

  return (
    <View style={[styles.root, { paddingTop: insets.top + Space[2] }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.photoWrap}>
          <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
          <Glass style={styles.badge}>
            <View style={[styles.badgeMark, { backgroundColor: rejected ? Colors.red : Colors.action }]}>
              <Icon name={rejected ? 'close' : 'check'} size={12} color={Colors.onAction} />
            </View>
            <AppText variant="label">{badge}</AppText>
          </Glass>
        </View>

        <View style={styles.text}>
          <AppText variant="display">{title}</AppText>
          <AppText variant="body" muted>
            {body}
          </AppText>
        </View>

        {rejected ? null : (
          <View>
            <Row label={tr.result.category}>
              <AppText variant="bodyMedium">{categoryLabel(issue?.category ?? a.category)}</AppText>
            </Row>
            <Row label={tr.result.severity}>
              <View style={styles.inline}>
                <SeverityDashes severity={a.severity} />
                <AppText variant="bodyMedium">{tr.severity[a.severity]}</AppText>
              </View>
            </Row>
            <Row label={tr.result.tracking} last>
              <View style={styles.trackingValue}>
                <AppText style={[Type.figure, styles.tabular]}>{trackingNumber(report.id)}</AppText>
                <AppText variant="meta" muted>
                  {tr.result.analysedIn(report.pipeline.totalMs)}
                </AppText>
              </View>
            </Row>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space[1] }]}>
        {rejected ? (
          <>
            <PillButton label={tr.result.retake} icon="camera" variant="action" onPress={retake} />
            <TextLink label={tr.result.cancel} onPress={close} />
          </>
        ) : (
          <>
            <PillButton label={tr.result.done} variant="ink" onPress={close} />
            <TextLink label={tr.result.openIssue} onPress={openIssue} />
          </>
        )}
      </View>
    </View>
  );
}

function TextLink({ label, onPress }: { label: string; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={styles.link}>
      <AppText variant="label" color={Colors.muted}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Row({ label, children, last }: { label: string; children: React.ReactNode; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <AppText variant="sub" muted>
        {label}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: Gutter, paddingBottom: Space[4], gap: Space[3] },
  photoWrap: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.hero, overflow: 'hidden', backgroundColor: Colors.sunken },
  badge: { position: 'absolute', top: Space[1.5], left: Space[1.5], flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 40, paddingHorizontal: Space[1.5], borderRadius: Radius.pill, overflow: 'hidden' },
  badgeMark: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  text: { gap: Space[1] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 56 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  inline: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  trackingValue: { alignItems: 'flex-end', gap: 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  footer: { paddingHorizontal: Gutter, paddingTop: Space[1.5], gap: Space[0.5], alignItems: 'stretch' },
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: Space[2] },
});
