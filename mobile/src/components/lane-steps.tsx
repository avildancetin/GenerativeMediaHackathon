import { StyleSheet, View } from 'react-native';

import { Colors, Space } from '@/constants/theme';

import { AppText } from './app-text';

export type StepState = 'done' | 'current' | 'todo';

/**
 * Signature element: steps strung on a road centre line. Finished stretches are a solid line,
 * the road ahead is dashed. Used for the analysis progress and for an issue's status.
 */
export function LaneSteps({ steps, accent = Colors.ink }: { steps: { label: string; detail?: string; state: StepState }[]; accent?: string }) {
  return (
    <View>
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const nextReached = !last && steps[i + 1].state !== 'todo';
        return (
          <View key={step.label} style={styles.step}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.node,
                  step.state === 'done' && { backgroundColor: accent, borderColor: accent },
                  step.state === 'current' && { borderColor: accent },
                ]}>
                {step.state === 'current' ? <View style={[styles.core, { backgroundColor: accent }]} /> : null}
              </View>
              {!last ? (
                nextReached ? (
                  <View style={[styles.solid, { backgroundColor: accent }]} />
                ) : (
                  <View style={styles.dashes}>
                    {[0, 1, 2, 3].map((d) => (
                      <View key={d} style={styles.dash} />
                    ))}
                  </View>
                )
              ) : null}
            </View>
            <View style={[styles.text, !last && styles.textGap]}>
              <AppText variant={step.state === 'todo' ? 'body' : 'bodyMedium'} color={step.state === 'todo' ? Colors.faint : Colors.ink}>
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

const NODE = 16;

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: Space[2] },
  rail: { width: NODE, alignItems: 'center' },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 2,
    borderColor: Colors.hairline,
    backgroundColor: Colors.ground,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },
  core: { width: 6, height: 6, borderRadius: 3 },
  solid: { width: 2, flex: 1, marginVertical: 4, borderRadius: 1 },
  dashes: { flex: 1, justifyContent: 'space-evenly', marginVertical: 4 },
  dash: { width: 2, height: 5, borderRadius: 1, backgroundColor: Colors.hairline },
  text: { flex: 1, gap: 2 },
  textGap: { paddingBottom: Space[3] },
});
