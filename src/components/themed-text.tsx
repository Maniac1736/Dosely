import { StyleSheet, Text, type TextProps } from 'react-native';

import { FontSizes, fontFor, type ThemeColor } from '@/constants/theme';
import { useFontScale, useTheme } from '@/hooks/use-theme';

export type ThemedTextType =
  | 'default'
  | 'defaultBold'
  | 'title'
  | 'subtitle'
  | 'name'
  | 'answer'
  | 'small'
  | 'smallBold'
  | 'button';

export type ThemedTextProps = TextProps & {
  type?: ThemedTextType;
  themeColor?: ThemeColor;
};

/** Size, typeface role (Baloo 2 display or Mukta body) and weight for each text type. */
const TYPES: Record<
  ThemedTextType,
  { size: { fontSize: number; lineHeight: number }; role: 'display' | 'body'; weight: number }
> = {
  small: { size: FontSizes.small, role: 'body', weight: 500 },
  smallBold: { size: FontSizes.small, role: 'body', weight: 700 },
  default: { size: FontSizes.default, role: 'body', weight: 400 },
  defaultBold: { size: FontSizes.default, role: 'body', weight: 700 },
  button: { size: FontSizes.button, role: 'body', weight: 700 },
  subtitle: { size: FontSizes.subtitle, role: 'display', weight: 600 },
  name: { size: FontSizes.name, role: 'display', weight: 600 },
  answer: { size: FontSizes.answer, role: 'display', weight: 700 },
  title: { size: FontSizes.title, role: 'display', weight: 700 },
};

function weightOf(value: unknown, fallback: number): number {
  if (typeof value === 'number') return value;
  if (value === 'bold') return 700;
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  return fallback;
}

/**
 * Text in the theme's colours, typefaces and sizes, enlarged by the Text size setting.
 * A fontWeight in `style` picks the matching font file instead of faking bold.
 */
export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const spec = TYPES[type];
  const flat = StyleSheet.flatten(style) ?? {};
  const fontFamily = fontFor(spec.role, weightOf(flat.fontWeight, spec.weight));

  return (
    <Text
      style={[
        { color: theme[themeColor ?? 'text'] },
        {
          fontSize: spec.size.fontSize * scale,
          lineHeight: spec.size.lineHeight * scale,
        },
        style,
        // Each weight is its own font file; a fontWeight on top would fake bold on Android.
        { fontFamily, fontWeight: 'normal' },
      ]}
      {...rest}
    />
  );
}
