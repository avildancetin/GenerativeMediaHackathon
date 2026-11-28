import { useEffect, useImperativeHandle } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

import type { PinMapProps } from './pin-map';

export type { PinMapHandle, PinMapProps } from './pin-map';

/** Browser stand-in: a plain street grid that cannot be dragged; the pin stays on the GPS point. */
export function PinMap({ ref, initial, onSettle }: PinMapProps) {
  useImperativeHandle(ref, () => ({ recenter() {} }));
  useEffect(() => {
    onSettle(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={styles.surface}>
      <View style={[styles.road, styles.h, { top: '38%' }]} />
      <View style={[styles.road, styles.h, { top: '64%' }]} />
      <View style={[styles.road, styles.v, { left: '30%' }]} />
      <View style={[styles.road, styles.v, { left: '72%' }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#E8E7E2', overflow: 'hidden' },
  road: { position: 'absolute', backgroundColor: Colors.surface },
  h: { left: 0, right: 0, height: 14 },
  v: { top: 0, bottom: 0, width: 14 },
});
