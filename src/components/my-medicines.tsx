import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import { formatDay, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import {
  isActive,
  isEveryDay,
  lastDueDate,
  medicineTimesLabel,
  scheduleLabel,
  stoppedOn,
  strengthLabel,
} from '@/data/schedule';
import { useSession } from '@/data/session';
import type { Medicine } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { MedicineWarningBadge } from './health-warning';
import { Icon } from './icon';
import { MedicineIcon } from './medicine-icon';
import { MedicineMoreButton, useMedicineActions } from './medicine-actions';
import { ThemedText } from './themed-text';

const editMedicine = (id: string) => router.push({ pathname: '/medicine-form', params: { id } });

/**
 * "My medicines": the ones you are taking now or will start soon, each on a soft tile with
 * its times, repeat and course, then the finished and stopped ones, folded away. Tap one to
 * edit it; "…" has Edit, Stop taking and Delete. `medicines` are all of yours.
 */
export function MyMedicines({ medicines, today }: { medicines: Medicine[]; today: string }) {
  const { t } = useTranslation();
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
        {t('myMedicines.title')}
      </ThemedText>
      {current.length === 0 ? (
        <ThemedText themeColor="textSecondary">
          {t('myMedicines.empty')}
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
            accessibilityLabel={t('myMedicines.pastLabel', { count: past.length })}
            onPress={() => setShowPast((s) => !s)}
            style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
            <ThemedText type="defaultBold" style={styles.flex}>
              {t('myMedicines.past', { count: past.length })}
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
  const { t } = useTranslation();
  const { members } = useSession();
  const warnings = medicineWarnings(medicine, members);
  const times = medicineTimesLabel(t, medicine);
  const end = lastDueDate(medicine);
  const stopped = stoppedOn(medicine);
  const when =
    stopped !== null && stopped <= today
      ? t('courseCard.stoppedOn', { date: formatDay(t, stopped) })
      : medicine.startDate > today
        ? t('myMedicines.starts', { date: formatDay(t, medicine.startDate) })
        : end === null
          ? t('episodeState.ongoing')
          : end < today
            ? t('myMedicines.finished', { date: formatDay(t, end) })
            : t('myMedicines.until', { date: formatDay(t, end) });
  const asNeeded = medicine.schedule.type === 'asNeeded';
  const amount = strengthLabel(t, medicine);
  const noSetTime = asNeeded || medicine.anyTime;
  const dose = amount
    ? t(noSetTime ? 'myMedicines.amountTimes' : 'myMedicines.amountAtTimes', { amount, times })
    : noSetTime
      ? times
      : t('myMedicines.atTimes', { times });
  const often = scheduleLabel(t, medicine.schedule);
  const course = [
    withFoodLabel(t, medicine.withFood),
    isEveryDay(medicine.schedule) || asNeeded ? '' : often,
    when,
  ]
    .filter(Boolean)
    .join('. ')
    .concat('.');
  const details = `${dose}. ${course}`;

  return (
    <Card
      onPress={() => editMedicine(medicine.id)}
      accessibilityLabel={
        warnings.length > 0
          ? t('myMedicines.rowLabelWarning', { medicine: medicine.name, details })
          : t('myMedicines.rowLabel', { medicine: medicine.name, details })
      }
      accessibilityHint={t('myMedicines.rowHint')}
      style={styles.row}>
      <MedicineIcon id={medicine.id} />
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
            {t('myMedicines.for', { problem: medicine.problem })}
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
