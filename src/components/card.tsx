import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useShadows, useTheme } from '@/hooks/use-theme';

/**
 * plain: white with a hairline. soft: soft marigold, for upcoming things. missed: soft red
 * with a red border. warning: saffron, for allergies and reactions. ink: the dark "needs
 * action" card, with a shadow.
 */
export type CardTone = 'plain' | 'soft' | 'missed' | 'warning' | 'ink';

const TONES: Record<CardTone, { fill: ThemeColor; border: ThemeColor }> = {
  plain: { fill: 'backgroundElement', border: 'border' },
  soft: { fill: 'tintSoft', border: 'tintSoft' },
  missed: { fill: 'dangerSoft', border: 'danger' },
  warning: { fill: 'warningSoft', border: 'warning' },
  ink: { fill: 'hero', border: 'hero' },
};

type CardProps = PropsWithChildren<{
  tone?: CardTone;
  /** Makes the whole card a button. */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}>;

/** A rounded card (radius 20). Flat, except the ink card, which floats. */
export function Card({
  tone = 'plain',
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
  children,
}: CardProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const ui = TONES[tone];
  const look = [
    styles.card,
    { backgroundColor: theme[ui.fill], borderColor: theme[ui.border] },
    tone === 'ink' && { borderRadius: Radius.box, boxShadow: shadows.object },
    style,
  ];

  if (!onPress) return <View style={look}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
    borderRadius: Radius.large,
    borderWidth: 1.5,
  },
  pressed: {
    opacity: 0.8,
  },
});
