import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';
import type { TimelineStatus } from './timeline-item';

const SEGMENT: Record<TimelineStatus, ThemeColor> = {
  taken: 'success',
  missed: 'danger',
  skipped: 'textFaint',
  due: 'border',
  upcoming: 'border',
};

/**
 * "How am I doing today?": one short bar per dose, in time order (green taken, red
 * missed, grey skipped, empty still to come), and "2 of 4 taken today" in words.
 */
export function DayProgress({ statuses }: { statuses: TimelineStatus[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const total = statuses.length;
  const taken = statuses.filter((s) => s === 'taken').length;
  const missed = statuses.filter((s) => s === 'missed').length;
  const words = t('memberDay.taken', { taken, total });

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={missed > 0 ? t('dayProgress.withMissed', { words, count: missed }) : words}
      accessibilityValue={{ min: 0, max: total, now: taken }}>
      <View style={styles.segments}>
        {statuses.map((status, i) => (
          <View key={i} style={[styles.segment, { backgroundColor: theme[SEGMENT[status]] }]} />
        ))}
      </View>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.words}>
        {words}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  segments: {
    flexDirection: 'row',
    gap: Spacing.one,
    flexShrink: 1,
    maxWidth: '45%',
  },
  segment: {
    width: 22,
    flexShrink: 1,
    height: 6,
    borderRadius: Radius.pill,
  },
  words: {
    flexShrink: 1,
  },
});
