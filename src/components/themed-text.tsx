import { StyleSheet, Text, type TextProps } from 'react-native';

import { FontSizes, type ThemeColor } from '@/constants/theme';
import { useFontScale, useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'defaultBold' | 'title' | 'subtitle' | 'small' | 'smallBold' | 'button';
  themeColor?: ThemeColor;
};

const SIZES = {
  small: FontSizes.small,
  smallBold: FontSizes.small,
  default: FontSizes.default,
  defaultBold: FontSizes.default,
  title: FontSizes.title,
  subtitle: FontSizes.subtitle,
  button: FontSizes.button,
} as const;

/** Text in the theme's colours and sizes, enlarged by the Text size setting. */
export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const size = SIZES[type];

  return (
    <Text
      style={[
        { color: theme[themeColor ?? 'text'] },
        styles[type],
        { fontSize: size.fontSize * scale, lineHeight: size.lineHeight * scale },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  small: { fontWeight: 500 },
  smallBold: { fontWeight: 700 },
  default: { fontWeight: 500 },
  defaultBold: { fontWeight: 700 },
  title: { fontWeight: 700 },
  subtitle: { fontWeight: 700 },
  button: { fontWeight: 700 },
});
