import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api';
import { AppText } from '@/components/app-text';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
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

  const stageLabel = failed ? tr.analyzing.failedShort : tr.analyzing.stages[Math.min(step, 3)];

  return (
    <View style={[styles.root, { paddingTop: insets.top + Space[2], paddingBottom: insets.bottom + Space[2] }]}>
      <View style={styles.photoWrap}>
        {draft ? <Image source={draft.photoUri} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        {failed ? null : <ScanBand />}
        <Glass style={styles.status}>
          {failed ? <Icon name="close" size={14} color={Colors.red} /> : <ActivityIndicator size="small" color={Colors.ink} />}
          <AppText variant="label" numberOfLines={1}>
            {stageLabel}
          </AppText>
        </Glass>
      </View>

      <View style={styles.text}>
        <AppText variant="display">{failed ? tr.analyzing.failedTitle : tr.analyzing.title}</AppText>
        <AppText variant="body" muted>
          {failed ? tr.analyzing.failed : tr.analyzing.body}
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
          <PillButton label={tr.analyzing.retry} icon="retry" variant="action" onPress={() => setAttempt((a) => a + 1)} />
          <PillButton label={tr.analyzing.back} variant="quiet" onPress={() => router.back()} />
        </View>
      ) : null}
    </View>
  );
}

/** A soft emerald band sweeping down the photo while it is being analysed (still when Reduce Motion is on). */
function ScanBand() {
  const y = useRef(new Animated.Value(0)).current;
  const [h, setH] = useState(0);
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(Animated.timing(y, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
      loop.start();
    });
    return () => loop?.stop();
  }, [y]);
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setH(e.nativeEvent.layout.height)} pointerEvents="none">
      <Animated.View style={[styles.band, { transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-80, h] }) }] }]}>
        <LinearGradient colors={['rgba(15,123,84,0)', 'rgba(15,123,84,0.35)', 'rgba(255,255,255,0.9)']} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ground, paddingHorizontal: Gutter, gap: Space[3] },
  photoWrap: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.hero, overflow: 'hidden', backgroundColor: Colors.sunken, justifyContent: 'flex-end' },
  band: { position: 'absolute', left: 0, right: 0, height: 80 },
  status: { flexDirection: 'row', alignItems: 'center', gap: Space[1], alignSelf: 'flex-start', margin: Space[1.5], height: 40, paddingHorizontal: Space[1.5], borderRadius: Radius.pill, overflow: 'hidden' },
  text: { gap: Space[1] },
  stage: { flexDirection: 'row', alignItems: 'center', gap: Space[1.5], minHeight: 48 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  mark: { width: 24, alignItems: 'center' },
  doneMark: { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.action, alignItems: 'center', justifyContent: 'center' },
  todoMark: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: Colors.road },
  actions: { marginTop: 'auto', gap: Space[1.5] },
});
