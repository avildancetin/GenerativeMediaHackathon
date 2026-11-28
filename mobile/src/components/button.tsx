import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

import { AppText } from './app-text';

type Props = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: 'primary' | 'secondary';
};

/** Full-width button. Use with <Link asChild> for navigation. */
export function Button({ label, variant = 'primary', style, ...rest }: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      style={(state) => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        state.pressed && (primary ? styles.primaryPressed : styles.secondaryPressed),
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      <AppText variant="bodyStrong" color={primary ? Colors.textOnPrimary : Colors.primary}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  primary: { backgroundColor: Colors.primary },
  primaryPressed: { backgroundColor: Colors.primaryPressed },
  secondary: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  secondaryPressed: { backgroundColor: Colors.surfaceMuted },
});
