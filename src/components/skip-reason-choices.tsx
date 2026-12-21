import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import { MAX_SKIP_NOTE, SKIP_REASONS, skipReasonLabel, type SkipDetails, type SkipReason } from '@/data/skip-reasons';

import { Button } from './button';
import { Chip } from './chip';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';

type SkipReasonChoicesProps = {
  medicineName: string;
  onSkip: (skip: SkipDetails | null) => void;
  onCancel: () => void;
};

/** Forgot / Felt better / Side effect / Ran out / Other. One tap saves; Other can say more. */
export function SkipReasonChoices({ medicineName, onSkip, onCancel }: SkipReasonChoicesProps) {
  const { t } = useTranslation();
  const [typingOther, setTypingOther] = useState(false);
  const [note, setNote] = useState('');

  const choose = (reason: SkipReason) => {
    if (reason === 'other') setTypingOther(true);
    else onSkip({ reason, note: '' });
  };

  if (typingOther) {
    return (
      <View style={styles.block}>
        <TextField
          label={t('skip.whatHappened')}
          hint={t('common.optional')}
          value={note}
          onChangeText={setNote}
          onSubmitEditing={() => onSkip({ reason: 'other', note })}
          placeholder={t('skip.placeholder')}
          autoCapitalize="sentences"
          autoFocus
          maxLength={MAX_SKIP_NOTE}
          returnKeyType="done"
        />
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button label={t('skip.skipDose')} onPress={() => onSkip({ reason: 'other', note })} />
          </View>
          <View style={styles.flex}>
            <Button
              label={t('skip.back')}
              variant="secondary"
              onPress={() => setTypingOther(false)}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={styles.block}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('skip.whyLabel', { medicine: medicineName })}>
      <ThemedText type="defaultBold">
        {t('skip.why')}
      </ThemedText>
      <View style={styles.reasons}>
        {SKIP_REASONS.map((r) => (
          <Chip
            key={r}
            label={skipReasonLabel(t, r)}
            accessibilityLabel={t('skip.reasonLabel', { medicine: medicineName, reason: skipReasonLabel(t, r) })}
            onPress={() => choose(r)}
          />
        ))}
      </View>
      <View style={styles.row}>
        <Button
          label={t('skip.withoutReason')}
          variant="text"
          onPress={() => onSkip(null)}
        />
        <Button
          label={t('common.cancel')}
          variant="secondary"
          size="compact"
          accessibilityLabel={t('skip.keepPending', { medicine: medicineName })}
          onPress={onCancel}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.twoHalf,
  },
  reasons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
