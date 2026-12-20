import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { addDays, formatDay, toLocalIsoDate } from '@/data/format';
import { isActiveOn, isValidIsoDate, weekdayOf } from '@/data/schedule';
import type { Medicine } from '@/data/types';
import { useControlFill } from '@/hooks/use-surface';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

const DAYS_SHOWN = 14;
const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

type RepeatPreviewProps = {
  /** The schedule being typed in. Nothing is shown until the start date is a real date. */
  schedule: Pick<Medicine, 'startDate' | 'durationDays' | 'everyDays' | 'weekdays'>;
};

/**
 * The next two weeks as a small calendar, with a pill on each day the medicine is taken,
 * so people can check "every other day" or "Mon, Wed and Fri" before saving.
 */
export function RepeatPreview({ schedule }: RepeatPreviewProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const offFill = theme[useControlFill('backgroundElement')];
  if (!isValidIsoDate(schedule.startDate)) return null;

  const today = toLocalIsoDate(new Date());
  const from = schedule.startDate > today ? schedule.startDate : today;
  const medicine = { ...schedule } as Medicine;
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => {
    const date = addDays(from, i);
    return { date, on: isActiveOn(medicine, date) };
  });
  const onDays = days.filter((d) => d.on);
  const summary =
    onDays.length === 0
      ? 'No doses in the next 2 weeks.'
      : `Doses on ${onDays.length} of the next ${DAYS_SHOWN} days.`;

  return (
    <View
      style={styles.root}
      accessible
      accessibilityLabel={`${summary} ${onDays.map((d) => formatDay(d.date)).join(', ')}.`}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {from === today ? 'Next 2 weeks' : `2 weeks from ${formatDay(from)}`}
      </ThemedText>
      <View style={styles.grid}>
        {days.map(({ date, on }) => (
          <View key={date} style={styles.slot}>
            <View
              style={[
                styles.cell,
                { minHeight: 58 * scale, backgroundColor: on ? theme.primary : offFill },
              ]}>
              <ThemedText type="small" themeColor={on ? 'onPrimary' : 'textSecondary'}>
                {LETTERS[weekdayOf(date)]}
              </ThemedText>
              <ThemedText type="smallBold" themeColor={on ? 'onPrimary' : 'text'}>
                {Number(date.slice(8))}
              </ThemedText>
              {on ? <Icon name="pill" size={14 * scale} color={theme.onPrimary} /> : null}
            </View>
          </View>
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {summary}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.two,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Spacing.one,
  },
  slot: {
    width: `${100 / 7}%`,
    paddingHorizontal: 2,
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.one,
    borderRadius: Radius.small,
  },
});
