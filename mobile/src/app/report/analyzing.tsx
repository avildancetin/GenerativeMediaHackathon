import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { LaneSteps } from '@/components/lane-steps';
import { PillButton } from '@/components/pill-button';
import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { rememberReport } from '@/lib/my-reports';
import { reportSession } from '@/lib/report-session';
import { getReporterId } from '@/lib/reporter-id';

const STEP_MS = 650;

/**
 * İnceleniyor: the request is synchronous, so the four stages advance on a timer while it runs,
 * and the last one completes only when the answer is in.
 */
export default function AnalyzingScreen() {
  const insets = useSafeAreaInsets();
  const draft = reportSession.draft();
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const done = useRef(false);

  useEffect(() => {
    if (!draft) {
      router.replace('/report');
      return;
    }
    let cancelled = false;
    done.current = false;
    setFailed(false);
    setStep(0);

    const timer = setInterval(() => setStep((s) => (done.current ? s : Math.min(s + 1, 3))), STEP_MS);
    const started = Date.now();

    (async () => {
      try {
        const req = reportSession.toRequest(await getReporterId());
        if (!req) return;
        const res = await api.submitReport(req);
        // Let the lane reach its last stage so the answer never feels skipped.
        const minimum = STEP_MS * 3.5 - (Date.now() - started);
        if (minimum > 0) await new Promise((r) => setTimeout(r, minimum));
        if (cancelled) return;
        done.current = true;
        setStep(4);
        reportSession.setResult(res);
        await rememberReport(res.report.id);
        setTimeout(() => !cancelled && router.replace('/report/result'), 350);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        clearInterval(timer);
      }
    })();

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={[styles.root, { paddingTop: insets.top + Space[4], paddingBottom: insets.bottom + Space[2] }]}>
      {draft ? <Image source={draft.photoUri} style={styles.photo} contentFit="cover" /> : <View style={styles.photo} />}

      <View style={styles.text}>
        <AppText variant="display">{tr.analyzing.title}</AppText>
        <AppText variant="body" muted>
          {failed ? tr.analyzing.failed : tr.analyzing.body}
        </AppText>
      </View>

      <LaneSteps
        fillMs={STEP_MS}
        steps={tr.analyzing.stages.map((label, i) => ({
          label,
          state: i < step ? 'done' : i === step && !failed ? 'current' : 'todo',
        }))}
      />

      {failed ? (
        <View style={styles.actions}>
          <PillButton label={tr.analyzing.retry} icon="retry" variant="action" onPress={() => setAttempt((a) => a + 1)} />
          <PillButton label={tr.analyzing.back} variant="quiet" onPress={() => router.back()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground, paddingHorizontal: Gutter, gap: Space[4] },
  photo: { width: 112, height: 112, borderRadius: Radius.panel, backgroundColor: Colors.sunken },
  text: { gap: Space[1] },
  actions: { marginTop: 'auto', gap: Space[1.5] },
});
