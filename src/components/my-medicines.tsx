import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { formatDay, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import {
  isActive,
  lastDueDate,
  medicineTimesLabel,
  scheduleLabel,
  stoppedOn,
  strengthLabel,
} from '@/data/schedule';
import { useSession } from '@/data/session';
import type { Medicine } from '@/data/types';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { MedicineWarningBadge } from './health-warning';
import { Icon } from './icon';
import { PillIcon } from './pill-icon';
import { MedicineMoreButton, useMedicineActions } from './medicine-actions';
import { ThemedText } from './themed-text';

const editMedicine = (id: string) => router.push({ pathname: '/medicine-form', params: { id } });

/**
 * "My medicines": the ones you are taking now or will start soon, each on a soft tile with
 * its times, repeat and course, then the finished and stopped ones, folded away. Tap one to
 * edit it; "…" has Edit, Stop taking and Delete. `medicines` are all of yours.
 */
export function MyMedicines({ medicines, today }: { medicines: Medicine[]; today: string }) {
  const theme = useTheme();
  const [showPast, setShowPast] = useState(false);
  const actions = useMedicineActions();
  const byName = [...medicines].sort((a, b) => a.name.localeCompare(b.name));
  const current = byName.filter((m) => isActive(m, today));
  // Most recently ended first.
  const past = byName
    .filter((m) => !isActive(m, today))
    .sort((a, b) => endedOn(b).localeCompare(endedOn(a)));

  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        My medicines
      </ThemedText>
      {current.length === 0 ? (
        <ThemedText themeColor="textSecondary">
          Nothing to take right now. Add a prescription on Today.
        </ThemedText>
      ) : (
        <View style={styles.list}>
          {current.map((medicine) => (
            <MedicineRow
              key={medicine.id}
              medicine={medicine}
              today={today}
              onMore={() => actions.open(medicine)}
            />
          ))}
        </View>
      )}

      {past.length > 0 ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showPast }}
            accessibilityLabel={`Finished and stopped, ${past.length} ${past.length === 1 ? 'medicine' : 'medicines'}`}
            onPress={() => setShowPast((s) => !s)}
            style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
            <ThemedText type="defaultBold" style={styles.flex}>
              Finished and stopped ({past.length})
            </ThemedText>
            <Icon name={showPast ? 'up' : 'down'} size={22} color={theme.text} />
          </Pressable>
          {showPast ? (
            <View style={styles.list}>
              {past.map((medicine) => (
                <MedicineRow
                  key={medicine.id}
                  medicine={medicine}
                  today={today}
                  onMore={() => actions.open(medicine)}
                />
              ))}
            </View>
          ) : null}
        </>
      ) : null}
      {actions.sheet}
    </View>
  );
}

/** The day a finished or stopped medicine ended, for sorting. */
function endedOn(medicine: Medicine): string {
  return stoppedOn(medicine) ?? lastDueDate(medicine) ?? medicine.startDate;
}

/** One of my medicines, with its times. Tap to edit it; "…" to stop or delete it. */
function MedicineRow({
  medicine,
  today,
  onMore,
}: {
  medicine: Medicine;
  today: string;
  onMore: () => void;
}) {
  const theme = useTheme();
  const scale = useFontScale();
  const { members } = useSession();
  const warnings = medicineWarnings(medicine, members);
  const times = medicineTimesLabel(medicine);
  const end = lastDueDate(medicine);
  const stopped = stoppedOn(medicine);
  const when =
    stopped !== null && stopped <= today
      ? `Stopped on ${formatDay(stopped)}`
      : medicine.startDate > today
        ? `Starts ${formatDay(medicine.startDate)}`
        : end === null
          ? 'Ongoing'
          : end < today
            ? `Finished ${formatDay(end)}`
            : `Until ${formatDay(end)}`;
  const asNeeded = medicine.schedule.type === 'asNeeded';
  const dose = [
    strengthLabel(medicine),
    asNeeded || medicine.anyTime ? times.toLowerCase() : `at ${times}`,
  ]
    .filter(Boolean)
    .join(' ');
  const often = scheduleLabel(medicine.schedule);
  const course = [
    withFoodLabel(medicine.withFood),
    often === 'Every day' || asNeeded ? '' : often,
    when,
  ]
    .filter(Boolean)
    .join('. ')
    .concat('.');
  const details = `${dose}. ${course}`;
  const circle = 44 * Math.min(scale, 1.15);

  return (
    <Card
      onPress={() => editMedicine(medicine.id)}
      accessibilityLabel={`${medicine.name}. ${details}${warnings.length > 0 ? '. Warning: matches your allergies or flagged medicines' : ''}`}
      accessibilityHint="Opens it to edit"
      style={styles.row}>
      <View style={[styles.circle, { width: circle, height: circle, backgroundColor: theme.onTile }]}>
        <PillIcon form={medicine.form} size={circle * 0.52} color={theme.primary} light={theme.surface} outline={theme.text} />
      </View>
      <View style={styles.rowText}>
        <ThemedText type="item">{medicine.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {dose}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {course}
        </ThemedText>
        <MedicineWarningBadge matches={warnings} />
        {medicine.problem ? (
          <ThemedText type="small" themeColor="textSecondary">
            For: {medicine.problem}
          </ThemedText>
        ) : null}
      </View>
      <MedicineMoreButton name={medicine.name} onPress={onMore} />
    </Card>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.twoHalf,
    marginTop: Spacing.two,
  },
  list: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 72,
  },
  circle: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
