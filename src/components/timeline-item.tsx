import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { doseDisplayStatus } from '@/data/dose-status';
import { withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { doseTimeLabel, nextDueLabel, scheduleLabel } from '@/data/schedule';
import { useSession } from '@/data/session';
import { skippedLabel, type SkipDetails } from '@/data/skip-reasons';
import type { Dose, DoseStatus, Medicine } from '@/data/types';
import { useControlFill } from '@/hooks/use-surface';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { ConfirmDialog } from './confirm-dialog';
import { MedicineWarningBadge } from './health-warning';
import { PillIcon } from './pill-icon';
import { MedicineMoreButton, useMedicineActions } from './medicine-actions';
import { SkipReasonChoices } from './skip-reason-choices';
import { STATUS_UI, StatusBadge, type BadgeStatus } from './status-badge';
import { TaperNote } from './taper-note';
import { ThemedText } from './themed-text';

/** What a dose row shows: the dose's status, with "due" for one inside its grace period. */
export type TimelineStatus = 'taken' | 'skipped' | 'missed' | 'due' | 'upcoming';

export function timelineStatus(dose: Dose, now: number, graceMinutes: number): TimelineStatus {
  const display = doseDisplayStatus(dose, now, graceMinutes);
  if (display !== 'pending') return display;
  return new Date(dose.scheduledAt).getTime() <= now ? 'due' : 'upcoming';
}

/**
 * How a medicine is taken, after its name: "After food", plus how often when it is not
 * every day, e.g. "After food, every other day" or "Before food, every Mon, Wed and Fri".
 */
export function medicineDetail(medicine: Medicine): string {
  const often = scheduleLabel(medicine.schedule);
  const food = withFoodLabel(medicine.withFood);
  if (often === 'Every day') return food;
  // Only the first word is lowered, so day names keep their capitals.
  return `${food}, ${lowerFirst(often)}`;
}

/**
 * For a medicine not taken every day, when the next dose after this day is: "Next:
 * tomorrow", "Next: Sunday" or "Next: 3 Jan". Null for every day, or if none is left.
 */
export function nextHint(medicine: Medicine, date: string): string | null {
  if (medicine.schedule.type === 'daily' || medicine.schedule.type === 'asNeeded') return null;
  if (scheduleLabel(medicine.schedule) === 'Every day') return null;
  return nextDueLabel(medicine, date);
}

/** "After food" → "after food", for use mid-sentence. */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * When, then how: "8:00 AM, before food". An any-time medicine that also doesn't mind food
 * says "Any time" once, not "Any time, any time".
 */
export function whenAndHow(when: string, medicine: Medicine): string {
  const how = medicineDetail(medicine);
  if (when.startsWith('Any time') && how.startsWith('Any time')) {
    const rest = how.slice('Any time'.length);
    return `${when}${rest}`;
  }
  return `${when}, ${lowerFirst(how)}`;
}

const ROW_UI: Record<TimelineStatus, { circle: ThemeColor; capsule: ThemeColor; badge: BadgeStatus }> = {
  taken: { circle: 'successSoft', capsule: 'success', badge: 'taken' },
  skipped: { circle: 'backgroundElement', capsule: 'textFaint', badge: 'skipped' },
  missed: { circle: 'dangerSoft', capsule: 'danger', badge: 'missed' },
  due: { circle: 'tintSoft', capsule: 'primary', badge: 'due' },
  upcoming: { circle: 'tintSoft', capsule: 'primary', badge: 'pending' },
};

type TimelineItemProps = {
  dose: Dose;
  now: number;
  graceMinutes: number;
  /** False for someone else's dose: status only, no actions. */
  canEdit: boolean;
  onChangeStatus: (status: DoseStatus, skip?: SkipDetails | null) => void;
};

/**
 * One dose in the day's list: a medicine icon in a soft circle, the medicine with its time and
 * how to take it, and a status mark (✓ taken, ! missed, – anything else). Taken doses are
 * struck through. Tapping your own dose opens its actions: I took it / Skip, or Undo (after
 * asking), and "…" for Edit, Stop taking and Delete. A long press opens "…" straight away.
 */
export function TimelineItem({ dose, now, graceMinutes, canEdit, onChangeStatus }: TimelineItemProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const { members } = useSession();
  // On a soft tile (e.g. Today's Anytime strip) the open row turns white instead.
  const openFill = useControlFill('backgroundElement');
  const [open, setOpen] = useState(false);
  const [choosingReason, setChoosingReason] = useState(false);
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const actions = useMedicineActions();
  const { medicine } = dose;
  const status = timelineStatus(dose, now, graceMinutes);
  const ui = ROW_UI[status];
  const title = [medicine.name, dose.amount].filter(Boolean).join(' ');
  const time = doseTimeLabel(dose);
  // The status in words, where the mark alone would not say enough.
  const statusWord =
    status === 'skipped'
      ? skippedLabel(dose.skipReason, dose.skipNote)
      : status === 'missed'
        ? 'Missed'
        : status === 'due'
          ? 'Due now'
          : null;
  const detail = whenAndHow(time, medicine);
  const next = nextHint(medicine, dose.date);
  const warnings = medicineWarnings(medicine, members);
  const pending = dose.status === 'pending';
  const circle = 44 * Math.min(scale, 1.15);

  const change = (next: DoseStatus, skip?: SkipDetails | null) => {
    setOpen(false);
    setChoosingReason(false);
    setConfirmingUndo(false);
    onChangeStatus(next, skip);
  };

  const row = (
    <>
      <View
        style={[
          styles.circle,
          { width: circle, height: circle, backgroundColor: theme[ui.circle] },
        ]}>
        <PillIcon
          form={medicine.form}
          size={circle * 0.52}
          color={theme[ui.capsule]}
          light={theme.surface}
          outline={theme.text}
        />
      </View>
      <View style={styles.info}>
        <ThemedText
          type="item"
          themeColor={status === 'taken' ? 'textSecondary' : 'text'}
          style={status === 'taken' ? styles.struck : null}>
          {title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {detail}
        </ThemedText>
        {next ? (
          <ThemedText type="small" themeColor="textSecondary">
            {next}
          </ThemedText>
        ) : null}
        <TaperNote medicine={medicine} date={dose.date} />
        {statusWord ? (
          <ThemedText type="smallBold" themeColor={STATUS_UI[ui.badge].textColor}>
            {statusWord}
          </ThemedText>
        ) : null}
        <MedicineWarningBadge matches={warnings} />
      </View>
      <StatusBadge status={ui.badge} variant="mark" size={28 * Math.min(scale, 1.15)} />
    </>
  );
  const label = `${time}, ${title}, ${medicineDetail(medicine)}. ${next ? `${next}. ` : ''}${statusWord ?? STATUS_UI[ui.badge].label}.`;

  return (
    <View style={styles.wrap}>
      {canEdit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={
            pending
              ? 'Shows I took it and Skip. Long press for Stop taking and Delete.'
              : 'Shows Undo. Long press for Stop taking and Delete.'
          }
          accessibilityState={{ expanded: open }}
          accessibilityActions={[{ name: 'longpress', label: 'Stop taking or delete' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'longpress') actions.open(medicine);
          }}
          onPress={() => setOpen((o) => !o)}
          onLongPress={() => actions.open(medicine)}
          style={({ pressed }) => [
            styles.row,
            (pressed || open) && { backgroundColor: theme[openFill] },
          ]}>
          {row}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={label} style={styles.row}>
          {row}
        </View>
      )}

      {canEdit && open ? (
        <View style={styles.actions} accessibilityLiveRegion="polite">
          {pending && choosingReason ? (
            <SkipReasonChoices
              medicineName={medicine.name}
              onCancel={() => setChoosingReason(false)}
              onSkip={(skip) => change('skipped', skip)}
            />
          ) : pending ? (
            <View style={styles.buttons}>
              <View style={styles.grow}>
                <Button
                  label="I took it"
                  icon="check"
                  accessibilityLabel={`Mark ${medicine.name} as taken`}
                  onPress={() => change('taken')}
                />
              </View>
              <Button
                label="Skip"
                variant="secondary"
                accessibilityLabel={`Skip ${medicine.name}`}
                accessibilityHint="Asks why, then skips this dose"
                onPress={() => setChoosingReason(true)}
              />
              <MedicineMoreButton name={medicine.name} onPress={() => actions.open(medicine)} />
            </View>
          ) : (
            <View style={styles.buttons}>
              <Button
                label="Undo"
                variant="secondary"
                size="compact"
                accessibilityLabel={`Undo, mark ${medicine.name} as not ${dose.status === 'skipped' ? 'skipped' : 'taken'}`}
                onPress={() => setConfirmingUndo(true)}
              />
              <View style={styles.grow} />
              <MedicineMoreButton name={medicine.name} onPress={() => actions.open(medicine)} />
            </View>
          )}
        </View>
      ) : null}
      {confirmingUndo ? (
        <ConfirmDialog
          question={`Undo ${title} at ${time}?`}
          detail={`It will show as not ${dose.status === 'skipped' ? 'skipped' : 'taken'} again.`}
          confirmLabel="Undo"
          tone="danger"
          onConfirm={() => change('pending')}
          onCancel={() => setConfirmingUndo(false)}
        />
      ) : null}
      {actions.sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: MinTapTarget + 16,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    marginHorizontal: -Spacing.two,
    borderRadius: Radius.large,
  },
  circle: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: Spacing.half,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  actions: {
    gap: Spacing.two,
    paddingBottom: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
});
