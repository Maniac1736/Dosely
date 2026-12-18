import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { BigButton } from './big-button';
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
  const [confirming, setConfirming] = useState(false);

  if (confirming && confirmQuestion) {
    return (
      <View
        style={[styles.confirm, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}
        accessibilityLiveRegion="polite">
        <ThemedText type="defaultBold">{confirmQuestion}</ThemedText>
        <View style={styles.confirmButtons}>
          <View style={styles.flex}>
            <BigButton
              label="Remove"
              variant="danger"
              onPress={() => {
                setConfirming(false);
                onRemove();
              }}
            />
          </View>
          <View style={styles.flex}>
            <BigButton label="Keep" variant="secondary" onPress={() => setConfirming(false)} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}>
      <View style={styles.text}>
        <ThemedText type="defaultBold">{label}</ThemedText>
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
        <Icon name="close" size={26} color={theme.danger} />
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
    borderRadius: Radius.medium,
    minHeight: MinTapTarget,
  },
  text: {
    flex: 1,
    paddingVertical: Spacing.two,
  },
  remove: {
    width: MinTapTarget,
    height: MinTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  confirm: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
