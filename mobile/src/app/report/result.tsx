import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SeverityDashes } from '@/components/severity-dashes';
import { Colors, Gutter, Radius, Space, Type } from '@/constants/theme';
import { categoryLabel, tr } from '@/i18n/tr';
import { trackingNumber } from '@/lib/format';
import { exitReportFlow, reportSession } from '@/lib/report-session';

/** Bildirim sonucu: the verdict, a ticket for the report, and what to do next. */
export default function ResultScreen() {
  const insets = useSafeAreaInsets();
  const res = reportSession.result();

  const close = () => exitReportFlow();

  if (!res) {
    return (
      <View style={[styles.root, styles.center]}>
        <PillButton label={tr.result.done} onPress={close} />
      </View>
    );
  }

  const { verdict, report, issue, pointsEarned } = res;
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

  const follow = () => {
    if (!issue) return close();
    exitReportFlow();
    router.push({ pathname: '/issue/[id]', params: { id: issue.id } });
  };

  const retake = () => router.replace({ pathname: '/report', params: { camera: '1' } });

  return (
    <View style={[styles.root, { paddingTop: insets.top + Space[2] }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.markRow}>
          <View style={[styles.mark, { backgroundColor: rejected ? Colors.red : Colors.ink }]}>
            <Icon name={rejected ? 'close' : 'check'} size={26} color={Colors.onInk} />
          </View>
          {!rejected && pointsEarned > 0 ? (
            <View style={styles.points}>
              <AppText variant="label">{tr.result.points(pointsEarned)}</AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.text}>
          <AppText variant="display">{title}</AppText>
          <AppText variant="body" muted>
            {body}
          </AppText>
        </View>

        {rejected ? (
          <Image source={report.photoUrl} style={styles.rejectedPhoto} contentFit="cover" />
        ) : (
          <View style={styles.ticket}>
            <View style={styles.ticketHead}>
              <Image source={report.photoUrl} style={styles.thumb} contentFit="cover" />
              <View style={styles.ticketTitle}>
                <AppText variant="headline">{categoryLabel(issue?.category ?? a.category)}</AppText>
                <AppText variant="sub" muted numberOfLines={2}>
                  {a.description}
                </AppText>
              </View>
            </View>

            <View style={styles.perforation}>
              {Array.from({ length: 22 }).map((_, i) => (
                <View key={i} style={styles.perfDash} />
              ))}
            </View>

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

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space[2] }]}>
        {rejected ? (
          <>
            <PillButton label={tr.result.retake} icon="camera" variant="signal" onPress={retake} />
            <PillButton label={tr.result.cancel} variant="quiet" onPress={close} />
          </>
        ) : (
          <>
            <PillButton label={tr.result.follow} variant="ink" onPress={follow} />
            <PillButton label={tr.result.done} variant="quiet" onPress={close} />
          </>
        )}
      </View>
    </View>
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
  markRow: { flexDirection: 'row', alignItems: 'center', gap: Space[1.5] },
  points: { minHeight: 40, paddingHorizontal: Space[2], borderRadius: Radius.pill, backgroundColor: Colors.surface, justifyContent: 'center' },
  trackingValue: { alignItems: 'flex-end', gap: 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  mark: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  text: { gap: Space[1] },
  rejectedPhoto: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.hero, backgroundColor: Colors.sunken, opacity: 0.85 },
  ticket: { backgroundColor: Colors.surface, borderRadius: Radius.panel, paddingHorizontal: Space[2.5], paddingTop: Space[1], paddingBottom: Space[0.5] },
  ticketHead: { flexDirection: 'row', gap: Space[2], alignItems: 'center', paddingVertical: Space[1.5] },
  thumb: { width: 64, height: 64, borderRadius: Radius.tile, backgroundColor: Colors.sunken },
  ticketTitle: { flex: 1, gap: 2 },
  perforation: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: Space[1] },
  perfDash: { width: 6, height: 2, borderRadius: 1, backgroundColor: Colors.hairline },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  inline: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  footer: { paddingHorizontal: Gutter, paddingTop: Space[1.5], gap: Space[1] },
});
