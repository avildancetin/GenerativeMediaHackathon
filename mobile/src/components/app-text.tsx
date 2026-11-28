import { Text, type TextProps } from 'react-native';

import { Colors, Type, type TypeVariant } from '@/constants/theme';

type Props = TextProps & {
  variant?: TypeVariant;
  color?: string;
  muted?: boolean;
};

/** The only text component screens use, so the type scale stays consistent. */
export function AppText({ variant = 'body', color, muted, style, ...rest }: Props) {
  return <Text style={[Type[variant], { color: color ?? (muted ? Colors.muted : Colors.ink) }, style]} {...rest} />;
}
