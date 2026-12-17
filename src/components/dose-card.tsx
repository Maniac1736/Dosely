import { Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { formatTime, withFoodLabel } from '@/data/format';
import type { DoseLog, DoseStatus, Medicine, Member } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

type DoseCardProps = {
  dose: DoseLog;
  medicine: Medicine;
  member: Member;
  onChangeStatus: (status: DoseStatus) => void;
};

export function DoseCard({ dose, medicine, member, onChangeStatus }: DoseCardProps) {
  const theme = useTheme();
  const isDone = dose.status !== 'pending';
  const details = `${medicine.strength} · ${withFoodLabel(medicine.withFood)} · ${formatTime(dose.scheduledAt)}`;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: dose.status === 'taken' ? theme.successSoft : theme.backgroundElement,
          borderColor: dose.status === 'taken' ? theme.success : theme.border,
        },
      ]}>
      <View style={styles.info}>
        <ThemedText type="smallBold" themeColor="tint">
          {member.name}
        </ThemedText>
        <ThemedText type="subtitle">{medicine.name}</ThemedText>
        <ThemedText themeColor="textSecondary">{details}</ThemedText>
      </View>

      {isDone ? (
        <View style={styles.doneRow}>
          <View style={styles.doneLabel}>
            {dose.status === 'taken' ? (
              <>
                <Icon name="checkCircle" size={30} color={theme.success} />
                <ThemedText type="button" themeColor="success">
                  Taken
                </ThemedText>
              </>
            ) : (
              <ThemedText type="button" themeColor="textSecondary">
                Skipped
              </ThemedText>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Undo, mark ${medicine.name} as not taken`}
            onPress={() => onChangeStatus('pending')}
            style={({ pressed }) => [styles.undoButton, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="tint">
              Undo
            </ThemedText>
          </Pressable>
        </View>
      ) : (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mark ${medicine.name} as taken`}
            onPress={() => onChangeStatus('taken')}
            style={({ pressed }) => [
              styles.takenButton,
              { backgroundColor: theme.tint },
              pressed && styles.pressed,
            ]}>
            <Icon name="check" size={28} color={theme.onTint} />
            <ThemedText type="button" themeColor="onTint">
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
      )}
    </View>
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
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  doneLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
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
