import { Children, type ReactNode } from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';

import {
  FontSizes,
  fontFor,
  SCRIPT_LINE_HEIGHT,
  scriptOf,
  type Script,
  type ThemeColor,
} from '@/constants/theme';
import { useFontScale, useTheme } from '@/hooks/use-theme';

export type ThemedTextType =
  | 'display'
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
  | 'buttonLarge'
  | 'buttonMedium'
  | 'buttonSmall'
  | 'detail'
  | 'tabLabel';

export type ThemedTextProps = TextProps & {
  type?: ThemedTextType;
  themeColor?: ThemeColor;
};

type Spec = { size: { fontSize: number; lineHeight: number }; weight: number };

/** Size and weight of each text type (see FontSizes). */
const TYPES: Record<ThemedTextType, Spec> = {
  display: { size: FontSizes.display, weight: 900 },
  title: { size: FontSizes.title, weight: 900 },
  hero: { size: FontSizes.hero, weight: 900 },
  cardName: { size: FontSizes.cardName, weight: 900 },
  section: { size: FontSizes.section, weight: 900 },
  item: { size: FontSizes.item, weight: 800 },
  default: { size: FontSizes.body, weight: 600 },
  defaultBold: { size: FontSizes.body, weight: 800 },
  small: { size: FontSizes.small, weight: 700 },
  smallBold: { size: FontSizes.small, weight: 800 },
  button: { size: FontSizes.button, weight: 800 },
  buttonLarge: { size: FontSizes.buttonLarge, weight: 800 },
  buttonMedium: { size: FontSizes.buttonMedium, weight: 700 },
  buttonSmall: { size: FontSizes.buttonSmall, weight: 700 },
  detail: { size: FontSizes.detail, weight: 600 },
  tabLabel: { size: FontSizes.tabLabel, weight: 700 },
};

function weightOf(value: unknown, fallback: number): number {
  if (typeof value === 'number') return value;
  if (value === 'bold') return 700;
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  return fallback;
}

/** The script of the plain strings inside the text: Hindi or Bengali if any has those letters. */
function scriptOfChildren(children: ReactNode): Script {
  const text = Children.toArray(children)
    .filter((child) => typeof child === 'string' || typeof child === 'number')
    .join('');
  return scriptOf(text);
}

/**
 * Text in the theme's colours, Nunito weights and sizes, enlarged by the Text size
 * setting. A fontWeight in `style` picks the matching font file instead of faking bold.
 * Text with Hindi or Bengali letters uses Noto Sans Devanagari or Bengali in the same
 * weight (Nunito has neither), with a little more line height for their marks. This goes
 * by the text itself, so a Hindi name shows correctly in any language.
 */
export function ThemedText({ style, type = 'default', themeColor, children, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const spec = TYPES[type];
  const flat = StyleSheet.flatten(style) ?? {};
  const weight = weightOf(flat.fontWeight, spec.weight);
  const script = scriptOfChildren(children);
  // Each weight is its own font file; a fontWeight on top would fake bold on Android.
  const font = { fontFamily: fontFor(weight, script), fontWeight: 'normal' as const };
  const lineHeight =
    (typeof flat.lineHeight === 'number' ? flat.lineHeight : spec.size.lineHeight * scale) *
    SCRIPT_LINE_HEIGHT[script];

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
        script === 'latin' ? null : { lineHeight },
      ]}
      {...rest}>
      {children}
    </Text>
  );
}
