import { StyleSheet, View } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import type { EpisodeOutcome } from '@/data/sample-data';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

const OUTCOME_UI: Record<
  EpisodeOutcome | 'ongoing',
  { label: string; symbol: string; color: ThemeColor; background: ThemeColor }
> = {
  recovered: { label: 'Recovered', symbol: '✓', color: 'success', background: 'successSoft' },
  'partly-better': { label: 'Partly better', symbol: '◐', color: 'tint', background: 'tintSoft' },
  'no-change': {
    label: 'No change',
    symbol: '–',
    color: 'textSecondary',
    background: 'backgroundSelected',
  },
  reaction: { label: 'Reaction', symbol: '!', color: 'danger', background: 'dangerSoft' },
  ongoing: { label: 'Ongoing', symbol: '○', color: 'tint', background: 'tintSoft' },
};

/** Recovered / Partly better / No change / Reaction, or Ongoing when outcome is null. */
export function OutcomeBadge({ outcome }: { outcome: EpisodeOutcome | null }) {
  const theme = useTheme();
  const ui = OUTCOME_UI[outcome ?? 'ongoing'];

  return (
    <View
      accessibilityLabel={`Outcome: ${ui.label}`}
      style={[styles.badge, { backgroundColor: theme[ui.background] }]}>
      <ThemedText type="smallBold" themeColor={ui.color}>
        {ui.symbol} {ui.label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
});
