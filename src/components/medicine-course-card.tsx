import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { courseProgress } from '@/data/dose-status';
import { addDays, formatCourseRange, formatDay, formatTime, withFoodLabel } from '@/data/format';
import type { DoseLog, Medicine } from '@/data/sample-data';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

/** Courses this long are treated as long-term medicine rather than a fixed course. */
const LONG_TERM_DAYS = 90;

type MedicineCourseCardProps = {
  medicine: Medicine;
  /** Start of the course if the medicine has no startDate of its own. */
  episodeStartDate: string;
  /** Logged doses for this medicine. */
  doses: DoseLog[];
  now: number;
};

/** Name, strength, timing, food, course length and how regularly it was taken. */
export function MedicineCourseCard({ medicine, episodeStartDate, doses, now }: MedicineCourseCardProps) {
  const theme = useTheme();
  const start = medicine.startDate ?? episodeStartDate;
  const end = addDays(start, medicine.durationDays - 1);
  const course =
    medicine.durationDays >= LONG_TERM_DAYS
      ? `Long-term, since ${formatDay(start)}`
      : `${medicine.durationDays} ${medicine.durationDays === 1 ? 'day' : 'days'}, ${formatCourseRange(start, end)}`;
  const times = medicine.times.map((t) => formatTime(`0000-00-00T${t}`)).join(', ');
  const { taken, due } = courseProgress(doses, now);
  const ratio = due === 0 ? 0 : taken / due;

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <ThemedText type="subtitle">
        {medicine.name} <ThemedText type="default" themeColor="textSecondary">{medicine.strength}</ThemedText>
      </ThemedText>

      <View style={styles.facts}>
        <Fact label="When" value={times} />
        <Fact label="Food" value={withFoodLabel(medicine.withFood)} />
        <Fact label="Course" value={course} />
      </View>

      <View style={styles.progress}>
        <ThemedText type="defaultBold">
          {due === 0 ? 'No doses due yet' : `${taken} of ${due} doses taken`}
        </ThemedText>
        {due > 0 ? (
          <View
            style={[styles.track, { backgroundColor: theme.border }]}
            accessibilityLabel={`${Math.round(ratio * 100)} percent of doses taken`}>
            <View
              style={[
                styles.fill,
                {
                  width: `${ratio * 100}%`,
                  backgroundColor: ratio >= 0.9 ? theme.success : theme.tint,
                },
              ]}
            />
          </View>
        ) : null}
      </View>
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
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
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
