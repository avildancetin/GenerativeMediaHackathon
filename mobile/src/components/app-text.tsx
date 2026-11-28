import { Text, type TextProps } from 'react-native';

import { Colors, Typography, type TypographyVariant } from '@/constants/theme';

type Props = TextProps & {
  variant?: TypographyVariant;
  color?: string;
  muted?: boolean;
};

/** The only text component screens should use, so typography stays consistent. */
export function AppText({ variant = 'body', color, muted, style, ...rest }: Props) {
  return (
    <Text
      style={[Typography[variant], { color: color ?? (muted ? Colors.textMuted : Colors.text) }, style]}
      {...rest}
    />
  );
}
