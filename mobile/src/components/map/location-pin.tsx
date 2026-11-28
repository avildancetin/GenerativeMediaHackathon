import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

/** The report location marker: a yellow disc with an ink ring. */
export function Pin() {
  return (
    <View style={styles.pin}>
      <View style={styles.core} />
    </View>
  );
}

const styles = StyleSheet.create({
  pin: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.action, borderWidth: 3, borderColor: Colors.surface, boxShadow: '0 1px 4px rgba(20,20,20,0.25)', alignItems: 'center', justifyContent: 'center' },
  core: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.surface },
});
