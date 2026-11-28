import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Colors } from '@/constants/theme';

const STEP = 13;
const DOT = 1.5;
/** Dots closer than this to a street line are left out, so the streets read as gaps. */
const STREET_HALF = 8;

type Seg = [number, number, number, number]; // x1, y1, x2, y2 as fractions of width / height

/** A few streets of an imagined neighbourhood: two avenues, a diagonal, a side street. */
const STREETS: Seg[] = [
  [0, 0.42, 1, 0.36],
  [0.64, 0, 0.58, 1],
  [0, 0.86, 1, 0.12],
  [0.18, 0.42, 0.26, 1],
];

/** Issues on the map: [x, y, kind]. 'mine' gets a slow ring, like a report being followed. */
const MARKS: [number, number, 'mine' | 'high' | 'open'][] = [
  [0.61, 0.39, 'mine'],
  [0.3, 0.62, 'high'],
  [0.82, 0.24, 'open'],
  [0.42, 0.2, 'open'],
  [0.86, 0.66, 'high'],
];

function distToSeg(px: number, py: number, [x1, y1, x2, y2]: Seg, w: number, h: number) {
  const ax = x1 * w, ay = y1 * h, bx = x2 * w, by = y2 * h;
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Background for the sign-in screens: the city drawn as a grid of dots, streets left blank, a few
 * issues on it and one ring pulsing slowly (still under Reduce Motion). Fades into the page below.
 */
export function DottedMap({ width, height }: { width: number; height: number }) {
  const dots = useMemo(() => {
    const out: [number, number][] = [];
    for (let y = STEP / 2; y < height; y += STEP) {
      for (let x = STEP / 2; x < width; x += STEP) {
        if (STREETS.some((s) => distToSeg(x, y, s, width, height) < STREET_HALF)) continue;
        out.push([x, y]);
      }
    }
    return out;
  }, [width, height]);

  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }));
      loop.start();
    });
    return () => loop?.stop();
  }, [pulse]);

  const mine = MARKS.find((m) => m[2] === 'mine')!;

  return (
    <View style={{ width, height }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        {dots.map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r={DOT} fill={Colors.ink} fillOpacity={0.16} />
        ))}
        {MARKS.map(([fx, fy, kind], i) => (
          <Circle
            key={`m${i}`}
            cx={fx * width}
            cy={fy * height}
            r={kind === 'mine' ? 7 : 5}
            fill={kind === 'mine' ? Colors.action : kind === 'high' ? Colors.red : Colors.ink}
            stroke={Colors.surface}
            strokeWidth={2.5}
          />
        ))}
      </Svg>
      <Animated.View
        style={[
          styles.ring,
          {
            left: mine[0] * width - 28,
            top: mine[1] * height - 28,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
          },
        ]}
      />
      <LinearGradient colors={['rgba(243,242,239,0)', Colors.ground]} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: Colors.action },
});
