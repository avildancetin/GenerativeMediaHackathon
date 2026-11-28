import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

/** One open issue on a small, non-interactive map: white ring, red when serious. */
export function IssueDot({ high }: { high: boolean }) {
  return (
    <View style={styles.ring}>
      <View style={[styles.dot, { backgroundColor: high ? Colors.red : Colors.ink }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { width: 20, height: 20, borderRadius: 10, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 11, height: 11, borderRadius: 6 },
});
