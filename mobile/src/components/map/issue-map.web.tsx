import { useImperativeHandle, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

import { IssueMarker } from './issue-marker';
import type { IssueMapProps } from './types';

/**
 * Browser stand-in for the native map (react-native-maps has no web support).
 * Only for checking layout in a browser: pins are placed on a plain surface by a simple
 * projection. Real map rendering happens on iOS/Android.
 */
export function IssueMap({ ref, issues, selectedId, onSelect, onMapPress }: IssueMapProps) {
  const insets = { top: 120, bottom: 120 };
  const [size, setSize] = useState({ width: 0, height: 0 });
  useImperativeHandle(ref, () => ({ focus() {} }));

  const bounds = useMemo(() => {
    const lats = issues.map((i) => i.location.lat);
    const lngs = issues.map((i) => i.location.lng);
    return { minLat: Math.min(...lats), maxLat: Math.max(...lats), minLng: Math.min(...lngs), maxLng: Math.max(...lngs) };
  }, [issues]);

  const pad = 48;
  const project = (lat: number, lng: number) => {
    const w = size.width - pad * 2;
    const h = size.height - insets.top - insets.bottom - pad * 2;
    const x = pad + ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng || 1)) * w;
    const y = insets.top + pad + (1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat || 1)) * h;
    return { left: x, top: y };
  };

  return (
    <View style={styles.surface} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      <Pressable style={styles.surface} onPress={onMapPress} accessible={false} />
      {size.width > 0 &&
        issues.map((issue) => {
          const selected = issue.id === selectedId;
          const p = project(issue.location.lat, issue.location.lng);
          return (
            <Pressable
              key={issue.id}
              onPress={() => onSelect(issue.id)}
              style={[styles.pin, { left: p.left, top: p.top, zIndex: selected ? 2 : 1 }]}>
              <IssueMarker issue={issue} selected={selected} />
            </Pressable>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: Colors.sunken },
  pin: { position: 'absolute', transform: [{ translateX: '-50%' }, { translateY: '-50%' }] },
});
