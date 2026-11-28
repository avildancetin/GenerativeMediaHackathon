import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { GeoPoint, Issue } from '@/api/types';
import { Colors, severityTier } from '@/constants/theme';

import { Dot } from './issue-dot';

/** Browser stand-in: dots projected on a plain surface. Real map on iOS/Android. */
export function AreaPreview({ issues, center }: { issues: Issue[]; center: GeoPoint }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const pts = [center, ...issues.map((i) => i.location)];
  const minLat = Math.min(...pts.map((p) => p.lat)), maxLat = Math.max(...pts.map((p) => p.lat));
  const minLng = Math.min(...pts.map((p) => p.lng)), maxLng = Math.max(...pts.map((p) => p.lng));
  const pos = (p: GeoPoint) => ({
    left: 24 + ((p.lng - minLng) / (maxLng - minLng || 1)) * (size.width - 48) - 9,
    top: 24 + (1 - (p.lat - minLat) / (maxLat - minLat || 1)) * (size.height - 48) - 9,
  });
  return (
    <View style={styles.surface} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {size.width > 0 &&
        issues.map((i) => (
          <View key={i.id} style={[styles.abs, pos(i.location)]}>
            <Dot high={severityTier(i.severity) === 'high'} />
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: Colors.sunken },
  abs: { position: 'absolute' },
});
