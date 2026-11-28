import { StyleSheet, View } from 'react-native';

import type { IssueStatus } from '@/api/types';
import { Colors, StatusColors } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';

/** Status as a coloured dot plus its word. `rejected` covers reports that never became an issue. */
export function StatusLabel({ status }: { status: IssueStatus | 'rejected' }) {
  const color = status === 'rejected' ? Colors.red : StatusColors[status];
  const label = status === 'rejected' ? tr.reports.rejected : tr.status[status];
  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <AppText variant="meta" color={status === 'open' ? Colors.muted : color}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
