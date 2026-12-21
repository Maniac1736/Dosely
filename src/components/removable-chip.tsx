import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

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
  /** × first asks this, e.g. "Remove the allergy Penicillin?", with Cancel and Remove. */
  confirmQuestion: string;
  /** The line under the question, e.g. what removing it changes. */
  confirmDetail?: string;
};

/** A row with a label and a large × button to remove it. */
export function RemovableChip({
  label,
  detail,
  onRemove,
  confirmQuestion,
  confirmDetail,
}: RemovableChipProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const fill = useControlFill('backgroundElement');
  const [confirming, setConfirming] = useState(false);

  return (
    <>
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
          accessibilityLabel={t('removable.removeLabel', { label })}
          onPress={() => setConfirming(true)}
          hitSlop={4}
          style={({ pressed }) => [styles.remove, pressed && styles.pressed]}>
          <Icon name="close" size={22} color={theme.dangerText} />
        </Pressable>
      </View>
      {confirming ? (
        <ConfirmDialog
          question={confirmQuestion}
          detail={confirmDetail}
          confirmLabel={t('removable.remove')}
          tone="danger"
          onConfirm={() => {
            setConfirming(false);
            onRemove();
          }}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </>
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
