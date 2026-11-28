import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Gutter, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { Glass } from './glass';

/**
 * Top row of every report step: the screen's own control on the left, and on the right a quiet
 * capsule that says where you are ("Adım 2 / 3 · Konum"). Text only, so it reads as a label.
 */
export function FlowHeader({ step, top, left }: { step: 1 | 2 | 3; /** Floats at this offset over an image or map; omitted, it sits in the page flow. */ top?: number; left: ReactNode }) {
  const floating = top !== undefined;
  return (
    <View style={floating ? [styles.floating, { top }] : styles.inline} pointerEvents="box-none">
      {left}
      {floating ? (
        <Glass solid style={styles.capsule}>
          <StepText step={step} />
        </Glass>
      ) : (
        <View style={[styles.capsule, styles.onPage]}>
          <StepText step={step} />
        </View>
      )}
    </View>
  );
}

function StepText({ step }: { step: 1 | 2 | 3 }) {
  const labels = tr.flow.steps;
  return (
    <AppText variant="label" color={Colors.muted} accessibilityLabel={tr.flow.a11y(step, labels.length, labels[step - 1])}>
      {tr.flow.label(step, labels.length, labels[step - 1])}
    </AppText>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', left: Gutter, right: Gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inline: { paddingHorizontal: Gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  capsule: { height: 44, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden', justifyContent: 'center' },
  onPage: { backgroundColor: Colors.sunken },
});
