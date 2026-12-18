import { Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { doseDisplayStatus, type DoseDisplayStatus } from '@/data/dose-status';
import { formatTime, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { useSession } from '@/data/session';
import type { Dose, DoseStatus } from '@/data/types';
import { useShadows, useTheme } from '@/hooks/use-theme';

import { MedicineWarningBadge } from './health-warning';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

type DoseCardProps = {
  dose: Dose;
  /** Current time in ms, used to tell Pending from Missed. */
  now: number;
  /** The owner's grace period in minutes. */
  graceMinutes: number;
  /** False for someone else's dose: no buttons, status only. */
  canEdit: boolean;
  onChangeStatus: (status: DoseStatus) => void;
};

export function DoseCard({ dose, now, graceMinutes, canEdit, onChangeStatus }: DoseCardProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const { members } = useSession();
  const { medicine } = dose;
  const display = doseDisplayStatus(dose, now, graceMinutes);
  const details = `${medicine.strength} · ${withFoodLabel(medicine.withFood)} · ${formatTime(dose.scheduledAt)}`;
  const showButtons = canEdit && dose.status === 'pending';

  return (
    <View
      style={[
        styles.card,
        {
          boxShadow: shadows.card,
          backgroundColor:
            display === 'taken'
              ? theme.successSoft
              : display === 'missed'
                ? theme.dangerSoft
                : theme.backgroundElement,
          borderColor:
            display === 'taken' ? theme.success : display === 'missed' ? theme.danger : theme.border,
        },
      ]}>
      <View style={styles.info}>
        <ThemedText type="subtitle">{medicine.name}</ThemedText>
        <ThemedText themeColor="textSecondary">{details}</ThemedText>
        <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />
      </View>

      {showButtons ? (
        <View style={styles.buttonsBlock}>
          {display === 'missed' ? <StatusLabel dose={dose} display={display} /> : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Mark ${medicine.name} as taken`}
              onPress={() => onChangeStatus('taken')}
              style={({ pressed }) => [
                styles.takenButton,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <Icon name="check" size={28} color={theme.onPrimary} />
              <ThemedText type="button" themeColor="onPrimary">
                Taken
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Skip ${medicine.name}`}
              onPress={() => onChangeStatus('skipped')}
              style={({ pressed }) => [
                styles.skipButton,
                { borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="defaultBold" themeColor="textSecondary">
                Skip
              </ThemedText>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.statusRow}>
          <StatusLabel dose={dose} display={display} />
          {canEdit ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Undo, mark ${medicine.name} as not taken`}
              onPress={() => onChangeStatus('pending')}
              style={({ pressed }) => [styles.undoButton, pressed && styles.pressed]}>
              <ThemedText type="smallBold" themeColor="tint">
                Undo
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

const DISPLAY_UI: Record<DoseDisplayStatus, { color: ThemeColor; symbol: string }> = {
  taken: { color: 'successText', symbol: '✓' },
  skipped: { color: 'textSecondary', symbol: '–' },
  missed: { color: 'dangerText', symbol: '!' },
  pending: { color: 'textSecondary', symbol: '○' },
};

/** "✓ Taken at 9:05 AM", "– Skipped", "! Missed" or "○ Pending": symbol and words, not just colour. */
function StatusLabel({ dose, display }: { dose: Dose; display: DoseDisplayStatus }) {
  const ui = DISPLAY_UI[display];
  const text =
    display === 'taken'
      ? dose.takenAt
        ? `Taken at ${formatTime(dose.takenAt)}`
        : 'Taken'
      : display === 'skipped'
        ? 'Skipped'
        : display === 'missed'
          ? 'Missed'
          : 'Pending';

  return (
    <ThemedText type="button" themeColor={ui.color} style={styles.statusLabel}>
      {ui.symbol} {text}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.large,
    borderWidth: 1.5,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  info: {
    gap: Spacing.one,
  },
  buttonsBlock: {
    gap: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  takenButton: {
    flex: 1,
    minHeight: MinTapTarget + 8,
    borderRadius: Radius.medium,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  skipButton: {
    minHeight: MinTapTarget + 8,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MinTapTarget,
  },
  statusLabel: {
    flexShrink: 1,
  },
  undoButton: {
    minHeight: MinTapTarget,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
