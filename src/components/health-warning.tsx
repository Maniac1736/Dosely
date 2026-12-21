import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing } from '@/constants/theme';
import { healthMatchLine, type HealthMatch } from '@/data/health-warnings';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

export type MedicineWarning = { medicineName: string; matches: HealthMatch[] };

type HealthWarningPanelProps = {
  warnings: MedicineWarning[];
  saving: boolean;
  onGoBack: () => void;
  onSaveAnyway: () => void;
  /** The go-on button, "Save anyway" unless the check comes before the last step. */
  continueLabel?: string;
};

/**
 * Shown in place of the Save button when a medicine matches an allergy or a flagged
 * medicine. Nothing is saved (or the form does not go on) until "Save anyway" is tapped.
 */
export function HealthWarningPanel({
  warnings,
  saving,
  onGoBack,
  onSaveAnyway,
  continueLabel,
}: HealthWarningPanelProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View accessibilityRole="alert">
      <Card tone="warning" style={styles.panel}>
        <View style={styles.titleRow}>
          <Icon name="warning" size={28} color={theme.warning} />
          <ThemedText type="section" style={styles.flex}>
            {t('healthWarning.title')}
          </ThemedText>
        </View>
        {warnings.map(({ medicineName, matches }) => (
          <View key={medicineName} style={styles.item}>
            {warnings.length > 1 ? <ThemedText type="defaultBold">{medicineName}</ThemedText> : null}
            {matches.map((match) => (
              <ThemedText key={`${match.kind}-${match.label}`}>{healthMatchLine(t, match)}</ThemedText>
            ))}
          </View>
        ))}
        <ThemedText type="defaultBold">{t('healthWarning.askDoctor')}</ThemedText>
        <Button label={t('healthWarning.goBack')} disabled={saving} onPress={onGoBack} />
        <Button label={continueLabel ?? t('healthWarning.saveAnyway')} variant="secondary" loading={saving} onPress={onSaveAnyway} />
      </Card>
    </View>
  );
}

/** A small "! Allergy" or "! Reacted before" badge on a medicine. Words as well as colour. */
export function MedicineWarningBadge({ matches }: { matches: HealthMatch[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (matches.length === 0) return null;
  const allergy = matches.some((m) => m.kind === 'allergy');
  const label = allergy ? t('healthWarning.allergy') : t('healthWarning.reactedBefore');
  const names = [...new Set(matches.map((m) => m.label))].join(', ');

  return (
    <View
      accessible
      accessibilityLabel={t(allergy ? 'healthWarning.badgeAllergy' : 'healthWarning.badgeReacted', { names })}
      style={[styles.badge, { backgroundColor: theme.warningSoft }]}>
      <Icon name="warning" size={16} color={theme.warning} />
      <ThemedText type="smallBold" themeColor="warningText">
        ! {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.twoHalf,
    padding: Spacing.gutter,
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
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
});
