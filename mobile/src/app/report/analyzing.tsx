import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ApiError } from '@/api';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { rememberReport } from '@/lib/my-reports';
import { reportSession } from '@/lib/report-session';
import { authStore, getActiveReporterId } from '@/lib/auth';
import { config } from '@/lib/config';

const STEP_MS = 650;

type Failure = { kind: 'auth' | 'name' | 'other'; message: string };

/**
 * What went wrong, in words the citizen can act on. 401: the stored session is not valid on this
 * backend (e.g. made in mock mode): drop it and offer sign-in. 403 without a name: the name step.
 * Other 4xx: the backend's own Turkish message. Anything else: the connection line.
 */
async function describeFailure(e: unknown): Promise<Failure> {
  if (e instanceof ApiError) {
    if (e.status === 401) {
      await authStore.signOut();
      return { kind: 'auth', message: tr.analyzing.sessionExpired };
    }
    if (e.status === 403 && !authStore.get()?.user.displayName.trim()) return { kind: 'name', message: tr.analyzing.nameMissing };
    // The backend answers in Turkish (e.g. 502 "the analysis could not run"): show its words.
    const own = e.message && !e.message.startsWith('HTTP') ? e.message : tr.analyzing.failed;
    console.warn(`[report] submit failed: HTTP ${e.status} ${e.message}`);
    return { kind: 'other', message: __DEV__ ? `${own} (HTTP ${e.status})` : own };
  }
  // No answer at all: wrong address, laptop and phone on different networks, or a timeout.
  console.warn('[report] submit failed:', e instanceof Error ? e.message : e, '→', config.apiUrl);
  return { kind: 'other', message: __DEV__ ? `${tr.analyzing.unreachable} (${config.apiUrl})` : tr.analyzing.failed };
}

/**
 * İnceleniyor: the request is synchronous, so the four stages advance on a timer while it runs,
 * and the last one completes only when the answer is in.
 */
export default function AnalyzingScreen() {
  const insets = useSafeAreaInsets();
  const draft = reportSession.draft();
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [attempt, setAttempt] = useState(0);
  const done = useRef(false);

  useEffect(() => {
    if (!draft) {
      router.replace('/report/camera');
      return;
    }
    let cancelled = false;
    done.current = false;
    setFailed(false);
    setFailure(null);
    setStep(0);

    const timer = setInterval(() => setStep((s) => (done.current ? s : Math.min(s + 1, 3))), STEP_MS);
    const started = Date.now();

    (async () => {
      try {
        const req = reportSession.toRequest(await getActiveReporterId());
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
      } catch (e) {
        if (cancelled) return;
        setFailure(await describeFailure(e));
        setFailed(true);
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
    <View style={[styles.root, { paddingTop: insets.top + Space[2], paddingBottom: insets.bottom + Space[2] }]}>
      <View style={styles.photoWrap}>
        {draft ? <Image source={draft.photoUri} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      </View>

      <View style={styles.text}>
        <AppText variant="display">{failed ? tr.analyzing.failedTitle : tr.analyzing.title}</AppText>
        <AppText variant="body" muted>
          {failed ? (failure?.message ?? tr.analyzing.failed) : tr.analyzing.body}
        </AppText>
      </View>

      <View>
        {tr.analyzing.stages.map((label, i) => {
          const state = i < step ? 'done' : i === step && !failed ? 'current' : 'todo';
          return (
            <View key={label} style={[styles.stage, i < 3 && styles.divider]}>
              <View style={styles.mark}>
                {state === 'done' ? (
                  <View style={styles.doneMark}>
                    <Icon name="check" size={12} color={Colors.onAction} />
                  </View>
                ) : state === 'current' ? (
                  <ActivityIndicator size="small" color={Colors.action} />
                ) : (
                  <View style={styles.todoMark} />
                )}
              </View>
              <AppText variant={state === 'todo' ? 'body' : 'bodyMedium'} color={state === 'todo' ? Colors.muted : Colors.ink}>
                {label}
              </AppText>
            </View>
          );
        })}
      </View>

      {failed ? (
        <View style={styles.actions}>
          {failure?.kind === 'auth' ? (
            <PillButton label={tr.analyzing.signIn} variant="ink" onPress={() => router.push('/auth')} />
          ) : failure?.kind === 'name' ? (
            <PillButton label={tr.analyzing.addName} variant="ink" onPress={() => router.push('/auth/name')} />
          ) : null}
          <PillButton label={tr.analyzing.retry} icon="retry" variant="action" onPress={() => setAttempt((a) => a + 1)} />
          <PillButton label={tr.analyzing.back} variant="quiet" onPress={() => router.back()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground, paddingHorizontal: Gutter, gap: Space[3] },
  photoWrap: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.hero, overflow: 'hidden', backgroundColor: Colors.sunken, justifyContent: 'flex-end' },
  text: { gap: Space[1] },
  stage: { flexDirection: 'row', alignItems: 'center', gap: Space[1.5], minHeight: 48 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  mark: { width: 24, alignItems: 'center' },
  doneMark: { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.action, alignItems: 'center', justifyContent: 'center' },
  todoMark: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: Colors.road },
  actions: { marginTop: 'auto', gap: Space[1.5] },
});
