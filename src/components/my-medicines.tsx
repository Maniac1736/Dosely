import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { formatDay, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { lastDueDate, medicineTimesLabel, scheduleLabel, strengthLabel } from '@/data/schedule';
import { useSession } from '@/data/session';
import type { Medicine } from '@/data/types';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { MedicineWarningBadge } from './health-warning';
import { Icon } from './icon';
import { Capsule } from './illustrations';
import { ThemedText } from './themed-text';

const editMedicine = (id: string) => router.push({ pathname: '/medicine-form', params: { id } });

/**
 * "Your medicines": the medicines you are taking now or will start soon, each on a soft
 * tile with its times, repeat and course. Tap one to edit or delete it. Nothing is shown
 * when the list is empty.
 */
export function MyMedicines({ medicines, today }: { medicines: Medicine[]; today: string }) {
  if (medicines.length === 0) return null;

  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        Your medicines
      </ThemedText>
      <View style={styles.list}>
        {medicines.map((medicine) => (
          <MedicineRow key={medicine.id} medicine={medicine} today={today} />
        ))}
      </View>
    </View>
  );
}

/** One of my medicines, with its times. Tap to edit or delete it. */
function MedicineRow({ medicine, today }: { medicine: Medicine; today: string }) {
  const theme = useTheme();
  const scale = useFontScale();
  const { members } = useSession();
  const warnings = medicineWarnings(medicine, members);
  const times = medicineTimesLabel(medicine);
  const end = lastDueDate(medicine);
  const when =
    medicine.startDate > today
      ? `Starts ${formatDay(medicine.startDate)}`
      : end === null
        ? 'Ongoing'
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
      accessibilityHint="Opens it to edit or delete"
      style={styles.row}>
      <View style={[styles.circle, { width: circle, height: circle, backgroundColor: theme.onTile }]}>
        <Capsule size={circle * 0.52} color={theme.primary} light={theme.surface} outline={theme.text} />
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
      <View style={styles.edit}>
        <ThemedText type="smallBold" themeColor="tint">
          Edit
        </ThemedText>
        <Icon name="chevron" size={18} color={theme.tint} />
      </View>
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
  edit: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
