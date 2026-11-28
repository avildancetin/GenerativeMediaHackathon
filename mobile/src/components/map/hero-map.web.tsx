import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { GeoPoint, Issue } from '@/api/types';
import { Colors, severityTier } from '@/constants/theme';

import { IssueDot } from './issue-dot';

/** Browser stand-in for the Home hero map: dots projected on a plain surface. */
export function HeroMap({ issues, center }: { issues: Issue[]; center: GeoPoint }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const span = 0.012;
  const pos = (p: GeoPoint) => ({
    left: size.width / 2 + ((p.lng - center.lng) / span) * size.width - 10,
    top: size.height * 0.6 - ((p.lat - center.lat) / span) * size.height - 10,
  });
  return (
    <View style={styles.surface} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {size.width > 0 &&
        issues.map((i) => (
          <View key={i.id} style={[styles.abs, pos(i.location)]}>
            <IssueDot high={severityTier(i.severity) === 'high'} />
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#E4E7E2' },
  abs: { position: 'absolute' },
});
