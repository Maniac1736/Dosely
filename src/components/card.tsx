import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { SurfaceContext } from '@/hooks/use-surface';
import { useShadows, useTheme } from '@/hooks/use-theme';

/**
 * plain: a soft grey tile. soft: soft marigold, for highlights. missed: soft red.
 * warning: saffron, for allergies and reactions. raised: the floating white card for the
 * dose that needs you, the only card with a shadow. No card has an outline.
 */
export type CardTone = 'plain' | 'soft' | 'missed' | 'warning' | 'raised';

const TONES: Record<CardTone, ThemeColor> = {
  plain: 'backgroundElement',
  soft: 'tintSoft',
  missed: 'dangerSoft',
  warning: 'warningSoft',
  raised: 'surface',
};

type CardProps = PropsWithChildren<{
  tone?: CardTone;
  /** Makes the whole card a button. */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}>;

/**
 * A rounded card (radius 24) on a soft fill. Controls inside it switch to a contrasting
 * fill (see SurfaceContext); the raised card counts as the page.
 */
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
  const raised = tone === 'raised';
  const look = [
    styles.card,
    { backgroundColor: theme[TONES[tone]] },
    raised && { borderRadius: Radius.card, boxShadow: shadows.object },
    style,
  ];
  const inside = <SurfaceContext value={raised ? 'page' : 'tile'}>{children}</SurfaceContext>;

  if (!onPress) return <View style={look}>{inside}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && styles.pressed]}>
      {inside}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    gap: Spacing.twoHalf,
    borderRadius: Radius.card,
  },
  pressed: {
    opacity: 0.8,
  },
});
