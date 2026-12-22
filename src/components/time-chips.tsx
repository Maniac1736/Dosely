import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ControlSizes, Radius, Spacing } from '@/constants/theme';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { ConfirmDialog } from './confirm-dialog';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

/** Narrowest a chip may be before the row drops to fewer, wider chips. */
const MIN_CHIP_WIDTH = 104;

type Removal = { question: string; detail?: string };

/**
 * The times of a medicine as one wrapping row of equal-width chips, all 48 tall: the
 * chosen times filled marigold with an × (tapping one asks before removing it), common
 * times to add as outline chips "+ 8:00 AM", and "+ Other time" at the end, the same
 * size, which opens the clock. Fewer chips fit on a row with larger text.
 */
export function TimeChips({
  times,
  suggestions,
  label,
  onAdd,
  onRemove,
  onOther,
  otherDisabled = false,
  removal,
}: {
  /** The chosen times, "HH:mm", in order. */
  times: string[];
  /** Common times not chosen yet. */
  suggestions: string[];
  /** "8:00 AM" for "08:00". */
  label: (time: string) => string;
  onAdd: (time: string) => void;
  onRemove: (time: string) => void;
  onOther: () => void;
  otherDisabled?: boolean;
  /** What to ask before removing a time. */
  removal: (time: string) => Removal;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scale = useFontScale();
  const [width, setWidth] = useState(0);
  const [removing, setRemoving] = useState<string | null>(null);

  const columns = width > 0 ? Math.max(1, Math.floor((width + Spacing.two) / (MIN_CHIP_WIDTH * scale + Spacing.two))) : 3;
  // Rounded down, so rounding never pushes the last chip of a row onto the next one.
  const chipWidth = width > 0 ? Math.floor((width - Spacing.two * (columns - 1)) / columns) : undefined;
  const sized = chipWidth ? { width: chipWidth } : styles.unmeasured;
  const ask = removing ? removal(removing) : null;

  return (
    <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {times.map((time) => (
        <Pressable
          key={time}
          accessibilityRole="button"
          accessibilityLabel={t('removable.removeLabel', { label: label(time) })}
          onPress={() => setRemoving(time)}
          style={({ pressed }) => [
            styles.chip,
            sized,
            { backgroundColor: theme.primary },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="buttonMedium" themeColor="onPrimary" style={styles.label}>
            {label(time)}
          </ThemedText>
          <Icon name="close" size={18} color={theme.onPrimary} />
        </Pressable>
      ))}
      {suggestions.map((time) => (
        <Pressable
          key={time}
          accessibilityRole="button"
          accessibilityLabel={t('medicineSteps.addTime', { time: label(time) })}
          onPress={() => onAdd(time)}
          style={({ pressed }) => [
            styles.chip,
            styles.outline,
            sized,
            { borderColor: theme.borderStrong },
            pressed && styles.pressed,
          ]}>
          <Icon name="add" size={18} color={theme.text} />
          <ThemedText type="buttonMedium" style={styles.label}>
            {label(time)}
          </ThemedText>
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('medicineSteps.addAnotherTime')}
        accessibilityHint={t('medicineSteps.addAnotherTimeHint')}
        accessibilityState={{ disabled: otherDisabled }}
        disabled={otherDisabled}
        onPress={onOther}
        style={({ pressed }) => [
          styles.chip,
          styles.outline,
          sized,
          { borderColor: otherDisabled ? theme.border : theme.borderStrong },
          pressed && styles.pressed,
        ]}>
        <Icon name="add" size={18} color={otherDisabled ? theme.textSecondary : theme.text} />
        <ThemedText
          type="buttonMedium"
          themeColor={otherDisabled ? 'textSecondary' : 'text'}
          style={styles.label}>
          {t('medicineSteps.otherTime')}
        </ThemedText>
      </Pressable>
      {ask && removing ? (
        <ConfirmDialog
          question={ask.question}
          detail={ask.detail}
          confirmLabel={t('removable.remove')}
          tone="danger"
          onConfirm={() => {
            onRemove(removing);
            setRemoving(null);
          }}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: ControlSizes.chip,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radius.chip,
  },
  outline: {
    borderWidth: 1.5,
  },
  unmeasured: {
    minWidth: MIN_CHIP_WIDTH,
  },
  label: {
    textAlign: 'center',
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.75,
  },
});
