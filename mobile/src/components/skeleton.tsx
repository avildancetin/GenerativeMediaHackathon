import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, Space } from '@/constants/theme';

/**
 * Loading placeholders in the shape of what is coming (no "Yükleniyor…" text anywhere): grey blocks
 * that breathe slowly. Every block under one <SkeletonGroup> pulses in step.
 */
const Pulse = createContext<Animated.Value | null>(null);

export function SkeletonGroup({ children, label }: { children: ReactNode; label?: string }) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);
  return (
    <Pulse.Provider value={value}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}>
        {children}
      </View>
    </Pulse.Provider>
  );
}

export function Bone({ width = '100%', height = 14, radius = 6, style }: { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const pulse = useContext(Pulse);
  const opacity = pulse ? pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }) : 1;
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: Colors.sunken, opacity }, style]} />;
}

/** A list row's shape: square thumbnail, a title line, a meta line, optional third line. */
export function SkeletonRow({ thumb = 52, lines = 2, divider = true }: { thumb?: number; lines?: 2 | 3; divider?: boolean }) {
  return (
    <View style={[styles.row, divider && styles.divider]}>
      <Bone width={thumb} height={thumb} radius={12} />
      <View style={styles.body}>
        <Bone width="58%" height={16} />
        <Bone width="38%" height={12} />
        {lines === 3 ? <Bone width="100%" height={4} radius={2} style={styles.track} /> : null}
      </View>
    </View>
  );
}

/** N rows of a list that is still loading. */
export function SkeletonList({ rows = 3, thumb, lines, label }: { rows?: number; thumb?: number; lines?: 2 | 3; label?: string }) {
  return (
    <SkeletonGroup label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonRow key={i} thumb={thumb} lines={lines} divider={i < rows - 1} />
      ))}
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Space[2], paddingVertical: Space[1.5] },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  body: { flex: 1, gap: Space[1] },
  track: { marginTop: 4 },
});
