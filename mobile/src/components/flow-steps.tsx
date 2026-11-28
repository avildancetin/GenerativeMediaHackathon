import { StyleSheet, View } from 'react-native';

import { Colors, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';

/**
 * Where the citizen is in the report: three short lane dashes (photo, place, note) and the name of
 * the current step. Travelled dashes are solid, the current one emerald, the rest pale.
 */
export function FlowSteps({ step, onDark = false }: { step: 1 | 2 | 3; onDark?: boolean }) {
  const labels = tr.flow.steps;
  const ahead = onDark ? 'rgba(20,20,20,0.18)' : Colors.sunken;
  return (
    <View style={styles.row} accessible accessibilityLabel={tr.flow.a11y(step, labels.length, labels[step - 1])}>
      <View style={styles.dashes}>
        {labels.map((_, i) => (
          <View
            key={i}
            style={[styles.dash, { backgroundColor: i + 1 < step ? Colors.ink : i + 1 === step ? Colors.action : ahead }]}
          />
        ))}
      </View>
      <AppText variant="label">{labels[step - 1]}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Space[1.5] },
  dashes: { flexDirection: 'row', gap: 4 },
  dash: { width: 18, height: 4, borderRadius: 2 },
});
