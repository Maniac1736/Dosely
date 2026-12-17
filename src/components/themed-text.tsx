import { StyleSheet, Text, type TextProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'defaultBold' | 'title' | 'subtitle' | 'small' | 'smallBold' | 'button';
  themeColor?: ThemeColor;
};

/** Text sizes are deliberately large: the smallest is 17px. */
export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  small: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: 500,
  },
  smallBold: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: 700,
  },
  default: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: 500,
  },
  defaultBold: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: 700,
  },
  title: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: 700,
  },
  subtitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: 700,
  },
  button: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 700,
  },
});
