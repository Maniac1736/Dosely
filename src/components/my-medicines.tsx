import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { formatDay, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { courseEndDate, medicineTimesLabel, repeatLabel } from '@/data/schedule';
import { useSession } from '@/data/session';
import type { Medicine } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { MedicineWarningBadge } from './health-warning';
import { ThemedText } from './themed-text';

const editMedicine = (id: string) => router.push({ pathname: '/medicine-form', params: { id } });

/**
 * "Your medicines": the medicines you are taking now or will start soon, each with its
 * times. Tap one to edit or delete it. Nothing is shown when the list is empty.
 */
export function MyMedicines({ medicines, today }: { medicines: Medicine[]; today: string }) {
  if (medicines.length === 0) return null;

  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        Your medicines
      </ThemedText>
      <Card style={styles.list}>
        {medicines.map((medicine, i) => (
          <MedicineRow key={medicine.id} medicine={medicine} today={today} first={i === 0} />
        ))}
      </Card>
    </View>
  );
}

/** One of my medicines, with its times. Tap to edit or delete it. */
function MedicineRow({
  medicine,
  today,
  first,
}: {
  medicine: Medicine;
  today: string;
  first: boolean;
}) {
  const theme = useTheme();
  const { members } = useSession();
  const warnings = medicineWarnings(medicine, members);
  const times = medicineTimesLabel(medicine);
  const end = courseEndDate(medicine);
  const when =
    medicine.startDate > today
      ? `Starts ${formatDay(medicine.startDate)}`
      : end === null
        ? 'Ongoing'
        : `Until ${formatDay(end)}`;
  const dose = [medicine.strength, medicine.anyTime ? times.toLowerCase() : `at ${times}`]
    .filter(Boolean)
    .join(' ');
  const repeat = repeatLabel(medicine);
  const course = [withFoodLabel(medicine.withFood), repeat === 'Every day' ? '' : repeat, when]
    .filter(Boolean)
    .join('. ')
    .concat('.');
  const details = `${dose}. ${course}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${medicine.name}. ${details}${warnings.length > 0 ? '. Warning: matches your allergies or flagged medicines' : ''}`}
      accessibilityHint="Opens it to edit or delete"
      onPress={() => editMedicine(medicine.id)}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: 1, borderTopColor: theme.border },
        pressed && { backgroundColor: theme.backgroundSelected },
      ]}>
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
      <ThemedText type="smallBold" themeColor="tint">
        Edit
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.twoHalf,
    marginTop: Spacing.two,
  },
  list: {
    padding: 0,
    gap: 0,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    minHeight: 56,
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
});
