import { Children, type ReactNode } from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';

import { DEVANAGARI, FontSizes, fontFor, type ThemeColor } from '@/constants/theme';
import { useFontScale, useTheme } from '@/hooks/use-theme';

export type ThemedTextType =
  | 'title'
  | 'hero'
  | 'cardName'
  | 'section'
  | 'item'
  | 'default'
  | 'defaultBold'
  | 'small'
  | 'smallBold'
  | 'button'
  | 'tabLabel'
  // Older names, kept while screens move to the new scale.
  | 'subtitle'
  | 'name'
  | 'answer';

export type ThemedTextProps = TextProps & {
  type?: ThemedTextType;
  themeColor?: ThemeColor;
};

type Spec = { size: { fontSize: number; lineHeight: number }; weight: number };

/** Size and weight of each text type (see FontSizes). */
const TYPES: Record<ThemedTextType, Spec> = {
  title: { size: FontSizes.title, weight: 800 },
  hero: { size: FontSizes.hero, weight: 800 },
  cardName: { size: FontSizes.cardName, weight: 800 },
  section: { size: FontSizes.section, weight: 800 },
  item: { size: FontSizes.item, weight: 700 },
  default: { size: FontSizes.body, weight: 500 },
  defaultBold: { size: FontSizes.body, weight: 700 },
  small: { size: FontSizes.small, weight: 500 },
  smallBold: { size: FontSizes.small, weight: 700 },
  button: { size: FontSizes.button, weight: 700 },
  tabLabel: { size: FontSizes.tabLabel, weight: 600 },
  subtitle: { size: FontSizes.section, weight: 800 },
  name: { size: FontSizes.cardName, weight: 800 },
  answer: { size: FontSizes.hero, weight: 800 },
};

function weightOf(value: unknown, fallback: number): number {
  if (typeof value === 'number') return value;
  if (value === 'bold') return 700;
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  return fallback;
}

/** True when the text (or any plain string inside it) has Devanagari letters. */
function hasDevanagari(children: ReactNode): boolean {
  return Children.toArray(children).some(
    (child) => (typeof child === 'string' || typeof child === 'number') && DEVANAGARI.test(String(child))
  );
}

/**
 * Text in the theme's colours, Figtree weights and sizes, enlarged by the Text size
 * setting. A fontWeight in `style` picks the matching font file instead of faking bold.
 * Hindi (Devanagari) text uses the system font, since Figtree has no Devanagari.
 */
export function ThemedText({ style, type = 'default', themeColor, children, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const spec = TYPES[type];
  const flat = StyleSheet.flatten(style) ?? {};
  const weight = weightOf(flat.fontWeight, spec.weight);
  const font = hasDevanagari(children)
    ? // The system font, at a real weight (it has bold files of its own).
      { fontFamily: undefined, fontWeight: String(Math.min(weight, 700)) as '400' }
    : // Each weight is its own font file; a fontWeight on top would fake bold on Android.
      { fontFamily: fontFor(weight), fontWeight: 'normal' as const };

  return (
    <Text
      style={[
        { color: theme[themeColor ?? 'text'] },
        {
          fontSize: spec.size.fontSize * scale,
          lineHeight: spec.size.lineHeight * scale,
        },
        style,
        font,
      ]}
      {...rest}>
      {children}
    </Text>
  );
}
