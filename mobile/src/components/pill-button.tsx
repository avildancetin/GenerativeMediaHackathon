import { Pressable, StyleSheet, View, type PressableProps, type ViewStyle } from 'react-native';

import { Colors, Radius, Space } from '@/constants/theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';

type Variant = 'action' | 'ink' | 'quiet';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: Variant;
  icon?: IconName;
  size?: 'large' | 'small';
  style?: ViewStyle;
};

const FILL: Record<Variant, { bg: string; pressed: string; fg: string }> = {
  action: { bg: Colors.action, pressed: Colors.actionPressed, fg: Colors.onAction },
  ink: { bg: Colors.ink, pressed: Colors.inkPressed, fg: Colors.onInk },
  quiet: { bg: Colors.sunken, pressed: Colors.hairline, fg: Colors.ink },
};

/**
 * Pill button. `action` (emerald) only for reporting/sending; `ink` for other primary actions;
 * `quiet` for secondary ones.
 */
export function PillButton({ label, variant = 'ink', icon, size = 'large', style, disabled, ...rest }: Props) {
  const fill = FILL[variant];
  const large = size === 'large';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        large ? styles.large : styles.small,
        { backgroundColor: disabled ? Colors.sunken : pressed ? fill.pressed : fill.bg },
        style,
      ]}
      {...rest}>
      <View style={styles.row}>
        {icon ? <Icon name={icon} size={large ? 18 : 15} color={disabled ? Colors.faint : fill.fg} /> : null}
        <AppText variant="label" color={disabled ? Colors.faint : fill.fg} style={!large && styles.smallLabel}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  large: { minHeight: 56, paddingHorizontal: Space[3] },
  small: { minHeight: 44, paddingHorizontal: Space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space[1] },
  smallLabel: { fontSize: 15 },
});

/**
 * The pill's look without its own button, for use inside a larger pressable surface (e.g. the Home
 * report block) so there is exactly one button for assistive tech and no nested buttons on web.
 */
export function PillLabel({ label, variant = 'ink', icon, style }: { label: string; variant?: Variant; icon?: IconName; style?: ViewStyle }) {
  const fill = FILL[variant];
  return (
    <View style={[styles.base, styles.large, { backgroundColor: fill.bg }, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={styles.row}>
        {icon ? <Icon name={icon} size={18} color={fill.fg} /> : null}
        <AppText variant="label" color={fill.fg}>
          {label}
        </AppText>
      </View>
    </View>
  );
}
