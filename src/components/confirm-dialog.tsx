import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { FormError } from './form-error';
import { ThemedText } from './themed-text';

type ConfirmDialogProps = {
  /** The title, naming the thing, e.g. "Delete Paracetamol 650 mg?" */
  question: string;
  /** One line on what will happen, e.g. "It will be removed from Today and History." */
  detail?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** danger: a red confirm button, for things that can't be undone. */
  tone?: 'danger' | 'default';
  /** Spinner on the confirm button while it saves; the sheet can't be closed meanwhile. */
  loading?: boolean;
  /** Turns the confirm button off, e.g. while something else saves. */
  disabled?: boolean;
  /** Shown in the sheet when the action failed. */
  error?: string | null;
  /** Shown while true. Leave out to show it whenever it is rendered. */
  visible?: boolean;
  /** Extra content between the line and the buttons, e.g. a summary of changes. */
  children?: ReactNode;
};

/**
 * The one "Are you sure?" in the app: a rounded sheet from the bottom with a title, one
 * line on what happens, then Cancel (grey, on the left, the safe choice) and the action
 * (red for deleting). A tap outside or Android's back button cancels.
 */
export function ConfirmDialog({
  question,
  detail,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  tone = 'default',
  loading = false,
  disabled = false,
  error = null,
  visible = true,
  children,
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={visible} onClose={onCancel} closeLabel={cancelLabel ?? t('common.cancel')} locked={loading}>
      <ConfirmContent
        question={question}
        detail={detail}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        onConfirm={onConfirm}
        onCancel={onCancel}
        tone={tone}
        loading={loading}
        disabled={disabled}
        error={error}>
        {children}
      </ConfirmContent>
    </BottomSheet>
  );
}

/** What ConfirmDialog shows, for sheets that ask after another step (see MedicineActions). */
export function ConfirmContent({
  question,
  detail,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  tone = 'default',
  loading = false,
  disabled = false,
  error = null,
  children,
}: Omit<ConfirmDialogProps, 'visible'>) {
  const { t } = useTranslation();
  return (
    <View style={styles.content} accessibilityLiveRegion="polite">
      <ThemedText type="cardName" accessibilityRole="header">
        {question}
      </ThemedText>
      {detail ? <ThemedText themeColor="textSecondary">{detail}</ThemedText> : null}
      {children}
      <FormError message={error} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button
            label={cancelLabel ?? t('common.cancel')}
            variant="secondary"
            size="large"
            disabled={loading}
            onPress={onCancel}
          />
        </View>
        <View style={styles.flex}>
          <Button
            label={confirmLabel}
            variant={tone === 'danger' ? 'danger' : 'primary'}
            size="large"
            loading={loading}
            disabled={disabled}
            onPress={onConfirm}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
