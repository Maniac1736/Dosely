import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import type { FlaggedMedicineNote } from '@/data/types';
import { useShadows, useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

type HealthInfoProps = {
  allergies: string[];
  flaggedMedicines: FlaggedMedicineNote[];
};

/** Allergies and medicines that caused a problem. Shown to the whole family for emergencies. */
export function HealthInfo({ allergies, flaggedMedicines }: HealthInfoProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const cardStyle = [styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border, boxShadow: shadows.card }];

  return (
    <>
      <View style={cardStyle}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Allergies
        </ThemedText>
        {allergies.length === 0 ? (
          <ThemedText themeColor="textSecondary">No known allergies</ThemedText>
        ) : (
          <View style={styles.chips}>
            {allergies.map((allergy) => (
              <View key={allergy} style={[styles.chip, { backgroundColor: theme.warningSoft }]}>
                <Icon name="warning" size={22} color={theme.warning} />
                <ThemedText type="defaultBold">{allergy}</ThemedText>
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={cardStyle}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Flagged medicines
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Medicines that caused a problem before. Tell the doctor.
        </ThemedText>
        {flaggedMedicines.length === 0 ? (
          <ThemedText themeColor="textSecondary">None</ThemedText>
        ) : (
          flaggedMedicines.map((f, index) => (
            <View
              key={`${f.name}-${index}`}
              style={[styles.flagged, { backgroundColor: theme.warningSoft, borderColor: theme.warning }]}>
              <Icon name="warning" size={28} color={theme.warning} />
              <View style={styles.flex}>
                <ThemedText type="defaultBold">{f.name}</ThemedText>
                {f.reason ? <ThemedText>{f.reason}</ThemedText> : null}
              </View>
            </View>
          ))
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  flagged: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
    alignItems: 'flex-start',
  },
  flex: {
    flex: 1,
  },
});
