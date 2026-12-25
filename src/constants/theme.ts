/**
 * Dosely design tokens: every colour, size, radius and shadow lives here. Screens use
 * these through useTheme() and never hard-code colours.
 *
 * "Warm and clear": white pages warmed by a marigold sun in the corner, ink text, soft
 * filled tiles instead of outlines, and one floating white card for the dose that needs
 * you. Each family member has their own soft colour. Dark mode is its own palette, not an
 * inversion: warm near-black surfaces that lighten as they come forward, warm white text,
 * the same marigold, a lavender night accent, and person colours as tinted circles.
 * Status colours (green taken, red missed, grey pending or skipped) always come with a
 * symbol (✓ ! –), and text meets WCAG AA (4.5:1 or better) on the surface it sits on.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    /** Ink: text, and the Invite button. */
    text: '#22243A',
    /** Muted text: 4.5:1 or better on the page, tiles and every soft tint. */
    textSecondary: '#66687C',
    /** Faint grey for icons and lines only, never for text (3.3:1 on white). */
    textFaint: '#8A8CA0',
    /** The page. */
    background: '#FFFFFF',
    /** Tiles, cards and fields: a soft fill instead of an outline. */
    backgroundElement: '#F5F5F9',
    /** Pressed rows and secondary buttons: one step darker than a tile. */
    backgroundSelected: '#ECEDF3',
    /** The floating card for the dose that needs you, and sheets. */
    surface: '#FFFFFF',
    /** Small chips sitting on a coloured tile. */
    onTile: '#FFFFFF',
    /** Dividers. */
    border: '#E7E8EE',
    /**
     * Outlines that must be seen: outline buttons and time chips, tick boxes, dashed photo
     * tiles, empty water glasses. 3:1 against the page and tiles, like a switch track.
     */
    borderStrong: '#8A8CA0',
    /** Marigold: primary buttons, the active tab pill, selected tiles. */
    primary: '#FFC42E',
    /** Text and icons on `primary`. */
    onPrimary: '#22243A',
    /** Brand colour for links and icons (ink on white, marigold in dark mode). */
    tint: '#22243A',
    /** Soft marigold: selected choices and highlights. */
    tintSoft: '#FFF8E1',
    /** Text on `tintSoft`. */
    onTintSoft: '#6B5200',

    /** The sun in the corner of the header and the all-done medallion. */
    sun: '#FFC42E',
    glowInner: '#FFE39A',
    glowOuter: '#FFF3CF',
    /** The header art for the other parts of the day (morning uses the sun above). */
    afternoonGlow: '#FFE39A',
    eveningSun: '#FFB36B',
    eveningGlowInner: '#FFD8C2',
    eveningGlowOuter: '#FFE9DD',
    moon: '#DCD6FF',
    moonOutline: '#22243A',
    nightGlow: '#F4F2FF',
    star: '#B4A9F2',
    /** The night icon and accent (ink in light mode, lavender in dark mode). */
    night: '#22243A',
    /** The Next dose card in dark mode (light mode tints it by the part of the day). */
    nightSoft: '#F1EEFF',

    /** Ink buttons, e.g. Invite. */
    ink: '#22243A',
    onInk: '#FFFFFF',

    /** Your own avatar (everyone else has their person colour). */
    avatarMe: '#22243A',
    onAvatarMe: '#FFC42E',

    /** Today's sky card, top to bottom, for each part of the day. */
    skyMorningTop: '#FFE8A8',
    skyMorningBottom: '#FFF7E0',
    skyAfternoonTop: '#D6EBFF',
    skyAfternoonBottom: '#F2F8FF',
    skyEveningTop: '#FFD2BC',
    skyEveningBottom: '#FFEFE6',
    skyNightTop: '#D9D2FF',
    skyNightBottom: '#F2EFFF',
    /** The empty part of the progress ring on the sky card. */
    skyTrack: 'rgba(34, 36, 58, 0.12)',
    /** Quiet text on the sky card: darker than textSecondary so it passes on every sky. */
    skyMuted: '#4D4F63',
    /** Halos round the sun or moon on the sky card, in place of the page's glows. */
    skyGlowOuter: 'rgba(255, 255, 255, 0.35)',
    skyGlowInner: 'rgba(255, 255, 255, 0.6)',
    skyNightGlow: 'rgba(255, 255, 255, 0.35)',

    /** The knob of a switch: light on both the grey and the marigold track. */
    switchThumb: '#FFFFFF',
    /** A switch's track when off: 3:1 against the page and tiles, so it is always seen. */
    switchTrackOff: '#8A8CA0',

    /** Floating tab bar. */
    tabBar: '#FFFFFF',
    tabActive: '#FFC42E',
    /** Icon on the active tab's marigold pill. */
    onTabActive: '#22243A',
    tabLabelActive: '#22243A',
    tabInactive: '#66687C',

    /** Taken: rings, dots and progress. */
    success: '#1F9D55',
    /** Taken, as text, and filled ✓ marks (white ✓ passes AA on it, and it passes on every tile). */
    successText: '#147A3A',
    successSoft: '#EAF7EF',
    successSoftStrong: '#DDF3E5',
    /** Water: the glasses on Today's water card. */
    water: '#3B8FD9',
    waterSoft: '#E6F2FC',
    waterText: '#1D5F9A',
    /** Allergy and reaction warnings (saffron). Icons and edges. */
    warning: '#B85A00',
    warningText: '#9A4B00',
    warningSoft: '#FCEBD6',
    /** Missed: rings, dots and progress. */
    danger: '#E5484D',
    /** Missed and errors, as text, and filled ! marks. */
    dangerText: '#B4232A',
    dangerSoft: '#FDEBEC',
    /** Next, pending and skipped: text and filled – marks. */
    neutral: '#4A4C60',
    neutralSoft: '#F5F5F9',
    /** The symbol on a filled status mark. */
    onStatus: '#FFFFFF',

    /** Dims the screen behind a sheet or popup. */
    scrim: 'rgba(34, 36, 58, 0.45)',
    /** Full-screen photo viewer: always dark, so photos look true. */
    photoBackground: '#000000',
    onPhoto: '#FFFFFF',
  },
  dark: {
    // Warm dark: a warm near-black page, surfaces that get lighter as they come forward
    // (page, tile, raised), warm white text and the same marigold. Depth comes from the
    // lighter surfaces, never shadows. faint (#857F78) is for icons and lines only: as text
    // it misses AA on tiles. Tints are solid (14% of the colour on the page), so the sun or
    // moon never shows through a card scrolling over it.
    text: '#F6F1E9',
    textSecondary: '#B4ADA3',
    textFaint: '#857F78',
    background: '#16151B',
    backgroundElement: '#211F27',
    /** Secondary buttons and pressed rows: one step above the raised surface, so they show on sheets too. */
    backgroundSelected: '#3D3946',
    surface: '#2B2833',
    onTile: '#2B2833',
    border: '#3A3644',
    /** 3:1 on every surface, so outlines and switch tracks are seen. */
    borderStrong: '#757080',
    primary: '#FFC42E',
    onPrimary: '#16151B',
    tint: '#FFC42E',
    tintSoft: '#372E1E',
    onTintSoft: '#FFD467',

    sun: '#FFC42E',
    glowInner: 'rgba(255, 196, 46, 0.20)',
    glowOuter: 'rgba(255, 196, 46, 0.10)',
    afternoonGlow: 'rgba(255, 196, 46, 0.18)',
    eveningSun: '#FFB36B',
    eveningGlowInner: 'rgba(255, 196, 46, 0.18)',
    eveningGlowOuter: 'rgba(255, 196, 46, 0.09)',
    moon: '#B9AEFF',
    moonOutline: '#16151B',
    nightGlow: 'rgba(255, 196, 46, 0.10)',
    star: '#B9AEFF',
    night: '#B9AEFF',
    nightSoft: '#2D2A3B',

    ink: '#F6F1E9',
    onInk: '#16151B',

    avatarMe: '#FFC42E',
    onAvatarMe: '#16151B',

    skyMorningTop: '#3D3118',
    skyMorningBottom: '#221F25',
    skyAfternoonTop: '#1E3043',
    skyAfternoonBottom: '#1E2129',
    skyEveningTop: '#40271F',
    skyEveningBottom: '#231F25',
    skyNightTop: '#2E2852',
    skyNightBottom: '#1E1C2A',
    skyTrack: 'rgba(246, 241, 233, 0.14)',
    skyMuted: '#C9C2B8',
    skyGlowOuter: 'rgba(255, 196, 46, 0.08)',
    skyGlowInner: 'rgba(255, 196, 46, 0.15)',
    skyNightGlow: 'rgba(185, 174, 255, 0.07)',

    switchThumb: '#F6F1E9',
    switchTrackOff: '#757080',

    tabBar: '#2B2833',
    tabActive: '#FFC42E',
    onTabActive: '#16151B',
    tabLabelActive: '#F6F1E9',
    tabInactive: '#B4ADA3',

    success: '#4CC98A',
    successText: '#4CC98A',
    successSoft: '#1E2E2B',
    successSoftStrong: '#223D33',
    water: '#6FB6F2',
    waterSoft: '#222C39',
    waterText: '#8CC6F5',
    warning: '#F0A040',
    warningText: '#F0A040',
    warningSoft: '#352820',
    danger: '#FF6B6E',
    dangerText: '#FF6B6E',
    dangerSoft: '#372127',
    /** Pending, as text: only on the page, tiles and raised surfaces (not on tints). */
    neutral: '#9A948C',
    /** Grey status pills: one step above the raised surface, so they show on the floating card too. */
    neutralSoft: '#3D3946',
    onStatus: '#16151B',

    scrim: 'rgba(0, 0, 0, 0.6)',
    photoBackground: '#000000',
    onPhoto: '#FFFFFF',
  },
} as const;

/**
 * Each family member's own colour, given by the order they joined: peach, mint, lavender,
 * sky, butter, then round again. `circle` is their avatar, `tile` their Family tile, and
 * `onCircle` the initial on the avatar.
 */
export const PersonColors = {
  light: [
    { circle: '#FFD8C2', tile: '#FFF1EA', onCircle: '#22243A' },
    { circle: '#CDEFD9', tile: '#EAF7EF', onCircle: '#22243A' },
    { circle: '#DCD6FF', tile: '#F1EEFF', onCircle: '#22243A' },
    { circle: '#CFE8FF', tile: '#EAF4FF', onCircle: '#22243A' },
    { circle: '#FFE39A', tile: '#FFF8E1', onCircle: '#22243A' },
  ],
  // Dark: a stronger version of each colour (coral, green, violet, blue, marigold) at 26%
  // on the page for the circle and 11% for the tile, with the light colour itself for the
  // initial or icon (7.7:1 or more). Solid, so nothing shows through.
  dark: [
    { circle: '#53352B', tile: '#302222', onCircle: '#FFD8C2' },
    { circle: '#214435', tile: '#1B2926', onCircle: '#CDEFD9' },
    { circle: '#393456', tile: '#252234', onCircle: '#DCD6FF' },
    { circle: '#283D56', tile: '#1D2634', onCircle: '#CFE8FF' },
    { circle: '#534220', tile: '#30281D', onCircle: '#FFE39A' },
  ],
} as const;

export type PersonColor = (typeof PersonColors.light)[number] | (typeof PersonColors.dark)[number];

/**
 * Only things that float cast a shadow, and only in light mode: the tab bar and the card
 * for the dose that needs you. Everything else sits flat on a soft fill.
 */
export const Shadows = {
  light: {
    object: '0px 10px 30px rgba(34, 36, 58, 0.12)',
    tabBar: '0px 10px 30px rgba(34, 36, 58, 0.12)',
  },
  // Dark mode shows depth with lighter surfaces instead.
  dark: {
    object: '0px 0px 0px rgba(0, 0, 0, 0)',
    tabBar: '0px 0px 0px rgba(0, 0, 0, 0)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/**
 * Nunito, loaded in the root layout with @expo-google-fonts/nunito. Each weight is its own
 * font file, so pick the family by weight (see fontFor) instead of setting fontWeight.
 * Nunito has no Hindi or Bengali letters, so those use Noto Sans Devanagari and Noto Sans
 * Bengali in the same weights (see ScriptFonts and ThemedText).
 */
export const FontFamilies = {
  semiBold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extraBold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

/** The writing system of a text, which decides its font. */
export type Script = 'latin' | 'devanagari' | 'bengali';

/** Noto Sans for Hindi (Devanagari) and Bengali, by weight. They also have Latin letters. */
export const ScriptFonts = {
  devanagari: {
    semiBold: 'NotoSansDevanagari_600SemiBold',
    bold: 'NotoSansDevanagari_700Bold',
    extraBold: 'NotoSansDevanagari_800ExtraBold',
    black: 'NotoSansDevanagari_900Black',
  },
  bengali: {
    semiBold: 'NotoSansBengali_600SemiBold',
    bold: 'NotoSansBengali_700Bold',
    extraBold: 'NotoSansBengali_800ExtraBold',
    black: 'NotoSansBengali_900Black',
  },
} as const;

/** The font file for a weight and script. 600 is the lightest weight the app uses. */
export function fontFor(weight: number, script: Script = 'latin'): string {
  const fonts = script === 'latin' ? FontFamilies : ScriptFonts[script];
  if (weight >= 900) return fonts.black;
  if (weight >= 800) return fonts.extraBold;
  if (weight >= 700) return fonts.bold;
  return fonts.semiBold;
}

/** Hindi and other Devanagari text. */
export const DEVANAGARI = /[\u0900-\u097F]/;
/** Bengali text. */
export const BENGALI = /[\u0980-\u09FF]/;

/** Which script a text needs: Devanagari or Bengali if it has any such letter, else Latin. */
export function scriptOf(text: string): Script {
  if (DEVANAGARI.test(text)) return 'devanagari';
  if (BENGALI.test(text)) return 'bengali';
  return 'latin';
}

/**
 * Devanagari and Bengali letters have marks above and below the line, so they get this
 * much more line height than Latin text of the same size.
 */
export const SCRIPT_LINE_HEIGHT = { latin: 1, devanagari: 1.2, bengali: 1.2 } as const;

/** Kept for monospace text (none today). */
export const Fonts = Platform.select({
  ios: { mono: 'ui-monospace' },
  default: { mono: 'monospace' },
  web: { mono: 'var(--font-mono)' },
});

/**
 * The 8-point spacing scale: 8, 12, 16, 24 and 32 between things, 20 for the side padding
 * of every screen. Sections are 24 apart; content inside a card is 12 to 16 apart.
 * `half` and `one` are only for the gap between the lines of one block of text (a name
 * and the line under it), never between controls or cards.
 */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  /** 12: between cards and tiles, and inside a card. */
  twoHalf: 12,
  /** 16: inside a card, and its padding. */
  three: 16,
  /** 20: the side padding of every screen. */
  gutter: 20,
  /** 24: between sections. */
  four: 24,
  five: 32,
} as const;

export const MaxContentWidth = 640;

/** Minimum size for anything tappable. Smaller controls make it up with hitSlop. */
export const MinTapTarget = 48;

/**
 * The three button sizes, and nothing in between:
 * - large: the one main action on a screen (Next, Save, I took it). Only one per screen.
 * - medium: secondary buttons, choice chips and segmented controls.
 * - small: inline actions (Undo, Add a reason, See history), 38 tall but tappable over 48
 *   with hitSlop.
 * Heights are minimums: with larger text a button grows instead of cutting its label.
 */
export const ButtonSizes = {
  large: { height: 56, fontSize: 18, lineHeight: 24, weight: 800, icon: 22, paddingHorizontal: 24 },
  medium: { height: 48, fontSize: 16, lineHeight: 22, weight: 700, icon: 20, paddingHorizontal: 20 },
  small: { height: 38, fontSize: 15, lineHeight: 20, weight: 700, icon: 18, paddingHorizontal: 16 },
} as const;

export type ButtonSize = keyof typeof ButtonSizes;

/** Extra tap area around a small button, so it is at least MinTapTarget tall. */
export const SmallHitSlop = { top: 5, bottom: 5, left: 4, right: 4 } as const;

/** Height of a large button. */
export const ButtonHeight = ButtonSizes.large.height;

/** The other controls, so every one of a kind is the same size. */
export const ControlSizes = {
  /** Text fields. */
  field: 56,
  /** Segmented controls and choice chips (medium). */
  segmented: 48,
  chip: 48,
  /** The smallest an option card can be; all cards in a group match the tallest. */
  optionCard: 72,
  /** The soft circle for an option card's icon. */
  optionIcon: 44,
} as const;

/** The floating tab bar: its height, and its gap from the screen edges and bottom. */
export const TabBarHeight = 70;
export const TabBarMargin = 16;

/**
 * Corner radii, and nothing else: cards 24, fields 16, chips 24, option cards 20. Buttons
 * and circles are fully round (pill), so a button's radius is half its height: 28, 24, 19.
 */
export const Radius = {
  card: 24,
  input: 16,
  chip: 24,
  option: 20,
  /** The floating tab bar. */
  tabBar: 35,
  /** Buttons, avatars and other circles. */
  pill: 999,
} as const;

/**
 * Text sizes before the user's text size setting is applied (see TextScale), as
 * size/weight: 36/900 your name and big titles, 28/900 screen titles, 21/900 the card
 * that needs you, 19/900 section titles and member names, 17/800 item names, 16/600 body,
 * 13/700 chips and labels, 12/700 tab labels.
 */
export const FontSizes = {
  display: { fontSize: 36, lineHeight: 42 },
  title: { fontSize: 28, lineHeight: 34 },
  hero: { fontSize: 21, lineHeight: 27 },
  section: { fontSize: 19, lineHeight: 25 },
  cardName: { fontSize: 19, lineHeight: 25 },
  item: { fontSize: 17, lineHeight: 23 },
  button: { fontSize: 16, lineHeight: 22 },
  /** The three button sizes (see ButtonSizes): 18/800, 16/700, 15/700. */
  buttonLarge: { fontSize: ButtonSizes.large.fontSize, lineHeight: ButtonSizes.large.lineHeight },
  buttonMedium: { fontSize: ButtonSizes.medium.fontSize, lineHeight: ButtonSizes.medium.lineHeight },
  buttonSmall: { fontSize: ButtonSizes.small.fontSize, lineHeight: ButtonSizes.small.lineHeight },
  /** One-line descriptions, e.g. under an option card's title: 14/600. */
  detail: { fontSize: 14, lineHeight: 20 },
  input: { fontSize: 16, lineHeight: 22 },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 18 },
  tabLabel: { fontSize: 12, lineHeight: 16 },
  /** The invite code. */
  code: { fontSize: 30, lineHeight: 36 },
} as const;

/**
 * Multiplies every text size, set with − and + in Personalise: 80% to 160% in steps of
 * 10%. The top sizes are for people who find small text hard.
 */
export const TextScale = {
  min: 0.8,
  max: 1.6,
  step: 0.1,
  normal: 1,
} as const;

/** A saved or stepped scale, kept inside the range and rounded to whole percents. */
export function clampTextScale(scale: number): number {
  if (!Number.isFinite(scale)) return TextScale.normal;
  const clamped = Math.min(TextScale.max, Math.max(TextScale.min, scale));
  return Math.round(clamped * 100) / 100;
}
