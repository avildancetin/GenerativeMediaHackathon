import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radius, Space } from '@/constants/theme';

/**
 * A bottom sheet above everything (tab bar included): dimmed backdrop, rises from the bottom edge,
 * closes on backdrop tap, drag down on the grabber area, or the system back gesture (Android).
 */
export function SheetModal({ visible, onClose, heightShare = 0.75, children }: { visible: boolean; onClose(): void; heightShare?: number; children: ReactNode }) {
  const { height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const height = Math.round(screenH * heightShare);
  const y = useRef(new Animated.Value(height)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    y.setValue(height);
    Animated.parallel([
      Animated.timing(y, { toValue: 0, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [visible, height, y, fade]);

  const close = () =>
    Animated.parallel([
      Animated.timing(y, { toValue: height, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(onClose);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 100 || g.vy > 0.9) close();
        else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      },
    }),
  ).current;

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <Animated.View style={[styles.backdrop, { opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Kapat" />
      </Animated.View>
      <Animated.View style={[styles.sheet, { height, paddingBottom: insets.bottom, transform: [{ translateY: y }] }]}>
        <View style={styles.grabberZone} {...pan.panHandlers}>
          <View style={styles.grabber} />
        </View>
        {children}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(20, 20, 20, 0.32)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.hero,
    borderTopRightRadius: Radius.hero,
  },
  grabberZone: { alignItems: 'center', paddingTop: Space[1], paddingBottom: Space[1.5] },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.hairline },
});
