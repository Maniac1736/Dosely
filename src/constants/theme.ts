/**
 * Dosely design tokens: every colour, size, radius and shadow lives here. Screens use
 * these through useTheme() and never hard-code colours.
 *
 * Warm & homely: cream and charcoal backgrounds, warm brown text and a peach-orange brand
 * colour. Text and backgrounds are chosen to read well for older users (WCAG AA, 4.5:1 or
 * better for body text). Status colours (green taken, red missed, warm grey nothing due)
 * are clearly different from the brand colour and always come with a symbol (✓ ! –).
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#2B2320',
    textSecondary: '#6E5D53',
    background: '#FFF8F1',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#FCEBDF',
    border: '#E8DCD2',
    /** Brand peach-orange for main buttons and the active tab indicator. */
    primary: '#E07B4F',
    /** Text and icons on `primary`. Dark brown: white on peach is too faint to read. */
    onPrimary: '#2B2320',
    /** Brand colour for text, icons and outlines on light backgrounds (deeper, readable). */
    tint: '#A9481E',
    tintSoft: '#FCE6D7',
    /** Taken. Fills, marks and borders. */
    success: '#2E9E6B',
    /** Taken, as text on light backgrounds. */
    successText: '#1E7A50',
    successSoft: '#E2F4EA',
    warning: '#B7791F',
    warningSoft: '#FCF0D9',
    /** Missed. Fills, marks and borders. */
    danger: '#D64545',
    /** Missed and errors, as text on light backgrounds. */
    dangerText: '#B33030',
    dangerSoft: '#FBE5E3',
    /** Dims the screen behind a sheet or popup. */
    scrim: 'rgba(43, 35, 32, 0.5)',
    /** Full-screen photo viewer: always dark, so photos look true. */
    photoBackground: '#000000',
    onPhoto: '#FFFFFF',
  },
  dark: {
    text: '#F5EDE6',
    textSecondary: '#C2B3A8',
    background: '#1C1714',
    backgroundElement: '#26201C',
    backgroundSelected: '#3A2C24',
    border: '#3D332D',
    primary: '#F0956C',
    onPrimary: '#1C1714',
    tint: '#F0956C',
    tintSoft: '#3D2A20',
    success: '#4CC38A',
    successText: '#5FD39A',
    successSoft: '#1C3328',
    warning: '#E9B45A',
    warningSoft: '#3A2E17',
    danger: '#F07272',
    dangerText: '#F48A8A',
    dangerSoft: '#3E1F1D',
    scrim: 'rgba(0, 0, 0, 0.6)',
    photoBackground: '#000000',
    onPhoto: '#FFFFFF',
  },
} as const;

/** Soft card shadows in light mode only; dark mode uses borders instead. */
export const Shadows = {
  light: { card: '0px 2px 10px rgba(43, 35, 32, 0.08)' },
  dark: { card: 'none' },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 640;

/** Minimum height for anything tappable. Larger than the usual 44-48 for older users. */
export const MinTapTarget = 56;

export const Radius = {
  small: 10,
  medium: 14,
  /** Cards. */
  large: 16,
  pill: 999,
} as const;

/**
 * Text sizes before the user's text size setting is applied (see TextScale). Large on
 * purpose: the smallest is 17px.
 */
export const FontSizes = {
  small: { fontSize: 17, lineHeight: 24 },
  default: { fontSize: 20, lineHeight: 28 },
  button: { fontSize: 22, lineHeight: 28 },
  input: { fontSize: 22, lineHeight: 28 },
  subtitle: { fontSize: 24, lineHeight: 30 },
  /** A family member's name on the Family tab. */
  name: { fontSize: 30, lineHeight: 36 },
  title: { fontSize: 34, lineHeight: 40 },
  /** The invite code. */
  display: { fontSize: 36, lineHeight: 44 },
  /** Tab bar labels (native tabs keep their own size limits). */
  tabLabel: { fontSize: 14, lineHeight: 18 },
} as const;

export type TextSize = 'normal' | 'large' | 'extraLarge';

/** Multiplies every text size. "Extra large" is for people who find small text hard. */
export const TextScale: Record<TextSize, number> = {
  normal: 1,
  large: 1.15,
  extraLarge: 1.3,
};
