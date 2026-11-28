import { StyleSheet, View } from 'react-native';

import type { Severity } from '@/api/types';
import { Colors, severityTier } from '@/constants/theme';
import { tr } from '@/i18n/tr';

/**
 * Signature element: severity as five road-marking dashes. Filled dashes are ink, or red when the
 * issue is serious (4–5). Always readable without colour: the count of filled dashes is the value.
 */
export function SeverityDashes({ severity, size = 'small' }: { severity: Severity; size?: 'small' | 'large' }) {
  const fill = severityTier(severity) === 'high' ? Colors.red : Colors.ink;
  const dash = size === 'large' ? styles.dashLarge : styles.dash;
  return (
    <View
      style={[styles.row, size === 'large' && styles.rowLarge]}
      accessible
      accessibilityLabel={tr.severityA11y(severity)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={[dash, { backgroundColor: n <= severity ? fill : Colors.sunken }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 3 },
  rowLarge: { gap: 5 },
  dash: { width: 9, height: 4, borderRadius: 2 },
  dashLarge: { width: 22, height: 6, borderRadius: 3 },
});
