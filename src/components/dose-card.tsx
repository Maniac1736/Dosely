import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { doseDisplayStatus, type DoseDisplayStatus } from '@/data/dose-status';
import { formatTime, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { useSession } from '@/data/session';
import {
  MAX_SKIP_NOTE,
  SKIP_REASONS,
  skippedLabel,
  type SkipDetails,
  type SkipReason,
} from '@/data/skip-reasons';
import type { Dose, DoseStatus } from '@/data/types';
import { useShadows, useTheme } from '@/hooks/use-theme';

import { MedicineWarningBadge } from './health-warning';
import { Icon } from './icon';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';

type DoseCardProps = {
  dose: Dose;
  /** Current time in ms, used to tell Pending from Missed. */
  now: number;
  /** The owner's grace period in minutes. */
  graceMinutes: number;
  /** False for someone else's dose: no buttons, status only. */
  canEdit: boolean;
  /** `skip` is the reason picked after tapping Skip, or null for "Skip without reason". */
  onChangeStatus: (status: DoseStatus, skip?: SkipDetails | null) => void;
};

export function DoseCard({ dose, now, graceMinutes, canEdit, onChangeStatus }: DoseCardProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const { members } = useSession();
  const { medicine } = dose;
  const display = doseDisplayStatus(dose, now, graceMinutes);
  const details = `${medicine.strength} · ${withFoodLabel(medicine.withFood)} · ${formatTime(dose.scheduledAt)}`;
  const showButtons = canEdit && dose.status === 'pending';
  // Tapping Skip first asks why; one more tap saves.
  const [choosingReason, setChoosingReason] = useState(false);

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

      {showButtons && choosingReason ? (
        <SkipReasonChoices
          medicineName={medicine.name}
          onCancel={() => setChoosingReason(false)}
          onSkip={(skip) => {
            setChoosingReason(false);
            onChangeStatus('skipped', skip);
          }}
        />
      ) : showButtons ? (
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
              accessibilityHint="Asks why, then skips this dose"
              onPress={() => setChoosingReason(true)}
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

/** Forgot / Felt better / Side effect / Ran out / Other. One tap saves; Other can say more. */
function SkipReasonChoices({
  medicineName,
  onSkip,
  onCancel,
}: {
  medicineName: string;
  onSkip: (skip: SkipDetails | null) => void;
  onCancel: () => void;
}) {
  const [typingOther, setTypingOther] = useState(false);
  const [note, setNote] = useState('');

  const choose = (reason: SkipReason) => {
    if (reason === 'other') setTypingOther(true);
    else onSkip({ reason, note: '' });
  };

  if (typingOther) {
    return (
      <View style={styles.buttonsBlock}>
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
        />
        <View style={styles.actions}>
          <ChoiceButton label="Skip dose" onPress={() => onSkip({ reason: 'other', note })} strong />
          <ChoiceButton label="Back" onPress={() => setTypingOther(false)} />
        </View>
      </View>
    );
  }

  return (
    <View
      style={styles.buttonsBlock}
      accessibilityRole="radiogroup"
      accessibilityLabel={`Why are you skipping ${medicineName}?`}>
      <ThemedText type="defaultBold">Why are you skipping it?</ThemedText>
      <View style={styles.reasons}>
        {SKIP_REASONS.map((r) => (
          <ChoiceButton
            key={r.value}
            label={r.label}
            accessibilityLabel={`Skip ${medicineName}: ${r.label}`}
            onPress={() => choose(r.value)}
          />
        ))}
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onSkip(null)}
          style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}>
          <ThemedText type="smallBold" themeColor="tint">
            Skip without reason
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Cancel, keep ${medicineName} pending`}
          onPress={onCancel}
          style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Cancel
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

function ChoiceButton({
  label,
  onPress,
  strong = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  strong?: boolean;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.reasonButton,
        strong
          ? { backgroundColor: theme.primary, borderColor: theme.primary }
          : { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="defaultBold" themeColor={strong ? 'onPrimary' : 'text'}>
        {label}
      </ThemedText>
    </Pressable>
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
        ? skippedLabel(dose.skipReason, dose.skipNote)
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
  reasons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  reasonButton: {
    flexGrow: 1,
    minHeight: MinTapTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButton: {
    minHeight: MinTapTarget,
    paddingHorizontal: Spacing.two,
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
