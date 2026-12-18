import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { MAX_SKIP_NOTE, SKIP_REASONS, type SkipDetails, type SkipReason } from '@/data/skip-reasons';

import { Button } from './button';
import { Chip } from './chip';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';

type SkipReasonChoicesProps = {
  medicineName: string;
  onSkip: (skip: SkipDetails | null) => void;
  onCancel: () => void;
  /** On the dark "needs action" card. */
  onInk?: boolean;
};

/** Forgot / Felt better / Side effect / Ran out / Other. One tap saves; Other can say more. */
export function SkipReasonChoices({ medicineName, onSkip, onCancel, onInk = false }: SkipReasonChoicesProps) {
  const [typingOther, setTypingOther] = useState(false);
  const [note, setNote] = useState('');
  const textColor = onInk ? 'onHero' : 'text';

  const choose = (reason: SkipReason) => {
    if (reason === 'other') setTypingOther(true);
    else onSkip({ reason, note: '' });
  };

  if (typingOther) {
    return (
      <View style={styles.block}>
        <TextField
          label="What happened?"
          hint="Optional"
          value={note}
          onChangeText={setNote}
          onSubmitEditing={() => onSkip({ reason: 'other', note })}
          placeholder="e.g. Was travelling"
          autoCapitalize="sentences"
          autoFocus
          maxLength={MAX_SKIP_NOTE}
          returnKeyType="done"
          onInk={onInk}
        />
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button label="Skip dose" onPress={() => onSkip({ reason: 'other', note })} />
          </View>
          <View style={styles.flex}>
            <Button
              label="Back"
              variant={onInk ? 'onInk' : 'secondary'}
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
      accessibilityLabel={`Why are you skipping ${medicineName}?`}>
      <ThemedText type="defaultBold" themeColor={textColor}>
        Why are you skipping it?
      </ThemedText>
      <View style={styles.reasons}>
        {SKIP_REASONS.map((r) => (
          <Chip
            key={r.value}
            label={r.label}
            accessibilityLabel={`Skip ${medicineName}: ${r.label}`}
            onPress={() => choose(r.value)}
          />
        ))}
      </View>
      <View style={styles.row}>
        <Button
          label="Skip without reason"
          variant={onInk ? 'textOnInk' : 'text'}
          onPress={() => onSkip(null)}
        />
        <Button
          label="Cancel"
          variant={onInk ? 'onInk' : 'secondary'}
          size="compact"
          accessibilityLabel={`Cancel, keep ${medicineName} pending`}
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
