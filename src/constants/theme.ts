/**
 * Dosely colours. Teal is the main colour; text sizes and contrast are chosen to be
 * easy to read for older users. Every colour exists in both light and dark mode.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#10292B',
    textSecondary: '#4A6163',
    background: '#F3F8F7',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#DDF2EF',
    border: '#D3E2E0',
    tint: '#0F766E',
    tintSoft: '#DDF2EF',
    onTint: '#FFFFFF',
    success: '#15803D',
    successSoft: '#DCFCE7',
    warning: '#B45309',
    warningSoft: '#FEF3C7',
    danger: '#B91C1C',
    dangerSoft: '#FEE2E2',
  },
  dark: {
    text: '#EAF4F3',
    textSecondary: '#A3BCBA',
    background: '#0B1A1B',
    backgroundElement: '#132729',
    backgroundSelected: '#15403D',
    border: '#24403F',
    tint: '#2DD4BF',
    tintSoft: '#15403D',
    onTint: '#04201D',
    success: '#4ADE80',
    successSoft: '#143A24',
    warning: '#FBBF24',
    warningSoft: '#3F2E0A',
    danger: '#F87171',
    dangerSoft: '#3D1717',
  },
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
  small: 12,
  medium: 16,
  large: 24,
  pill: 999,
} as const;
