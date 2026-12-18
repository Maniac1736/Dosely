import { StyleSheet, View } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import type { EpisodeState } from '@/data/episodes';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

const STATE_UI: Record<
  EpisodeState,
  { label: string; symbol: string; color: ThemeColor; background: ThemeColor; edge: ThemeColor }
> = {
  ongoing: { label: 'Ongoing', symbol: '●', color: 'tint', background: 'tintSoft', edge: 'tint' },
  upcoming: { label: 'Starts soon', symbol: '○', color: 'tint', background: 'tintSoft', edge: 'tint' },
  finished: {
    label: 'Finished',
    symbol: '✓',
    color: 'text',
    background: 'neutralSoft',
    edge: 'neutral',
  },
};

/** "● Ongoing", "○ Starts soon" or "✓ Finished": symbol and words, not only colour. */
export function EpisodeStateBadge({ state }: { state: EpisodeState }) {
  const theme = useTheme();
  const ui = STATE_UI[state];

  return (
    <View
      style={[styles.badge, { backgroundColor: theme[ui.background], borderLeftColor: theme[ui.edge] }]}>
      <ThemedText type="smallBold" themeColor={ui.color}>
        {ui.symbol} {ui.label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.small,
    borderLeftWidth: 4,
  },
});
