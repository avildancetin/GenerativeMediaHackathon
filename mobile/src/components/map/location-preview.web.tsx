import { StyleSheet, View } from 'react-native';

import type { GeoPoint } from '@/api/types';
import { Colors } from '@/constants/theme';

import { Pin } from './location-pin';

/** Browser stand-in: plain surface with the pin centred. Real map on iOS/Android. */
export function LocationPreview(_: { point: GeoPoint; zoom?: number }) {
  return (
    <View style={styles.surface}>
      <Pin />
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: Colors.sunken, alignItems: 'center', justifyContent: 'center' },
});
