import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { ConfirmDialog } from './confirm-dialog';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

type RemovableChipProps = {
  label: string;
  /** Smaller second line, e.g. why a medicine was flagged. */
  detail?: string;
  onRemove: () => void;
  /**
   * When set, × first asks this question (e.g. "Remove the allergy Penicillin?") with
   * Remove / Keep buttons, instead of removing straight away.
   */
  confirmQuestion?: string;
};

/** A row with a label and a large × button to remove it. */
export function RemovableChip({ label, detail, onRemove, confirmQuestion }: RemovableChipProps) {
  const theme = useTheme();
  const fill = useControlFill('backgroundElement');
  const [confirming, setConfirming] = useState(false);

  if (confirming && confirmQuestion) {
    return (
      <ConfirmDialog
        question={confirmQuestion}
        confirmLabel="Remove"
        cancelLabel="Keep"
        tone="danger"
        inline
        onConfirm={() => {
          setConfirming(false);
          onRemove();
        }}
        onCancel={() => setConfirming(false)}
      />
    );
  }

  return (
    <View style={[styles.chip, { backgroundColor: theme[fill] }]}>
      <View style={styles.text}>
        <ThemedText type="item">{label}</ThemedText>
        {detail ? (
          <ThemedText type="small" themeColor="textSecondary">
            {detail}
          </ThemedText>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${label}`}
        onPress={() => (confirmQuestion ? setConfirming(true) : onRemove())}
        hitSlop={4}
        style={({ pressed }) => [styles.remove, pressed && styles.pressed]}>
        <Icon name="close" size={22} color={theme.dangerText} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.three,
    borderRadius: Radius.large,
    minHeight: MinTapTarget + 4,
  },
  text: {
    flex: 1,
    paddingVertical: Spacing.two,
  },
  remove: {
    width: MinTapTarget + 4,
    height: MinTapTarget + 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
