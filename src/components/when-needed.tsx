import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { formatDay, formatTime, formatWeekdayDay, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { isoDateOf, loggedDoses, strengthLabel, takenNowDose, type LogIndex } from '@/data/schedule';
import { useSession } from '@/data/session';
import type { Dose, Medicine } from '@/data/types';
import { useControlFill } from '@/hooks/use-surface';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { ConfirmDialog } from './confirm-dialog';
import { FormError } from './form-error';
import { MedicineWarningBadge } from './health-warning';
import { Icon } from './icon';
import { PillIcon } from './pill-icon';
import { MedicineMoreButton, useMedicineActions } from './medicine-actions';
import { ThemedText } from './themed-text';

/** "A", "A and B", "A, B and C". */
function joinWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const timeOf = (dose: Dose) => formatTime(dose.scheduledAt);

/** The times an "only when needed" medicine was taken on one day, oldest first. */
export function takenOn(medicine: Medicine, logs: LogIndex, date: string): Dose[] {
  return loggedDoses(medicine, logs, date).filter((d) => d.status === 'taken');
}

type WhenNeededTimesProps = {
  medicine: Medicine;
  logs: LogIndex;
  /** The day to show, e.g. today. */
  date: string;
  /** Now in ms (useNow), so "today" is said for today. */
  now: number;
  /** The owner can remove a time tapped by mistake; everyone else only sees them. */
  canEdit: boolean;
};

/**
 * "Taken today at [9:10 AM ×] [2:45 PM ×] [8:30 PM ×] · 3 today": every time "Took one now"
 * was tapped that day, newest last, and how many. × asks "Remove the 2:45 PM dose?" first.
 * View-only for anyone but the owner. Never shown as missed: these doses are never due.
 */
export function WhenNeededTimes({ medicine, logs, date, now, canEdit }: WhenNeededTimesProps) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  const { setDoseStatus } = useFamilyData();
  const [removing, setRemoving] = useState<Dose | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = date === isoDateOf(now);
  const doses = takenOn(medicine, logs, date);
  const day = today ? 'today' : `on ${formatWeekdayDay(date)}`;
  const count = `${doses.length} ${today ? 'today' : doses.length === 1 ? 'time' : 'times'}`;

  if (doses.length === 0) {
    return (
      <ThemedText type="smallBold" themeColor="textSecondary">
        Not taken {day}
      </ThemedText>
    );
  }

  const remove = (dose: Dose) => {
    setRemoving(null);
    setError(null);
    setDoseStatus(dose, 'pending').catch((e) => setError(dataErrorMessage(e)));
  };

  return (
    <View style={styles.times}>
      <View
        style={styles.timeRow}
        accessible={!canEdit}
        accessibilityLabel={`Taken ${day} at ${joinWords(doses.map(timeOf))}. ${count}.`}>
        <ThemedText type="smallBold" themeColor="successText">
          ✓ Taken {day} at
        </ThemedText>
        {doses.map((dose) => (
          <View key={dose.id} style={[styles.timeChip, { backgroundColor: fill }]}>
            <ThemedText type="smallBold">{timeOf(dose)}</ThemedText>
            {canEdit ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove the ${timeOf(dose)} dose`}
                hitSlop={10}
                onPress={() => setRemoving(dose)}
                style={({ pressed }) => [styles.removeTime, pressed && styles.pressed]}>
                <Icon name="close" size={16} color={theme.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        ))}
        <ThemedText type="smallBold" themeColor="textSecondary">
          · {count}
        </ThemedText>
      </View>
      {removing ? (
        <ConfirmDialog
          question={`Remove the ${timeOf(removing)} dose?`}
          detail={`${medicine.name} will no longer show as taken at ${timeOf(removing)}${today ? '' : ` on ${formatWeekdayDay(date)}`}.`}
          confirmLabel="Remove"
          tone="danger"
          onConfirm={() => remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
      <FormError message={error} />
    </View>
  );
}

/**
 * One "only when needed" medicine as a compact row: its name, the times it was taken
 * today (see WhenNeededTimes) and, for its owner, "Took one now", which logs this moment.
 * Tap as often as needed. These are never due, so they never count as missed.
 */
export function WhenNeededRow({
  medicine,
  logs,
  now,
  canEdit = true,
}: {
  medicine: Medicine;
  logs: LogIndex;
  now: number;
  canEdit?: boolean;
}) {
  const theme = useTheme();
  const scale = useFontScale();
  const { members } = useSession();
  const { setDoseStatus } = useFamilyData();
  const [error, setError] = useState<string | null>(null);
  const actions = useMedicineActions();

  const today = isoDateOf(now);
  const takenToday = takenOn(medicine, logs, today);
  const lastBefore = loggedDoses(medicine, logs)
    .filter((d) => d.status === 'taken' && d.date < today)
    .pop();
  const title = [medicine.name, strengthLabel(medicine)].filter(Boolean).join(' ');
  const food = withFoodLabel(medicine.withFood);
  const how = `When needed${food === 'Any time' ? '' : `, ${food.toLowerCase()}`}`;
  const circle = 40 * Math.min(scale, 1.15);

  const tookOne = () => {
    setError(null);
    setDoseStatus(takenNowDose(medicine, logs, Date.now()), 'taken').catch((e) =>
      setError(dataErrorMessage(e))
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={[styles.circle, { width: circle, height: circle, backgroundColor: theme.onTile }]}>
          <PillIcon form={medicine.form} size={circle * 0.52} color={theme.primary} light={theme.surface} outline={theme.text} />
        </View>
        <View style={styles.grow}>
          <Pressable
            disabled={!canEdit}
            accessible={false}
            onLongPress={() => actions.open(medicine)}>
            <ThemedText type="item">{title}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {how}
            </ThemedText>
          </Pressable>
          <WhenNeededTimes medicine={medicine} logs={logs} date={today} now={now} canEdit={canEdit} />
          {takenToday.length === 0 && lastBefore ? (
            <ThemedText type="small" themeColor="textSecondary">
              Last taken {formatDay(lastBefore.date)} at {timeOf(lastBefore)}
            </ThemedText>
          ) : null}
          {medicine.notes ? (
            <ThemedText type="small" themeColor="textSecondary">
              {medicine.notes}
            </ThemedText>
          ) : null}
          <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />
        </View>
      </View>
      {canEdit ? (
        <View style={styles.buttons}>
          <Button
            label="Took one now"
            icon="check"
            variant="secondary"
            size="compact"
            accessibilityLabel={`I took ${medicine.name} now`}
            accessibilityHint="Saves this time. Tap again each time you take one."
            onPress={tookOne}
          />
          <View style={styles.grow} />
          <MedicineMoreButton name={medicine.name} onPress={() => actions.open(medicine)} />
        </View>
      ) : null}
      <FormError message={error} />
      {actions.sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.twoHalf,
  },
  circle: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: {
    flex: 1,
    gap: Spacing.half,
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  times: {
    gap: Spacing.two,
  },
  timeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    minHeight: 32,
    paddingLeft: Spacing.twoHalf,
    paddingRight: Spacing.one + 2,
    borderRadius: Radius.pill,
  },
  // With hitSlop the × is a 44 pt target.
  removeTime: {
    minWidth: 24,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
