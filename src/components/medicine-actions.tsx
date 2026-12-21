import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { canStop, useDeletes } from '@/data/delete';
import { dataErrorMessage } from '@/data/firebase-errors';
import { medicineSummary } from '@/data/medicine-summary';
import { isoDateOf } from '@/data/schedule';
import type { Medicine } from '@/data/types';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { ConfirmContent } from './confirm-dialog';
import { Icon } from './icon';
import { ThemedText } from './themed-text';
import { useToast } from './toast';

/** menu: Edit, Stop taking and Delete. stop / delete: the confirmation for that action. */
export type MedicineAction = 'menu' | 'stop' | 'delete';

/** `today` is read when the sheet opens, so the screen never reads the clock while drawing. */
type Open = { medicine: Medicine; stage: MedicineAction; today: string };

/** "Paracetamol 650 mg", or just the name when it has no amount. */
export function medicineLabel(medicine: Pick<Medicine, 'name' | 'strength'>): string {
  const strength = medicine.strength.trim();
  return strength ? `${medicine.name} ${strength}` : medicine.name;
}

/**
 * Stop taking and Delete for one of your medicines, the same on every screen: a sheet
 * with the choices (or straight to one of them), a confirmation, then a toast. Render
 * `sheet` once in the screen and call `open(medicine)` from a row, a "…" or a button.
 *
 * `onDone` runs after a stop or delete went through, e.g. to close the edit form.
 */
export function useMedicineActions({
  onDone,
  showEdit = true,
}: { onDone?: (action: 'stop' | 'delete') => void; showEdit?: boolean } = {}): {
  open: (medicine: Medicine, stage?: MedicineAction) => void;
  sheet: ReactNode;
} {
  const { t } = useTranslation();
  const deletes = useDeletes();
  const toast = useToast();
  const [current, setCurrent] = useState<Open | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = (medicine: Medicine, stage: MedicineAction = 'menu') => {
    setError(null);
    setCurrent({ medicine, stage, today: isoDateOf(Date.now()) });
  };
  const close = () => {
    if (!busy) setCurrent(null);
  };
  const go = (stage: MedicineAction) => {
    setError(null);
    setCurrent((c) => (c ? { ...c, stage } : c));
  };

  const run = async (action: 'stop' | 'delete') => {
    if (!current) return;
    const { medicine } = current;
    setError(null);
    setBusy(true);
    try {
      if (action === 'stop') await deletes.stopMedicine(medicine);
      else await deletes.deleteMedicine(medicine.id);
      setCurrent(null);
      toast(t(action === 'stop' ? 'medicineActions.stopped' : 'medicineActions.deleted', { medicine: medicine.name }));
      onDone?.(action);
    } catch (e) {
      setError(dataErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const sheet = current ? (
    <BottomSheet visible onClose={close} locked={busy}>
      <Stage
        open={current}
        busy={busy}
        error={error}
        showEdit={showEdit}
        onGo={go}
        onClose={close}
        onRun={run}
      />
    </BottomSheet>
  ) : null;

  return { open, sheet };
}

function Stage({
  open: { medicine, stage, today },
  busy,
  error,
  showEdit,
  onGo,
  onClose,
  onRun,
}: {
  open: Open;
  busy: boolean;
  error: string | null;
  showEdit: boolean;
  onGo: (stage: MedicineAction) => void;
  onClose: () => void;
  onRun: (action: 'stop' | 'delete') => void;
}) {
  const { t } = useTranslation();
  const label = medicineLabel(medicine);

  if (stage === 'stop') {
    return (
      <ConfirmContent
        question={t('medicineActions.stopQuestion', { medicine: label })}
        detail={t('medicineActions.stopDetail')}
        confirmLabel={t('medicineActions.stop')}
        loading={busy}
        error={error}
        onConfirm={() => onRun('stop')}
        onCancel={onClose}
      />
    );
  }

  if (stage === 'delete') {
    return (
      <ConfirmContent
        question={t('medicineActions.deleteQuestion', { medicine: label })}
        detail={t('medicineActions.deleteDetail')}
        confirmLabel={t('common.delete')}
        tone="danger"
        loading={busy}
        error={error}
        onConfirm={() => onRun('delete')}
        onCancel={onClose}
      />
    );
  }

  const stoppable = canStop(medicine, today);
  return (
    <View style={styles.menu}>
      <View style={styles.title}>
        <ThemedText type="cardName" accessibilityRole="header">
          {label}
        </ThemedText>
        <ThemedText themeColor="textSecondary">{medicineSummary(t, medicine)}</ThemedText>
      </View>
      {showEdit ? (
        <Button
          label={t('common.edit')}
          icon="edit"
          variant="secondary"
          onPress={() => {
            onClose();
            router.push({ pathname: '/medicine-form', params: { id: medicine.id } });
          }}
        />
      ) : null}
      {stoppable ? (
        <Button
          label={t('medicineActions.stop')}
          icon="stop"
          variant="secondary"
          onPress={() => onGo('stop')}
        />
      ) : null}
      <Button label={t('common.delete')} icon="trash" variant="danger" onPress={() => onGo('delete')} />
      <Button label={t('common.cancel')} variant="text" onPress={onClose} />
    </View>
  );
}

/** "…": Edit, Stop taking and Delete for this medicine. */
export function MedicineMoreButton({
  name,
  onPress,
  compact = false,
}: {
  name: string;
  onPress: () => void;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const fill = useControlFill('backgroundSelected');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('medicineActions.moreFor', { name })}
      accessibilityHint={t('medicineActions.moreHint')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.more,
        compact && styles.compact,
        (!compact || pressed) && { backgroundColor: theme[fill] },
        pressed && styles.pressed,
      ]}>
      <Icon name="more" size={24} color={theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  more: {
    width: MinTapTarget + 8,
    minHeight: MinTapTarget + 8,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { width: MinTapTarget, minHeight: MinTapTarget },
  pressed: {
    opacity: 0.75,
  },
  menu: {
    gap: Spacing.two,
  },
  title: {
    gap: Spacing.one,
    marginBottom: Spacing.two,
  },
});
