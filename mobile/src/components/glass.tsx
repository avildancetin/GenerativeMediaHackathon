import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

const LIQUID = Platform.OS === 'ios' && isLiquidGlassAvailable();

type Props = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Tinted glass (e.g. the report action); untinted reads as a clear lens over the map. */
  tint?: string;
  interactive?: boolean;
  /** Always the opaque-ish surface, never liquid glass: for controls whose colour must not shift
   * with what is behind them (liquid glass flips light/dark over a moving camera image). */
  solid?: boolean;
};

/**
 * Floating controls over imagery (the map, the Home hero). iOS 26: the system's liquid glass.
 * Elsewhere: a solid-ish translucent surface with the same shape, so layout never changes.
 * Only for things that float over content; flat page UI stays opaque.
 */
export function Glass({ children, style, tint, interactive = false, solid = false }: Props) {
  if (LIQUID && !solid) {
    return (
      <GlassView glassEffectStyle="regular" tintColor={tint} isInteractive={interactive} colorScheme="light" style={style}>
        {children}
      </GlassView>
    );
  }
  return <View style={[styles.fallback, tint ? { backgroundColor: tint } : null, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20, 20, 20, 0.08)',
    boxShadow: '0 4px 18px rgba(20, 20, 20, 0.10)',
  },
});
