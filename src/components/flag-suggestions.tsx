import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { sideEffectSuggestions } from '@/data/health-warnings';
import { usePreferences } from '@/data/preferences';
import { addFlaggedMedicine } from '@/data/profile-actions';
import type { Medicine } from '@/data/types';
import type { TFunction } from '@/i18n';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { FormError } from './form-error';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

const timesText = (t: TFunction, count: number) =>
  count === 2 ? t('flagSuggestion.twice') : t('flagSuggestion.times', { count });

/**
 * On Today: "You skipped X twice because of side effects. Add it to your flagged
 * medicines?" for each of my medicines that needs it. "Not now" hides it on this device.
 */
export function FlagSuggestions() {
  const me = useCurrentUser();
  const { medicines, logs } = useFamilyData();
  const { dismissedFlagSuggestions } = usePreferences();

  const suggestions = sideEffectSuggestions(
    medicines.filter((m) => m.ownerUid === me.uid),
    logs.values(),
    me.flaggedMedicines
  ).filter(({ medicine }) => !dismissedFlagSuggestions.includes(medicine.id));

  return suggestions.map(({ medicine, count }) => (
    <SuggestionCard key={medicine.id} medicine={medicine} count={count} />
  ));
}

function SuggestionCard({ medicine, count }: { medicine: Medicine; count: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const me = useCurrentUser();
  const { dismissFlagSuggestion } = usePreferences();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    setError(null);
    setSaving(true);
    try {
      await addFlaggedMedicine(me.uid, me.flaggedMedicines, {
        name: medicine.name,
        // Saved as the reason, in the language chosen now.
        reason: t('flagSuggestion.reason', { times: timesText(t, count) }),
      });
      // The card disappears by itself once the medicine is flagged.
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.warningSoft },
      ]}>
      <View style={styles.titleRow}>
        <Icon name="warning" size={28} color={theme.warning} />
        <ThemedText type="defaultBold" style={styles.flex}>
          {t('flagSuggestion.title', { medicine: medicine.name, times: timesText(t, count) })}
        </ThemedText>
      </View>
      <ThemedText>
        {t('flagSuggestion.body')}
      </ThemedText>
      <FormError message={error} />
      <Button label={t('flagSuggestion.add')} size="medium" loading={saving} onPress={add} />
      <Button
        label={t('common.notNow')}
        variant="secondary"
        disabled={saving}
        onPress={() => dismissFlagSuggestion(medicine.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
