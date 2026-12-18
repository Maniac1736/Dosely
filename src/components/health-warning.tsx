import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { healthMatchLine, type HealthMatch } from '@/data/health-warnings';
import { useTheme } from '@/hooks/use-theme';

import { BigButton } from './big-button';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

export type MedicineWarning = { medicineName: string; matches: HealthMatch[] };

type HealthWarningPanelProps = {
  warnings: MedicineWarning[];
  saving: boolean;
  onGoBack: () => void;
  onSaveAnyway: () => void;
};

/**
 * Shown in place of the Save button when a medicine matches an allergy or a flagged
 * medicine. Nothing is saved until "Save anyway" is tapped.
 */
export function HealthWarningPanel({ warnings, saving, onGoBack, onSaveAnyway }: HealthWarningPanelProps) {
  const theme = useTheme();

  return (
    <View
      accessibilityRole="alert"
      style={[styles.panel, { backgroundColor: theme.warningSoft, borderColor: theme.warning }]}>
      <View style={styles.titleRow}>
        <Icon name="warning" size={32} color={theme.warning} />
        <ThemedText type="subtitle" style={styles.flex}>
          Check before saving
        </ThemedText>
      </View>
      {warnings.map(({ medicineName, matches }) => (
        <View key={medicineName} style={styles.item}>
          {warnings.length > 1 ? <ThemedText type="defaultBold">{medicineName}</ThemedText> : null}
          {matches.map((match) => (
            <ThemedText key={`${match.kind}-${match.label}`}>{healthMatchLine(match)}</ThemedText>
          ))}
        </View>
      ))}
      <ThemedText type="defaultBold">Check with your doctor before taking this.</ThemedText>
      <BigButton label="Go back" disabled={saving} onPress={onGoBack} />
      <BigButton label="Save anyway" variant="secondary" loading={saving} onPress={onSaveAnyway} />
    </View>
  );
}

/** A small "! Allergy" or "! Reacted before" badge on a medicine. Words as well as colour. */
export function MedicineWarningBadge({ matches }: { matches: HealthMatch[] }) {
  const theme = useTheme();
  if (matches.length === 0) return null;
  const label = matches.some((m) => m.kind === 'allergy') ? 'Allergy' : 'Reacted before';
  const names = [...new Set(matches.map((m) => m.label))].join(', ');

  return (
    <View
      accessible
      accessibilityLabel={`Warning: ${label.toLowerCase()}, matches ${names}`}
      style={[styles.badge, { backgroundColor: theme.warningSoft, borderColor: theme.warning }]}>
      <Icon name="warning" size={18} color={theme.warning} />
      <ThemedText type="smallBold">{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1,
    borderLeftWidth: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  item: {
    gap: Spacing.one,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.small,
    borderWidth: 1,
    borderLeftWidth: 4,
  },
});
