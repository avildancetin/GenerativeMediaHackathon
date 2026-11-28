/**
 * Design tokens. Light theme only (app.json "userInterfaceStyle": "light").
 *
 * World: a calm, pale street. Off-white ground, ink text, hairline rows. Emerald is reserved for the
 * "report / send / join" actions; black pills carry every other primary action. Severity is drawn as road-marking dashes (see SeverityDashes).
 * Visual system notes for agents: .impeccable/surfaces/src-app.md
 */
import { Platform } from 'react-native';

import type { IssueStatus, Severity } from '@/api/types';

export const Colors = {
  ground: '#F3F2EF', // page background
  surface: '#FFFFFF', // raised panels, inputs, sheets
  sunken: '#E9E8E4', // tiles, empty dashes, pressed rows
  hairline: '#DEDCD7',

  ink: '#141414', // text, black pills
  inkPressed: '#2E2E2E',
  muted: '#62605B', // secondary text, 6.1:1 on ground
  faint: '#6F6D67', // meta and placeholders, 4.8:1 on ground
  road: '#A9A69F', // untravelled centre-line dashes and step marks, 3:1 on ground

  action: '#0F7B54', // emerald: the report / send / join action (5.3:1 with white)
  actionPressed: '#0A6542',
  actionSoft: '#E2EFE8', // tinted ground behind action marks (empty state)
  onAction: '#FFFFFF',
  onInk: '#FFFFFF',

  red: '#D23A2A', // severity 4–5, rejected
  amber: '#C97A00', // in progress
  green: '#0F7B54', // resolved (same emerald: a fixed street is the good outcome)
} as const;

export type SeverityTier = 'high' | 'medium' | 'low';

export function severityTier(severity: Severity): SeverityTier {
  if (severity >= 4) return 'high';
  if (severity === 3) return 'medium';
  return 'low';
}

export const StatusColors: Record<IssueStatus, string> = {
  open: Colors.ink,
  in_progress: Colors.amber,
  resolved: Colors.green,
  dismissed: Colors.faint,
};

/** One 4 pt spacing grid everywhere (steps of 4 and 8). */
export const Space = {
  0.5: 4,
  1: 8,
  1.5: 12,
  2: 16,
  2.5: 20,
  3: 24,
  4: 32,
  5: 40,
  6: 48,
} as const;

/** Screen side margin. */
export const Gutter = 20;

export const Radius = {
  tile: 14,
  panel: 24,
  hero: 28,
  pill: 999,
} as const;

/** Only for things floating over the map. Everything else sits flat on the ground. */
export const Float = { boxShadow: '0 2px 6px rgba(20, 20, 20, 0.06), 0 12px 32px rgba(20, 20, 20, 0.10)' } as const;

/** Urbanist: geometric, light at display sizes, full Turkish set. Loaded in app/_layout.tsx. */
export const Fonts = {
  light: 'Urbanist_300Light',
  regular: 'Urbanist_400Regular',
  medium: 'Urbanist_500Medium',
  semibold: 'Urbanist_600SemiBold',
  bold: 'Urbanist_700Bold',
} as const;

export const Type = {
  // Screen title: the only heavy, large text on a screen.
  display: { fontFamily: Fonts.semibold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  // Big statements inside a screen (verdicts, issue names): large but light, never competing with display.
  title: { fontFamily: Fonts.light, fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  // Section titles and list-level names.
  headline: { fontFamily: Fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: Fonts.regular, fontSize: 17, lineHeight: 23 },
  bodyMedium: { fontFamily: Fonts.medium, fontSize: 17, lineHeight: 23 },
  label: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 20 },
  sub: { fontFamily: Fonts.regular, fontSize: 15, lineHeight: 20 },
  meta: { fontFamily: Fonts.medium, fontSize: 13, lineHeight: 17, letterSpacing: 0.1 },
  figure: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 20, letterSpacing: 0.6 },
} as const;

export type TypeVariant = keyof typeof Type;

/**
 * Extra space to keep clear of the tab bar on full-bleed screens, on top of the safe-area bottom inset.
 * Native tabs already add the tab bar to the safe-area inset, so this is 0
 * on device; the web preview's tab bar is an ordinary view and also needs none.
 */
export const TabBarOverlap = Platform.select({ default: 0 });
