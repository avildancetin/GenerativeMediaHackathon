import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { Colors, Space } from '@/constants/theme';

import { AppText } from './app-text';

export type StepState = 'done' | 'current' | 'todo';

const DASHES = 4;

/**
 * Signature element: steps strung on a road centre line. Travelled stretches are solid paint, the
 * road ahead is dashed. With `fillMs`, the stretch after the current step paints itself dash by dash
 * (cut straight to filled when Reduce Motion is on). Used for analysis progress and issue status.
 */
export function LaneSteps({ steps, accent = Colors.ink, fillMs }: { steps: { label: string; detail?: string; state: StepState }[]; accent?: string; fillMs?: number }) {
  const currentIndex = steps.findIndex((s) => s.state === 'current');
  const [painted, setPainted] = useState(0);

  useEffect(() => {
    setPainted(0);
    if (!fillMs || currentIndex < 0) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) return setPainted(DASHES);
        timer = setInterval(() => setPainted((p) => Math.min(p + 1, DASHES)), fillMs / DASHES);
      });
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [currentIndex, fillMs]);

  return (
    <View>
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const travelled = !last && steps[i + 1].state !== 'todo';
        const filling = step.state === 'current' && !!fillMs;
        return (
          <View key={step.label} style={styles.step}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.node,
                  step.state === 'todo' ? styles.nodeTodo : step.state === 'current' ? { backgroundColor: Colors.ground, borderColor: accent } : { backgroundColor: accent, borderColor: accent },
                ]}
              />
              {!last ? (
                travelled ? (
                  <View style={[styles.solid, { backgroundColor: accent }]} />
                ) : (
                  <View style={styles.dashes}>
                    {Array.from({ length: DASHES }).map((_, d) => (
                      <View key={d} style={[styles.dash, { backgroundColor: filling && d < painted ? accent : Colors.road }]} />
                    ))}
                  </View>
                )
              ) : null}
            </View>
            <View style={styles.text}>
              <AppText variant={step.state === 'todo' ? 'body' : 'bodyMedium'} color={step.state === 'todo' ? Colors.muted : Colors.ink}>
                {step.label}
              </AppText>
              {step.detail ? (
                <AppText variant="meta" muted>
                  {step.detail}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const NODE = 12;
const STRETCH = 56;

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: Space[2] },
  rail: { width: NODE, alignItems: 'center' },
  node: { width: NODE, height: NODE, borderRadius: 3, borderWidth: 2, marginTop: 5 },
  nodeTodo: { backgroundColor: Colors.ground, borderColor: Colors.road },
  // Solid and dashed stretches share one length so the lane never jumps as it fills.
  solid: { width: 4, height: STRETCH, marginVertical: 4, borderRadius: 2 },
  dashes: { height: STRETCH, justifyContent: 'space-evenly', marginVertical: 4 },
  dash: { width: 4, height: 11, borderRadius: 2 },
  text: { flex: 1, gap: 2 },
});
