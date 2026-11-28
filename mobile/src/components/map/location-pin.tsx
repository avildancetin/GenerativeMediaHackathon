import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

/** The report location marker: a cobalt disc with a white ring. */
export function Pin() {
  return (
    <View style={styles.pin}>
      <View style={styles.core} />
    </View>
  );
}

const styles = StyleSheet.create({
  pin: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.action, borderWidth: 3, borderColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  core: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.surface },
});
