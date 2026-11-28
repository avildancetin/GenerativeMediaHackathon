import { Pressable, StyleSheet, View, type PressableProps, type ViewStyle } from 'react-native';

import { Colors, Radius, Space } from '@/constants/theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';

type Variant = 'signal' | 'ink' | 'quiet';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: Variant;
  icon?: IconName;
  size?: 'large' | 'small';
  style?: ViewStyle;
};

const FILL: Record<Variant, { bg: string; pressed: string; fg: string }> = {
  signal: { bg: Colors.signal, pressed: Colors.signalPressed, fg: Colors.onSignal },
  ink: { bg: Colors.ink, pressed: Colors.inkPressed, fg: Colors.onInk },
  quiet: { bg: Colors.sunken, pressed: Colors.hairline, fg: Colors.ink },
};

/**
 * Pill button. `signal` (yellow) only for reporting/sending; `ink` for other primary actions;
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
