/**
 * Design tokens. Light theme only: the app never follows the system dark mode
 * (app.json has "userInterfaceStyle": "light").
 *
 * Tone: an official public-service app. Neutral, slightly cool greys; one ink colour for text and
 * primary actions; colour is reserved for meaning, and only two signal colours exist (amber, red),
 * both tied to severity.
 */
import { Platform } from 'react-native';

import type { IssueStatus, Severity } from '@/api/types';

export const Colors = {
  background: '#F3F4F6',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F2F4',
  hairline: '#E4E6EA',

  ink: '#15181D', // text + primary actions
  inkPressed: '#2B2F36',
  textMuted: '#5D6470', // 6.0:1 on white
  textFaint: '#8A909A', // only for non-essential meta, ≥ 14 px

  onInk: '#FFFFFF',

  amber: '#B26B00',
  red: '#C2372B',
  green: '#2E7D4F', // resolved status only
} as const;

/** Severity is grouped into three tiers. The tier decides the colour; the number is always shown too. */
export type SeverityTier = 'high' | 'medium' | 'low';

export function severityTier(severity: Severity): SeverityTier {
  if (severity >= 4) return 'high';
  if (severity === 3) return 'medium';
  return 'low';
}

export const TierColors: Record<SeverityTier, string> = {
  high: Colors.red,
  medium: Colors.amber,
  low: '#9AA0A9',
};

export const StatusColors: Record<IssueStatus, string> = {
  open: Colors.ink,
  in_progress: Colors.amber,
  resolved: Colors.green,
  dismissed: Colors.textFaint,
};

export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

/**
 * Floating surfaces over the map get a soft shadow and no border (one edge treatment, not two).
 * `boxShadow` is supported natively on iOS and Android in this React Native version.
 */
export const Elevation = {
  floating: { boxShadow: '0 1px 2px rgba(21, 24, 29, 0.06), 0 6px 20px rgba(21, 24, 29, 0.08)' },
  raised: { boxShadow: '0 1px 2px rgba(21, 24, 29, 0.08), 0 2px 8px rgba(21, 24, 29, 0.06)' },
} as const;

/**
 * Public Sans: an open typeface made for government interfaces (USWDS), full Turkish support.
 * Loaded in app/_layout.tsx. Custom fonts select weight by family, so every variant names its family.
 */
export const Fonts = {
  regular: 'PublicSans_400Regular',
  medium: 'PublicSans_500Medium',
  semibold: 'PublicSans_600SemiBold',
  bold: 'PublicSans_700Bold',
} as const;

export const Typography = {
  title: { fontFamily: Fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 },
  heading: { fontFamily: Fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.1 },
  body: { fontFamily: Fonts.regular, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: Fonts.regular, fontSize: 14, lineHeight: 19 },
  smallStrong: { fontFamily: Fonts.medium, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: Fonts.medium, fontSize: 12, lineHeight: 16 },
} as const;

export type TypographyVariant = keyof typeof Typography;

/**
 * Space the bottom tab bar takes over full-bleed screens (the map draws under it).
 * Values are estimates for the native tab bar; adjust after checking on both phones.
 */
export const TabBarOverlap = Platform.select({ ios: 56, android: 80, default: 64 });
