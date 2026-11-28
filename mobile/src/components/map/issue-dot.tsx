import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

/** One open issue on a small map: white ring, red when serious. */
export function Dot({ high }: { high: boolean }) {
  return (
    <View style={styles.ring}>
      <View style={[styles.dot, { backgroundColor: high ? Colors.red : Colors.ink }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { width: 18, height: 18, borderRadius: 9, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
