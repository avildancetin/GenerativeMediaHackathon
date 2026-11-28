import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

import { Colors } from '@/constants/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

/**
 * Platform-native icons: SF Symbols on iOS, Material Symbols on Android and web.
 * Add new icons here so every screen uses the same names.
 */
const ICONS = {
  locate: { ios: 'location.fill', android: 'near_me', web: 'near_me' },
  arrowUpRight: { ios: 'arrow.up.right', android: 'arrow_outward', web: 'arrow_outward' },
  retry: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
} satisfies Record<string, SymbolName>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18, color = Colors.ink }: { name: IconName; size?: number; color?: string }) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
