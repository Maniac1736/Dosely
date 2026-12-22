import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { courseProgress } from '@/data/dose-status';
import { takenTiming } from '@/data/dose-timing';
import {
  formatCourseRange,
  formatDay,
  formatTime,
  formatWeekdayDay,
  withFoodLabel,
} from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import {
  isEveryDay,
  isoDateOf,
  lastDueDate,
  medicineTimesLabel,
  scheduleLabel,
  stoppedOn,
  strengthLabel,
} from '@/data/schedule';
import { useSession } from '@/data/session';
import { skippedLabel } from '@/data/skip-reasons';
import type { Dose, Medicine } from '@/data/types';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { AddSkipReason } from './add-skip-reason';
import { Button } from './button';
import { Card } from './card';
import { DoseSteps } from './dose-steps';
import { MedicineWarningBadge } from './health-warning';
import { Icon } from './icon';
import { MedicineIcon } from './medicine-icon';
import { ThemedText } from './themed-text';

type MedicineCourseCardProps = {
  medicine: Medicine;
  /**
   * Every dose of the course so far: the due ones, plus any logged on days no longer due.
   * For "only when needed", the times it was taken.
   */
  doses: Dose[];
  now: number;
  /** "Add a reason" on doses skipped without one. Only for the medicine's owner. */
  canAddSkipReason?: boolean;
  /** Edit and Stop taking buttons, and a bin by the name. Only for the medicine's owner. */
  onEdit?: () => void;
  /** Left out when it can't be stopped (not started, finished or stopped already). */
  onStop?: () => void;
  onDelete?: () => void;
};

/**
 * Name, strength, timing, food, course length, notes, the dose steps of a changing dose,
 * and how regularly it was taken. Only due days count: a day the schedule skips is never
 * missed, and "only when needed" shows how many times it was taken instead.
 */
export function MedicineCourseCard({
  medicine,
  doses,
  now,
  canAddSkipReason = false,
  onEdit,
  onStop,
  onDelete,
}: MedicineCourseCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { members } = useSession();
  const start = medicine.startDate;
  // The course ends on its last due day: "Mon, Wed and Fri for 10 days" ends on a Friday.
  const end = lastDueDate(medicine);
  const days = medicine.durationDays;
  const asNeeded = medicine.schedule.type === 'asNeeded';
  const stopped = stoppedOn(medicine);
  const course =
    end === null || days === null
      ? t('courseCard.ongoingSince', { date: formatDay(t, start) })
      : t('courseCard.daysRange', { count: days, range: formatCourseRange(t, start, end) });
  const times = medicineTimesLabel(t, medicine);
  const often = scheduleLabel(t, medicine.schedule);
  const { taken, due } = courseProgress(doses, now);
  const takenDoses = doses.filter((d) => d.status === 'taken');
  const timesTaken = takenDoses.length;
  const ratio = due === 0 ? 0 : taken / due;
  // Newest first; long ongoing courses show only the latest few.
  const skipped = doses.filter((d) => d.status === 'skipped').reverse();
  const shownSkips = skipped.slice(0, MAX_SKIPS_SHOWN);

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <MedicineIcon id={medicine.id} />
        <ThemedText type="cardName" style={styles.factValue}>
          {medicine.name} <ThemedText type="default" themeColor="textSecondary">{strengthLabel(t, medicine)}</ThemedText>
        </ThemedText>
        {onDelete ? (
          // A round bin by the name, so Edit and Stop taking keep one line below.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('courseCard.deleteLabel', { medicine: medicine.name })}
            onPress={onDelete}
            style={({ pressed }) => [
              styles.delete,
              { backgroundColor: theme.dangerSoft },
              pressed && styles.pressed,
            ]}>
            <Icon name="trash" size={22} color={theme.dangerText} />
          </Pressable>
        ) : null}
      </View>
      <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />

      <View style={styles.facts}>
        <Fact label={t('courseCard.when')} value={times} />
        {isEveryDay(medicine.schedule) || asNeeded ? null : (
          <Fact label={t('courseCard.days')} value={often} />
        )}
        <Fact label={t('courseCard.food')} value={withFoodLabel(t, medicine.withFood)} />
        <Fact label={t('courseCard.course')} value={course} />
        {stopped ? (
          <Fact
            label={t('courseCard.stopped')}
            value={t('courseCard.stoppedOn', { date: formatWeekdayDay(t, stopped) })}
          />
        ) : null}
        {medicine.notes ? <Fact label={t('courseCard.notes')} value={medicine.notes} /> : null}
      </View>

      <DoseSteps medicine={medicine} today={isoDateOf(now)} />

      <View style={styles.progress}>
        <ThemedText type="item">
          {asNeeded
            ? timesTaken === 0
              ? t('courseCard.notTakenYet')
              : t('courseCard.takenTimes', { count: timesTaken })
            : due === 0
              ? t('courseCard.noneDueYet')
              : t('courseCard.takenOfDue', { taken, count: due })}
        </ThemedText>
        {due > 0 && !asNeeded ? (
          <View
            style={[styles.track, { backgroundColor: theme.onTile }]}
            accessibilityLabel={t('courseCard.percentTaken', { percent: Math.round(ratio * 100) })}>
            <View
              style={[
                styles.fill,
                {
                  width: `${ratio * 100}%`,
                  backgroundColor: ratio >= 0.9 ? theme.success : theme.primary,
                },
              ]}
            />
          </View>
        ) : null}
      </View>

      {asNeeded ? (
        <TakenByDay doses={takenDoses} />
      ) : !medicine.anyTime && timesTaken > 0 ? (
        <TakenTimes doses={takenDoses} now={now} />
      ) : null}

      {skipped.length > 0 ? (
        <View style={styles.skips}>
          <ThemedText type="defaultBold">
            {t('courseCard.skippedDoses', { count: skipped.length })}
          </ThemedText>
          {shownSkips.map((d) => (
            <View key={d.id} style={styles.skip}>
              <ThemedText type="small">
                <ThemedText type="small" themeColor="textSecondary">
                  {medicine.anyTime
                    ? t('courseCard.dayPrefix', { date: formatDay(t, d.date) })
                    : t('courseCard.dayTimePrefix', {
                        date: formatDay(t, d.date),
                        time: formatTime(t, d.scheduledAt),
                      })}
                </ThemedText>
                {skippedLabel(t, d.skipReason, d.skipNote)}
              </ThemedText>
              {canAddSkipReason && !d.skipReason ? <AddSkipReason dose={d} /> : null}
            </View>
          ))}
          {skipped.length > shownSkips.length ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('courseCard.andMore', { count: skipped.length - shownSkips.length })}
            </ThemedText>
          ) : null}
        </View>
      ) : null}

      {onEdit || onStop ? (
        <View style={styles.actions}>
          {onEdit ? (
            <Button
              label={t('common.edit')}
              icon="edit"
              variant="secondary"
              size="medium"
              fit
              accessibilityLabel={t('courseCard.editLabel', { medicine: medicine.name })}
              onPress={onEdit}
            />
          ) : null}
          {onStop ? (
            <Button
              label={t('medicineActions.stop')}
              icon="stop"
              variant="secondary"
              size="medium"
              fit
              accessibilityLabel={t('medicineActions.stopQuestion', { medicine: medicine.name })}
              onPress={onStop}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const MAX_SKIPS_SHOWN = 5;
const HISTORY_PAGE_SIZE = 7;

function TakenTimes({ doses, now }: { doses: Dose[]; now: number }) {
  const { t } = useTranslation();
  const [limit, setLimit] = useState(HISTORY_PAGE_SIZE);
  return (
    <View style={styles.skips}>
      {doses.slice(-limit).reverse().map((dose) => {
        const timing = takenTiming(t, dose.minutesOffset);
        return (
          <ThemedText key={dose.id} type="small" themeColor="textSecondary">
            {t('courseCard.dayTimeDot', { date: formatDay(t, dose.date), time: formatTime(t, dose.scheduledAt) })}
            <ThemedText type="smallBold" themeColor={timing.color}>
              {timing.label}
            </ThemedText>
          </ThemedText>
        );
      })}
      {doses.length > limit ? (
        <Button
          label={t('courseCard.showOlder')}
          variant="secondary"
          size="medium"
          fit
          onPress={() => setLimit((count) => count + HISTORY_PAGE_SIZE)}
        />
      ) : null}
    </View>
  );
}

/**
 * For "only when needed": the times it was taken, day by day, newest day first, e.g. "Sun,
 * 20 Dec: 9:10 AM, 2:45 PM, 8:30 PM (3)". Long courses show only the latest days.
 */
function TakenByDay({ doses }: { doses: Dose[] }) {
  const { t } = useTranslation();
  const byDay = new Map<string, Dose[]>();
  for (const dose of doses) {
    byDay.set(dose.date, [...(byDay.get(dose.date) ?? []), dose]);
  }
  const days = [...byDay.entries()].sort(([a], [b]) => b.localeCompare(a));
  if (days.length === 0) return null;
  const shown = days.slice(0, HISTORY_PAGE_SIZE);

  return (
    <View style={styles.skips}>
      <ThemedText type="defaultBold">{t('courseCard.takenOn')}</ThemedText>
      {shown.map(([date, list]) => {
        const times = list.map((d) => formatTime(t, d.scheduledAt)).join(t('list.separator'));
        return (
          <ThemedText key={date} type="small">
            <ThemedText type="small" themeColor="textSecondary">
              {t('courseCard.dayPrefix', { date: formatWeekdayDay(t, date) })}
            </ThemedText>
            {t('courseCard.timesCount', { times, count: list.length })}
          </ThemedText>
        );
      })}
      {days.length > shown.length ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('courseCard.andMoreDays', { count: days.length - shown.length })}
        </ThemedText>
      ) : null}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  // Wider with larger text, so labels like "Traitement" or "Notizen" fit.
  const scale = useFontScale();
  return (
    <View style={styles.fact}>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={[styles.factLabel, { width: 84 * scale }]}>
        {label}
      </ThemedText>
      <ThemedText style={styles.factValue}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.gutter,
    gap: Spacing.three,
  },
  heading: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
  facts: {
    gap: Spacing.one,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  factLabel: {
    flexShrink: 0,
  },
  factValue: {
    flex: 1,
  },
  progress: {
    gap: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
  delete: {
    width: MinTapTarget,
    height: MinTapTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  skips: {
    gap: Spacing.half,
  },
  skip: {
    alignItems: 'flex-start',
    gap: Spacing.one,
  },
  track: {
    height: 10,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
});
