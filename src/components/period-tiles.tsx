import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { TIMES_OF_DAY, timeOfDay, toLocalIsoDateTime, type TimeOfDay } from '@/data/format';
import type { Dose } from '@/data/types';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { PeriodIcon } from './illustrations';
import { StatusBadge, type BadgeStatus } from './status-badge';
import { ThemedText } from './themed-text';
import { timelineStatus } from './timeline-item';

/**
 * Today as three tiles, Morning / Afternoon / Night, like the compartments of a medicine
 * box: how many doses each holds, with ✓ once they are all taken and ! if one was missed.
 * The part of the day it is now is marigold. Any-time doses are not in a compartment.
 */
export function PeriodTiles({ doses, now, graceMinutes }: { doses: Dose[]; now: number; graceMinutes: number }) {
  const theme = useTheme();
  const scale = useFontScale();
  const current = timeOfDay(toLocalIsoDateTime(new Date(now)));
  const timed = doses.filter((d) => !d.medicine.anyTime);

  return (
    <View style={styles.row}>
      {TIMES_OF_DAY.map((period) => {
        const inPeriod = timed.filter((d) => timeOfDay(d.scheduledAt) === period);
        const statuses = inPeriod.map((d) => timelineStatus(d, now, graceMinutes));
        const mark: BadgeStatus | null = statuses.includes('missed')
          ? 'missed'
          : statuses.length > 0 && statuses.every((s) => s === 'taken')
            ? 'taken'
            : null;
        const count =
          inPeriod.length === 0 ? 'No doses' : `${inPeriod.length} ${inPeriod.length === 1 ? 'dose' : 'doses'}`;
        const selected = period === current;
        const state = mark === 'missed' ? ', one missed' : mark === 'taken' ? ', all taken' : '';

        return (
          <View
            key={period}
            accessible
            accessibilityLabel={`${period}${selected ? ', now' : ''}: ${count}${state}`}
            style={[
              styles.tile,
              { backgroundColor: selected ? theme.primary : theme.backgroundElement },
            ]}>
            {mark ? (
              <View style={styles.mark}>
                <StatusBadge status={mark} variant="mark" size={20} />
              </View>
            ) : null}
            <PeriodIcon period={period} size={30 * Math.min(scale, 1.15)} color={iconColor(period, selected, theme)} />
            <ThemedText type="defaultBold" themeColor={selected ? 'onPrimary' : 'text'} numberOfLines={1} adjustsFontSizeToFit>
              {period}
            </ThemedText>
            <ThemedText type="small" themeColor={selected ? 'onPrimary' : 'textSecondary'}>
              {count}
            </ThemedText>
          </View>
        );
      })}
    </View>
  );
}

function iconColor(
  period: TimeOfDay,
  selected: boolean,
  theme: { onPrimary: string; sun: string; text: string }
): string {
  if (selected) return theme.onPrimary;
  return period === 'Night' ? theme.text : theme.sun;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
  },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.large,
  },
  mark: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
  },
});
