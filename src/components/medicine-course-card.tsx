import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { courseProgress } from '@/data/dose-status';
import { formatCourseRange, formatDay, formatTime, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { courseEndDate, medicineTimesLabel, repeatLabel } from '@/data/schedule';
import { useSession } from '@/data/session';
import { skippedLabel } from '@/data/skip-reasons';
import type { Dose, Medicine } from '@/data/types';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { MedicineWarningBadge } from './health-warning';
import { ThemedText } from './themed-text';

type MedicineCourseCardProps = {
  medicine: Medicine;
  /** Every dose of the course so far. */
  doses: Dose[];
  now: number;
  /** Shows an Edit button. Only for the medicine's owner. */
  onEdit?: () => void;
};

/** Name, strength, timing, food, course length, notes and how regularly it was taken. */
export function MedicineCourseCard({ medicine, doses, now, onEdit }: MedicineCourseCardProps) {
  const theme = useTheme();
  const trackFill = useControlFill('neutralSoft');
  const { members } = useSession();
  const start = medicine.startDate;
  const end = courseEndDate(medicine);
  const days = medicine.durationDays;
  const course =
    end === null || days === null
      ? `Ongoing, since ${formatDay(start)}`
      : `${days} ${days === 1 ? 'day' : 'days'}, ${formatCourseRange(start, end)}`;
  const times = medicineTimesLabel(medicine);
  const repeat = repeatLabel(medicine);
  const { taken, due } = courseProgress(doses, now);
  const ratio = due === 0 ? 0 : taken / due;
  // Newest first; long ongoing courses show only the latest few.
  const skipped = doses.filter((d) => d.status === 'skipped').reverse();
  const shownSkips = skipped.slice(0, MAX_SKIPS_SHOWN);

  return (
    <Card style={styles.card}>
      <ThemedText type="cardName">
        {medicine.name} <ThemedText type="default" themeColor="textSecondary">{medicine.strength}</ThemedText>
      </ThemedText>
      <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />

      <View style={styles.facts}>
        <Fact label="When" value={times} />
        {repeat === 'Every day' ? null : <Fact label="Days" value={repeat} />}
        <Fact label="Food" value={withFoodLabel(medicine.withFood)} />
        <Fact label="Course" value={course} />
        {medicine.notes ? <Fact label="Notes" value={medicine.notes} /> : null}
      </View>

      <View style={styles.progress}>
        <ThemedText type="item">
          {due === 0 ? 'No doses due yet' : `${taken} of ${due} doses taken`}
        </ThemedText>
        {due > 0 ? (
          <View
            style={[styles.track, { backgroundColor: theme[trackFill] }]}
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

      {onEdit ? <Button label="Edit medicine" variant="secondary" onPress={onEdit} /> : null}
    </Card>
  );
}

const MAX_SKIPS_SHOWN = 5;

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
