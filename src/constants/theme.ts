/**
 * Dosely design tokens: every colour, size, radius and shadow lives here. Screens use
 * these through useTheme() and never hard-code colours.
 *
 * "Dawai ka dabba": the family's steel medicine box. Steel-grey backgrounds, paper-white
 * cards, chemist-bottle indigo (Neel) as the brand colour and a turmeric (Haldi) lid band as
 * the signature accent. Text and backgrounds meet WCAG AA (4.5:1 or better for text) in both
 * modes. Status colours (green taken, red missed, grey nothing due or skipped) are clearly
 * different from the brand colour and always come with a symbol (✓ ! –).
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    /** Syahi (ink). */
    text: '#22212B',
    textSecondary: '#55546A',
    /** Steel: the screen behind everything. */
    background: '#EEF0F3',
    /** Kagaz (paper): cards, sheets and fields. */
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E3E6F2',
    border: '#C9CEDA',
    /** Neel (indigo): main buttons and the active tab. */
    primary: '#33408F',
    /** Text and icons on `primary`. */
    onPrimary: '#FFFFFF',
    /** Brand colour for text, icons and outlines. */
    tint: '#33408F',
    tintSoft: '#E4E7F6',
    /** Haldi (turmeric): the dabba lid band and today's highlight. Never used for text. */
    haldi: '#E8A317',
    /** Text on `haldi`. */
    onHaldi: '#22212B',
    /** Taken. Edges, marks and fills. */
    success: '#1E7A4C',
    /** Taken, as text. */
    successText: '#1A6E44',
    /** Taken, as a row or compartment tint. */
    successSoft: '#E2F3E9',
    /** Allergy and reaction warnings (saffron). Icons and edges. */
    warning: '#B85A00',
    warningText: '#9A4B00',
    warningSoft: '#FCEBD6',
    /** Missed. Edges, marks and fills. */
    danger: '#C0392B',
    /** Missed and errors, as text. */
    dangerText: '#B03226',
    dangerSoft: '#FBE3E0',
    /** Pending, nothing due and skipped: marks and edges. */
    neutral: '#646876',
    /** Skipped, as a row or compartment tint. */
    neutralSoft: '#E2E4EA',
    /** Dims the screen behind a sheet or popup. */
    scrim: 'rgba(20, 22, 31, 0.5)',
    /** Full-screen photo viewer: always dark, so photos look true. */
    photoBackground: '#000000',
    onPhoto: '#FFFFFF',
  },
  dark: {
    text: '#ECEBF3',
    textSecondary: '#AEB0C4',
    background: '#14161F',
    backgroundElement: '#1D2030',
    backgroundSelected: '#2A2E47',
    border: '#3A3F58',
    primary: '#8C98EA',
    onPrimary: '#14161F',
    tint: '#9AA6F0',
    tintSoft: '#262B4A',
    haldi: '#F2B53A',
    onHaldi: '#14161F',
    success: '#4CC38A',
    successText: '#5FD39A',
    successSoft: '#17301F',
    warning: '#F0A040',
    warningText: '#F0A040',
    warningSoft: '#3A2A14',
    danger: '#F07A6E',
    dangerText: '#F48A80',
    dangerSoft: '#3B1F23',
    neutral: '#9A9EAD',
    neutralSoft: '#262938',
    scrim: 'rgba(0, 0, 0, 0.6)',
    photoBackground: '#000000',
    onPhoto: '#FFFFFF',
  },
} as const;

/** Soft card shadows in light mode only; dark mode uses borders instead. */
/**
 * Only the dabba casts a shadow: it is the one physical object on screen. Everything
 * else (rows, lists, panels) sits flat with a hairline border, so screens don't turn
 * into piles of identical floating cards.
 */
export const Shadows = {
  light: {
    card: 'none',
    object: '0px 2px 3px rgba(20, 22, 31, 0.08), 0px 10px 24px rgba(20, 22, 31, 0.10)',
  },
  dark: { card: 'none', object: '0px 10px 24px rgba(0, 0, 0, 0.35)' },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/**
 * Typefaces, loaded in the root layout with @expo-google-fonts. Both have Devanagari, so
 * Hindi text looks right too.
 * - Baloo 2 (display): screen titles, names, the dabba answer. Warm and rounded.
 * - Mukta (body): everything else. Large x-height and open shapes, easy on weak eyes.
 * Each weight is its own font file, so pick the family by weight (see fontFor) instead of
 * setting fontWeight.
 */
export const FontFamilies = {
  display600: 'Baloo2_600SemiBold',
  display700: 'Baloo2_700Bold',
  body400: 'Mukta_400Regular',
  body500: 'Mukta_500Medium',
  body700: 'Mukta_700Bold',
} as const;

/** The font file for a role and weight. */
export function fontFor(role: 'display' | 'body', weight: number): string {
  if (role === 'display') return weight >= 700 ? FontFamilies.display700 : FontFamilies.display600;
  if (weight >= 600) return FontFamilies.body700;
  if (weight >= 500) return FontFamilies.body500;
  return FontFamilies.body400;
}

/** Kept for monospace text (none today). */
export const Fonts = Platform.select({
  ios: { mono: 'ui-monospace' },
  default: { mono: 'monospace' },
  web: { mono: 'var(--font-mono)' },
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
  large: 18,
  /** The dabba. */
  box: 22,
  pill: 999,
} as const;

/** Width of a status edge on the left of a dose or member row. */
export const StatusEdge = 6;

/**
 * Text sizes before the user's text size setting is applied (see TextScale). Large on
 * purpose: the smallest is 17px.
 */
export const FontSizes = {
  small: { fontSize: 17, lineHeight: 24 },
  default: { fontSize: 20, lineHeight: 28 },
  button: { fontSize: 22, lineHeight: 28 },
  input: { fontSize: 22, lineHeight: 28 },
  subtitle: { fontSize: 24, lineHeight: 32 },
  /** The one-line answer under the dabba, e.g. "You missed 1 dose this afternoon." */
  answer: { fontSize: 28, lineHeight: 36 },
  /** A family member's name on the Family tab. */
  name: { fontSize: 26, lineHeight: 34 },
  title: { fontSize: 34, lineHeight: 44 },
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
