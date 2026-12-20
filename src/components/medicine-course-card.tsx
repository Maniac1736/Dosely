import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { courseProgress } from '@/data/dose-status';
import { takenStatus } from '@/data/dose-timing';
import {
  formatCourseRange,
  formatDay,
  formatTime,
  formatWeekdayDay,
  withFoodLabel,
} from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import {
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
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { DoseSteps } from './dose-steps';
import { MedicineWarningBadge } from './health-warning';
import { MedicineIcon } from './pill-icon';
import { ThemedText } from './themed-text';

type MedicineCourseCardProps = {
  medicine: Medicine;
  /**
   * Every dose of the course so far: the due ones, plus any logged on days no longer due.
   * For "only when needed", the times it was taken.
   */
  doses: Dose[];
  now: number;
  /** Edit, Stop taking and Delete buttons. Only for the medicine's owner. */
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
  onEdit,
  onStop,
  onDelete,
}: MedicineCourseCardProps) {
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
      ? `Ongoing, since ${formatDay(start)}`
      : `${days} ${days === 1 ? 'day' : 'days'}, ${formatCourseRange(start, end)}`;
  const times = medicineTimesLabel(medicine);
  const often = scheduleLabel(medicine.schedule);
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
        <MedicineIcon id={medicine.id} form={medicine.form} />
        <ThemedText type="cardName" style={styles.factValue}>
          {medicine.name} <ThemedText type="default" themeColor="textSecondary">{strengthLabel(medicine)}</ThemedText>
        </ThemedText>
      </View>
      <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />

      <View style={styles.facts}>
        <Fact label="When" value={times} />
        {often === 'Every day' || asNeeded ? null : <Fact label="Days" value={often} />}
        <Fact label="Food" value={withFoodLabel(medicine.withFood)} />
        <Fact label="Course" value={course} />
        {stopped ? <Fact label="Stopped" value={`Stopped on ${formatWeekdayDay(stopped)}`} /> : null}
        {medicine.notes ? <Fact label="Notes" value={medicine.notes} /> : null}
      </View>

      <DoseSteps medicine={medicine} today={isoDateOf(now)} />

      <View style={styles.progress}>
        <ThemedText type="item">
          {asNeeded
            ? timesTaken === 0
              ? 'Not taken yet'
              : `Taken ${timesTaken === 1 ? 'once' : `${timesTaken} times`}`
            : due === 0
              ? 'No doses due yet'
              : `${taken} of ${due} doses taken`}
        </ThemedText>
        {due > 0 && !asNeeded ? (
          <View
            style={[styles.track, { backgroundColor: theme.onTile }]}
            accessibilityLabel={`${Math.round(ratio * 100)} percent of doses taken`}>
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
            Skipped {skipped.length} {skipped.length === 1 ? 'dose' : 'doses'}
          </ThemedText>
          {shownSkips.map((d) => (
            <ThemedText key={d.id} type="small">
              <ThemedText type="small" themeColor="textSecondary">
                {medicine.anyTime
                  ? `${formatDay(d.date)}: `
                  : `${formatDay(d.date)} at ${formatTime(d.scheduledAt)}: `}
              </ThemedText>
              {skippedLabel(d.skipReason, d.skipNote)}
            </ThemedText>
          ))}
          {skipped.length > shownSkips.length ? (
            <ThemedText type="small" themeColor="textSecondary">
              and {skipped.length - shownSkips.length} more
            </ThemedText>
          ) : null}
        </View>
      ) : null}

      {onEdit || onStop || onDelete ? (
        <View style={styles.actions}>
          {onEdit ? (
            <Button
              label="Edit"
              icon="edit"
              variant="secondary"
              size="compact"
              accessibilityLabel={`Edit ${medicine.name}`}
              onPress={onEdit}
            />
          ) : null}
          {onStop ? (
            <Button
              label="Stop taking"
              icon="stop"
              variant="secondary"
              size="compact"
              accessibilityLabel={`Stop taking ${medicine.name}`}
              onPress={onStop}
            />
          ) : null}
          {onDelete ? (
            <Button
              label="Delete"
              icon="trash"
              variant="danger"
              size="compact"
              accessibilityLabel={`Delete ${medicine.name}`}
              onPress={onDelete}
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
  const [limit, setLimit] = useState(HISTORY_PAGE_SIZE);
  return (
    <View style={styles.skips}>
      {doses.slice(-limit).reverse().map((dose) => {
        const timing = takenStatus(dose, now);
        return (
          <ThemedText key={dose.id} type="small" themeColor="textSecondary">
            {`${formatDay(dose.date)} at ${formatTime(dose.scheduledAt)} · `}
            <ThemedText type="smallBold" themeColor={timing.color}>
              {timing.label}
            </ThemedText>
          </ThemedText>
        );
      })}
      {doses.length > limit ? (
        <Button
          label="Show older doses"
          variant="secondary"
          size="compact"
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
  const byDay = new Map<string, Dose[]>();
  for (const dose of doses) {
    byDay.set(dose.date, [...(byDay.get(dose.date) ?? []), dose]);
  }
  const days = [...byDay.entries()].sort(([a], [b]) => b.localeCompare(a));
  if (days.length === 0) return null;
  const shown = days.slice(0, HISTORY_PAGE_SIZE);

  return (
    <View style={styles.skips}>
      <ThemedText type="defaultBold">Taken on</ThemedText>
      {shown.map(([date, list]) => {
        const times = list.map((d) => formatTime(d.scheduledAt)).join(', ');
        return (
          <ThemedText key={date} type="small">
            <ThemedText type="small" themeColor="textSecondary">
              {`${formatWeekdayDay(date)}: `}
            </ThemedText>
            {`${times} (${list.length})`}
          </ThemedText>
        );
      })}
      {days.length > shown.length ? (
        <ThemedText type="small" themeColor="textSecondary">
          and {days.length - shown.length} more {days.length - shown.length === 1 ? 'day' : 'days'}
        </ThemedText>
      ) : null}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.factLabel}>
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
    width: 72,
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
    gap: Spacing.two,
  },
  skips: {
    gap: Spacing.half,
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
