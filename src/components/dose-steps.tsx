import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { addDays, formatCourseRange } from '@/data/format';
import { courseEndDate, stepOn } from '@/data/schedule';
import type { Medicine } from '@/data/types';
import { useControlFill } from '@/hooks/use-surface';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type StepState = 'done' | 'now' | 'later';

const MARK: Record<StepState, { symbol: string; fill: ThemeColor; text: ThemeColor }> = {
  done: { symbol: '✓', fill: 'success', text: 'onStatus' },
  now: { symbol: '●', fill: 'primary', text: 'onPrimary' },
  later: { symbol: '', fill: 'backgroundElement', text: 'textSecondary' },
};

/**
 * A changing (tapering) dose as a stepped list: each step's amount and days, with ✓ on the
 * steps already done and ● on the one reached today. Nothing for a single dose.
 */
export function DoseSteps({ medicine, today }: { medicine: Medicine; today: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scale = useFontScale();
  const laterFill = useControlFill('backgroundElement');
  if (medicine.doseSteps.length === 0) return null;

  const end = courseEndDate(medicine);
  const reached = stepOn(medicine, today);
  const finished = end !== null && today > end;
  const rows = medicine.doseSteps.map((step, index) => {
    // Days before this step: the days of the steps ahead of it.
    const before = medicine.doseSteps.slice(0, index).reduce((sum, s) => sum + s.days, 0);
    const from = addDays(medicine.startDate, before);
    const to = addDays(from, step.days - 1);
    const state: StepState =
      finished || (reached && index < reached.index)
        ? 'done'
        : reached && index === reached.index
          ? 'now'
          : 'later';
    return { step, index, from, to, state };
  });
  const size = 26 * Math.min(scale, 1.15);

  return (
    <View style={styles.root}>
      <ThemedText type="defaultBold">{t('doseSteps.title')}</ThemedText>
      {rows.map(({ step, index, from: start, to, state }) => {
        const ui = MARK[state];
        // The amount stays as typed (or as read from the prescription).
        const amountFor = t('doseSteps.amountFor', { amount: step.amount, count: step.days });
        const range = formatCourseRange(t, start, to);
        const reachedLine =
          state === 'now' && reached
            ? t('doseSteps.dayOfToday', { day: reached.dayInStep, total: step.days })
            : null;
        return (
          <View
            key={index}
            style={styles.row}
            accessible
            accessibilityLabel={t('doseSteps.stepLabel', {
              number: index + 1,
              amountFor,
              range,
              state: reachedLine ?? t(`doseSteps.state.${state}`),
            })}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.mark,
                  {
                    width: size,
                    height: size,
                    backgroundColor: theme[state === 'later' ? laterFill : ui.fill],
                    borderColor: state === 'later' ? theme.borderStrong : theme[ui.fill],
                  },
                ]}>
                <ThemedText type="smallBold" themeColor={ui.text}>
                  {ui.symbol}
                </ThemedText>
              </View>
              {index < rows.length - 1 ? (
                <View
                  style={[
                    styles.line,
                    { backgroundColor: state === 'done' ? theme.success : theme.borderStrong },
                  ]}
                />
              ) : null}
            </View>
            <View style={styles.text}>
              <ThemedText type={state === 'now' ? 'defaultBold' : 'default'}>
                {amountFor}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {range}
              </ThemedText>
              {reachedLine ? (
                <ThemedText type="smallBold" themeColor="onTintSoft">
                  {reachedLine}
                </ThemedText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
  },
  rail: {
    alignItems: 'center',
  },
  mark: {
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: {
    flex: 1,
    width: 2,
    marginVertical: Spacing.half,
    minHeight: Spacing.three,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
    paddingBottom: Spacing.two,
  },
});
