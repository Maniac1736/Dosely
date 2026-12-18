/**
 * Dosely design tokens: every colour, size, radius and shadow lives here. Screens use
 * these through useTheme() and never hard-code colours.
 *
 * Marigold and ink. Light mode: a marigold header band (the brand), ink text and dark
 * "needs action" cards, white pages. Dark mode keeps marigold only for buttons and
 * accents; the header becomes a dark card with a marigold ring. Status colours (green
 * taken, red missed, grey pending or skipped) always come with a symbol (✓ ! –), and
 * text meets WCAG AA (4.5:1 or better) on the surface it sits on.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    /** Ink: text, dark cards and text on marigold. */
    text: '#1B1F3B',
    /** Muted text. */
    textSecondary: '#5B6178',
    /** The page behind everything. */
    background: '#FFFFFF',
    /** Cards, sheets and fields. */
    backgroundElement: '#FFFFFF',
    /** A pressed row or a quiet fill. */
    backgroundSelected: '#F3F4F8',
    border: '#E4E6EE',
    /** Outlines that must be seen, e.g. a secondary button. */
    borderStrong: '#C5C9D8',
    /** Marigold: primary buttons, the active tab pill. */
    primary: '#FFC42E',
    /** Text and icons on `primary`. */
    onPrimary: '#1B1F3B',
    /** Brand colour for text, links, icons and focus outlines (ink on white). */
    tint: '#1B1F3B',
    /** Soft marigold: upcoming items, selected choices, avatars. */
    tintSoft: '#FFF8E1',
    /** Text on `tintSoft`. */
    onTintSoft: '#6B5200',

    /** Screen header band. */
    header: '#FFC42E',
    /** The ring around the header (same as the band in light mode). */
    headerBorder: '#FFC42E',
    onHeader: '#1B1F3B',
    /** Muted text on the header, e.g. the date. */
    onHeaderMuted: '#4A3A00',
    /** The title on the header. */
    headerAccent: '#1B1F3B',
    /** Small buttons on the header (Invite, Settings). */
    headerButton: '#1B1F3B',
    onHeaderButton: '#FFFFFF',
    /** Icon on a header button. */
    headerButtonIcon: '#FFC42E',
    /** The progress ring on Today. */
    ringTrack: '#FFE7A0',
    ringFill: '#1B1F3B',
    ringInner: '#FFF1C4',
    /** A white strip on the header, e.g. "2 people have a missed dose". */
    headerStrip: '#FFFFFF',

    /** Avatars: your own (ink), and everyone else's (marigold). */
    avatarMe: '#1B1F3B',
    onAvatarMe: '#FFC42E',
    avatar: '#FFE29A',
    onAvatar: '#1B1F3B',

    /** The dark "needs action" card. */
    hero: '#1B1F3B',
    onHero: '#FFFFFF',
    onHeroMuted: '#C9CCDB',
    heroBorder: '#3A3F5E',

    /** Floating tab bar. */
    tabBar: '#1B1F3B',
    tabBarBorder: '#1B1F3B',
    tabActive: '#FFC42E',
    /** Icon on the active tab's marigold pill. */
    onTabActive: '#1B1F3B',
    tabInactive: '#A9ADC2',

    /** The vertical line of the Today timeline. */
    timeline: '#ECE3C7',

    /** Taken: marks, dots and edges. */
    success: '#12854A',
    /** Taken, as text. */
    successText: '#12854A',
    /** Taken, as a tint. */
    successSoft: '#E3F6EA',
    /** Allergy and reaction warnings (saffron). Icons and edges. */
    warning: '#B85A00',
    warningText: '#9A4B00',
    warningSoft: '#FCEBD6',
    /** Missed: marks, dots and edges. */
    danger: '#E5383B',
    /** Missed and errors, as text. */
    dangerText: '#B3261E',
    /** Missed, as a card tint. */
    dangerSoft: '#FFF5F5',
    /** Pending, next and skipped: marks and dots. */
    neutral: '#8A8FA3',
    /** Skipped or no change, as a tint. */
    neutralSoft: '#F1F2F6',
    /** The symbol on a filled status mark. */
    onStatus: '#FFFFFF',

    /** Dims the screen behind a sheet or popup. */
    scrim: 'rgba(27, 31, 59, 0.5)',
    /** Full-screen photo viewer: always dark, so photos look true. */
    photoBackground: '#000000',
    onPhoto: '#FFFFFF',
  },
  dark: {
    text: '#F3F4F8',
    textSecondary: '#A9ADC2',
    background: '#12141F',
    backgroundElement: '#1C1F2E',
    backgroundSelected: '#262A3D',
    border: '#2C3045',
    borderStrong: '#444A66',
    primary: '#FFC42E',
    onPrimary: '#1B1F3B',
    tint: '#FFC42E',
    tintSoft: '#272315',
    onTintSoft: '#FFD467',

    header: '#1C1F2E',
    headerBorder: '#FFC42E',
    onHeader: '#F3F4F8',
    onHeaderMuted: '#A9ADC2',
    headerAccent: '#FFC42E',
    headerButton: '#FFC42E',
    onHeaderButton: '#1B1F3B',
    headerButtonIcon: '#1B1F3B',
    ringTrack: '#2C3045',
    ringFill: '#FFC42E',
    ringInner: '#1C1F2E',
    headerStrip: '#262A3D',

    avatarMe: '#FFC42E',
    onAvatarMe: '#1B1F3B',
    avatar: '#3D3519',
    onAvatar: '#FFD467',

    hero: '#242840',
    onHero: '#F3F4F8',
    onHeroMuted: '#A9ADC2',
    heroBorder: '#3A3F5E',

    tabBar: '#1C1F2E',
    tabBarBorder: '#2C3045',
    tabActive: '#FFC42E',
    onTabActive: '#1B1F3B',
    tabInactive: '#A9ADC2',

    timeline: '#3A3628',

    success: '#3CCB7F',
    successText: '#3CCB7F',
    successSoft: '#15291F',
    warning: '#F0A040',
    warningText: '#F0A040',
    warningSoft: '#33240F',
    danger: '#FF6B6E',
    dangerText: '#FF6B6E',
    dangerSoft: '#2E1A1E',
    neutral: '#8A8FA3',
    neutralSoft: '#23263A',
    onStatus: '#12141F',

    scrim: 'rgba(0, 0, 0, 0.6)',
    photoBackground: '#000000',
    onPhoto: '#FFFFFF',
  },
} as const;

/**
 * Only things that float cast a shadow: the tab bar and the "needs action" card. Everything
 * else sits flat with a hairline border.
 */
export const Shadows = {
  light: {
    card: 'none',
    object: '0px 10px 24px rgba(27, 31, 59, 0.22)',
    tabBar: '0px 8px 24px rgba(27, 31, 59, 0.28)',
  },
  dark: {
    card: 'none',
    object: '0px 10px 24px rgba(0, 0, 0, 0.45)',
    tabBar: '0px 8px 24px rgba(0, 0, 0, 0.5)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/**
 * Figtree, loaded in the root layout with @expo-google-fonts/figtree. Each weight is its
 * own font file, so pick the family by weight (see fontFor) instead of setting fontWeight.
 * Figtree has no Devanagari, so Hindi text uses the system font (see ThemedText).
 */
export const FontFamilies = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semiBold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extraBold: 'Figtree_800ExtraBold',
} as const;

/** The font file for a weight. */
export function fontFor(weight: number): string {
  if (weight >= 800) return FontFamilies.extraBold;
  if (weight >= 700) return FontFamilies.bold;
  if (weight >= 600) return FontFamilies.semiBold;
  if (weight >= 500) return FontFamilies.medium;
  return FontFamilies.regular;
}

/** Hindi and other Devanagari text. */
export const DEVANAGARI = /[ऀ-ॿ]/;

/** Kept for monospace text (none today). */
export const Fonts = Platform.select({
  ios: { mono: 'ui-monospace' },
  default: { mono: 'monospace' },
  web: { mono: 'var(--font-mono)' },
});

/** A 4/8 scale. */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  /** 12: gaps between cards and tiles. */
  twoHalf: 12,
  three: 16,
  /** 20: the side padding of every screen. */
  gutter: 20,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const MaxContentWidth = 640;

/** Minimum size for anything tappable. */
export const MinTapTarget = 48;

/** Height of a full button. */
export const ButtonHeight = 54;

/** The floating tab bar: its height, and its gap from the screen edges and bottom. */
export const TabBarHeight = 68;
export const TabBarMargin = 16;

export const Radius = {
  small: 10,
  /** Buttons and fields. */
  medium: 16,
  /** Cards and tiles. */
  large: 20,
  /** The "needs action" card. */
  box: 22,
  /** The tab bar. */
  tabBar: 24,
  /** The bottom corners of the header band. */
  header: 32,
  pill: 999,
} as const;

/** Width of a status edge on a card (missed tiles, warnings). */
export const StatusEdge = 6;

/**
 * Text sizes before the user's text size setting is applied (see TextScale), as
 * size/weight: 30/800 screen titles, 24/800 the hero card, 19/800 card names, 18/800
 * section titles, 16/700 item names, 15/500 body, 13/500 secondary, 11/600 tab labels.
 */
export const FontSizes = {
  title: { fontSize: 30, lineHeight: 36 },
  hero: { fontSize: 24, lineHeight: 30 },
  cardName: { fontSize: 19, lineHeight: 24 },
  section: { fontSize: 18, lineHeight: 24 },
  item: { fontSize: 16, lineHeight: 22 },
  button: { fontSize: 16, lineHeight: 22 },
  input: { fontSize: 16, lineHeight: 22 },
  body: { fontSize: 15, lineHeight: 22 },
  small: { fontSize: 13, lineHeight: 18 },
  tabLabel: { fontSize: 11, lineHeight: 14 },
  /** The invite code. */
  display: { fontSize: 30, lineHeight: 36 },
} as const;

export type TextSize = 'normal' | 'large' | 'extraLarge';

/** Multiplies every text size. "Extra large" is for people who find small text hard. */
export const TextScale: Record<TextSize, number> = {
  normal: 1,
  large: 1.15,
  extraLarge: 1.3,
};
