import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing } from '@/constants/theme';
import { addDays, formatDay, toLocalIsoDate, weekdayName } from '@/data/format';
import { isDueOn, isValidIsoDate, weekdayOf, type DueFields } from '@/data/schedule';
import { useControlFill } from '@/hooks/use-surface';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

const DAYS_SHOWN = 14;

type RepeatPreviewProps = {
  /** The schedule being typed in. Nothing is shown until the start date is a real date. */
  schedule: DueFields;
};

/**
 * The next two weeks as a small calendar, with a pill on each day the medicine is taken,
 * so people can check "every other day" or "Mon, Wed and Fri" before saving.
 */
export function RepeatPreview({ schedule }: RepeatPreviewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scale = useFontScale();
  const offFill = theme[useControlFill('backgroundElement')];
  if (!isValidIsoDate(schedule.startDate)) return null;

  const today = toLocalIsoDate(new Date());
  const from = schedule.startDate > today ? schedule.startDate : today;
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => {
    const date = addDays(from, i);
    return { date, on: isDueOn(schedule, date) };
  });
  const onDays = days.filter((d) => d.on);
  const summary =
    onDays.length === 0
      ? t('repeatPreview.none')
      : t('repeatPreview.summary', { count: onDays.length, days: DAYS_SHOWN });

  return (
    <View
      style={styles.root}
      accessible
      accessibilityLabel={`${summary} ${onDays.map((d) => formatDay(t, d.date)).join(t('list.separator'))}.`}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {from === today ? t('repeatPreview.next2Weeks') : t('repeatPreview.from', { date: formatDay(t, from) })}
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
                {weekdayName(t, weekdayOf(date), 'narrow')}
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
