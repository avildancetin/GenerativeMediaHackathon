/**
 * Design tokens. Light theme only: the app never follows the system dark mode
 * (app.json has "userInterfaceStyle": "light").
 *
 * Tone: serious, calm, trustworthy public service. One deep blue as the brand colour,
 * neutral greys for structure, colour only where it carries meaning (severity, status).
 */
import type { IssueStatus, Severity } from '@/api/types';

export const Colors = {
  background: '#F4F6F8',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF1F4',
  border: '#D9DEE4',

  text: '#12202E',
  textMuted: '#5A6675',
  textOnPrimary: '#FFFFFF',

  primary: '#0E3A5B',
  primaryPressed: '#0A2B44',
  primarySoft: '#E3ECF4',

  success: '#1E6E47',
  warning: '#A86A0C',
  danger: '#A8261B',
} as const;

/** Severity 1..5. Always shown together with the number, never colour alone. */
export const SeverityColors: Record<Severity, string> = {
  1: '#6B7A8C',
  2: '#2F6E9E',
  3: '#A86A0C',
  4: '#C2531A',
  5: '#A8261B',
};

export const StatusColors: Record<IssueStatus, string> = {
  open: Colors.primary,
  in_progress: Colors.warning,
  resolved: Colors.success,
  dismissed: '#6B7280',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  lg: 14,
} as const;

export const Typography = {
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.3 },
} as const;

export type TypographyVariant = keyof typeof Typography;
