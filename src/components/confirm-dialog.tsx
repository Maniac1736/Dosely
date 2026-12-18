import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { Button } from './button';
import { Card } from './card';
import { ThemedText } from './themed-text';

type ConfirmDialogProps = {
  /** The question, e.g. "Log out of Dosely on this device?" */
  question: string;
  /** A second line, e.g. what will happen. */
  detail?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** danger: red card and a red confirm button, for things that can't be undone. */
  tone?: 'danger' | 'default';
  /** Spinner on the confirm button while it saves. */
  loading?: boolean;
  /** Turns both buttons off, e.g. while something else saves. */
  disabled?: boolean;
  /** Buttons side by side instead of stacked, for short labels. */
  inline?: boolean;
  /** Extra content between the question and the buttons, e.g. a summary of changes. */
  children?: ReactNode;
};

/**
 * Asks before doing something, in place: the question, then confirm and cancel. Shown
 * where the action was, so the person never loses their spot.
 */
export function ConfirmDialog({
  question,
  detail,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  tone = 'default',
  loading = false,
  disabled = false,
  inline = false,
  children,
}: ConfirmDialogProps) {
  const confirm = (
    <Button
      label={confirmLabel}
      variant={tone === 'danger' ? 'danger' : 'primary'}
      loading={loading}
      disabled={disabled}
      onPress={onConfirm}
    />
  );
  const cancel = (
    <Button
      label={cancelLabel}
      variant="secondary"
      disabled={disabled || loading}
      onPress={onCancel}
    />
  );

  return (
    <View accessibilityLiveRegion="polite">
      <Card tone={tone === 'danger' ? 'missed' : 'soft'} style={styles.card}>
        <ThemedText type="item">{question}</ThemedText>
        {detail ? <ThemedText>{detail}</ThemedText> : null}
        {children}
        {inline ? (
          <View style={styles.row}>
            <View style={styles.flex}>{confirm}</View>
            <View style={styles.flex}>{cancel}</View>
          </View>
        ) : (
          <View style={styles.stack}>
            {confirm}
            {cancel}
          </View>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  stack: {
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  flex: {
    flex: 1,
  },
});
