import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import type { FlaggedMedicineNote } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { Chip } from './chip';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

type HealthInfoProps = {
  allergies: string[];
  flaggedMedicines: FlaggedMedicineNote[];
};

/**
 * Allergies and medicines that caused a problem. Shown to the whole family for emergencies.
 * Allergies are saffron chips; each flagged medicine is a saffron card with its reason.
 */
export function HealthInfo({ allergies, flaggedMedicines }: HealthInfoProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <>
      <View style={styles.section}>
        <ThemedText type="section" accessibilityRole="header">
          {t('health.allergies')}
        </ThemedText>
        {allergies.length === 0 ? (
          <ThemedText themeColor="textSecondary">{t('health.noAllergies')}</ThemedText>
        ) : (
          <View style={styles.chips}>
            {allergies.map((allergy) => (
              <Chip
                key={allergy}
                label={allergy}
                icon="warning"
                tone="warning"
                accessibilityLabel={t('health.allergyLabel', { name: allergy })}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <ThemedText type="section" accessibilityRole="header">
          {t('health.flagged')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('health.flaggedHint')}
        </ThemedText>
        {flaggedMedicines.length === 0 ? (
          <ThemedText themeColor="textSecondary">{t('health.none')}</ThemedText>
        ) : (
          flaggedMedicines.map((f, index) => (
            <Card key={`${f.name}-${index}`} tone="warning" style={styles.flagged}>
              <Icon name="warning" size={24} color={theme.warning} />
              <View style={styles.flex}>
                <ThemedText type="item">{f.name}</ThemedText>
                {f.reason ? <ThemedText>{f.reason}</ThemedText> : null}
              </View>
            </Card>
          ))
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  flagged: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.twoHalf,
  },
  flex: {
    flex: 1,
    gap: Spacing.half,
  },
});
