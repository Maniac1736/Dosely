import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { unscheduledLine } from '@/data/medicine-messages';
import { nextDueLabel, scheduleLabel, strengthLabel } from '@/data/schedule';
import type { Medicine } from '@/data/types';

import { MedicineIcon } from './pill-icon';
import { ThemedText } from './themed-text';

/**
 * "Not today": the current user's medicines that are taken on some days only and have no
 * dose today, each with its days and the next one, e.g. "Every Sunday. Next: Sunday", so
 * a weekly medicine is not forgotten on the days in between. Nothing when there are none.
 */
export function NotDueToday({ medicines, today }: { medicines: Medicine[]; today: string }) {
  const rows = medicines
    .map((medicine) => ({ medicine, next: nextDueLabel(medicine, today) }))
    .filter((row): row is { medicine: Medicine; next: string } => row.next !== null);
  if (rows.length === 0) return null;

  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        Not today
      </ThemedText>
      <View style={styles.list}>
        {rows.map(({ medicine, next }) => {
          const title = [medicine.name, strengthLabel(medicine)].filter(Boolean).join(' ');
          const line = unscheduledLine(medicine, today);
          const when = `${scheduleLabel(medicine.schedule)}. ${next}`;
          return (
            <View key={medicine.id} style={styles.row} accessible accessibilityLabel={`${title}. ${when}. ${line}`}>
              <MedicineIcon id={medicine.id} form={medicine.form} size={36} />
              <View style={styles.info}>
                <ThemedText type="item">{title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {when}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">{line}</ThemedText>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  info: { flex: 1 },
  list: {
    gap: Spacing.twoHalf,
  },
});
