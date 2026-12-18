import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useDoses } from '@/data/dose-store';
import { TIMES_OF_DAY, timeOfDay, type TimeOfDay } from '@/data/format';
import { getMedicine } from '@/data/queries';
import type { DoseLog } from '@/data/sample-data';
import { useTheme } from '@/hooks/use-theme';

import { DoseCard } from './dose-card';
import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

const SECTION_ICONS: Record<TimeOfDay, IconName> = {
  Morning: 'morning',
  Afternoon: 'afternoon',
  Night: 'night',
};

/**
 * Doses grouped into Morning / Afternoon / Night. Buttons appear only on doses the
 * current user owns; everyone else's doses are view-only.
 */
export function DoseSections({ doses, now }: { doses: DoseLog[]; now: number }) {
  const theme = useTheme();
  const { canUpdateDose, setDoseStatus } = useDoses();

  const rows = doses
    .map((dose) => {
      const medicine = getMedicine(dose.medicineId);
      return medicine ? { dose, medicine } : null;
    })
    .filter((row) => row !== null)
    .sort((a, b) => a.dose.scheduledAt.localeCompare(b.dose.scheduledAt));

  if (rows.length === 0) {
    return <ThemedText themeColor="textSecondary">No medicines today.</ThemedText>;
  }

  return TIMES_OF_DAY.map((section) => {
    const sectionRows = rows.filter((r) => timeOfDay(r.dose.scheduledAt) === section);
    if (sectionRows.length === 0) return null;
    return (
      <View key={section} style={styles.section}>
        <View style={styles.sectionHeader}>
          <Icon name={SECTION_ICONS[section]} size={28} color={theme.tint} />
          <ThemedText type="subtitle" accessibilityRole="header">
            {section}
          </ThemedText>
        </View>
        {sectionRows.map(({ dose, medicine }) => (
          <DoseCard
            key={dose.id}
            dose={dose}
            medicine={medicine}
            now={now}
            canEdit={canUpdateDose(dose)}
            onChangeStatus={(status) => setDoseStatus(dose.id, status)}
          />
        ))}
      </View>
    );
  });
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
