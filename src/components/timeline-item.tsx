import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MinTapTarget, PersonColors, Radius, Spacing } from '@/constants/theme';
import { doseDisplayStatus, snoozedLabel } from '@/data/dose-status';
import { medicineSeed } from '@/data/medicine-seed';
import { canMarkDose, needsEarlyConfirmation, takenTiming } from '@/data/dose-timing';
import { doseTitle, withFoodLabel } from '@/data/format';
import type { TFunction } from '@/i18n';
import { medicineWarnings } from '@/data/health-warnings';
import { doseTimeLabel, isEveryDay, nextDueLabel, scheduleLabel } from '@/data/schedule';
import { useSession } from '@/data/session';
import { skippedLabel, type SkipDetails } from '@/data/skip-reasons';
import type { Dose, DoseStatus, Medicine } from '@/data/types';
import { useControlFill } from '@/hooks/use-surface';
import { useFontScale, useResolvedScheme, useTheme } from '@/hooks/use-theme';

import { AddSkipReason } from './add-skip-reason';
import { Button } from './button';
import { ConfirmDialog } from './confirm-dialog';
import { MedicineWarningBadge } from './health-warning';
import { MedicineIcon } from './medicine-icon';
import { MedicineMoreButton, useMedicineActions } from './medicine-actions';
import { useScrollIntoView } from './screen';
import { SkipReasonChoices } from './skip-reason-choices';
import { STATUS_UI, StatusBadge, statusLabel, type BadgeStatus } from './status-badge';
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
export function medicineDetail(t: TFunction, medicine: Medicine): string {
  const food = withFoodLabel(t, medicine.withFood);
  if (isEveryDay(medicine.schedule)) return food;
  // Only the first letter is lowered, so day names (and German nouns) keep their capitals.
  return t('detail.joined', { first: food, second: lowerFirst(scheduleLabel(t, medicine.schedule)) });
}

/**
 * For a medicine not taken every day, when the next dose after this day is: "Next:
 * tomorrow", "Next: Sunday" or "Next: 3 Jan". Null for every day, or if none is left.
 */
export function nextHint(t: TFunction, medicine: Medicine, date: string): string | null {
  if (medicine.schedule.type === 'asNeeded' || isEveryDay(medicine.schedule)) return null;
  return nextDueLabel(t, medicine, date);
}

/** "After food" → "after food", for use mid-sentence. */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * When, then how: "8:00 AM, before food". An any-time medicine that also doesn't mind food
 * says "Any time" once, not "Any time, any time".
 */
export function whenAndHow(t: TFunction, when: string, medicine: Medicine): string {
  if (medicine.anyTime && medicine.withFood === 'any') {
    if (isEveryDay(medicine.schedule)) return when;
    return t('detail.joined', { first: when, second: lowerFirst(scheduleLabel(t, medicine.schedule)) });
  }
  return t('detail.joined', { first: when, second: lowerFirst(medicineDetail(t, medicine)) });
}

type TimelineItemProps = {
  dose: Dose;
  line?: string;
  now: number;
  graceMinutes: number;
  /** False for someone else's dose: status only, no actions. */
  canEdit: boolean;
  /** Opened from its reminder: shown tinted, with I took it / Skip already open. */
  highlighted?: boolean;
  onChangeStatus: (status: DoseStatus, skip?: SkipDetails | null) => void;
};

/**
 * "8:00 AM" → ["8:00", "AM"], for the big time on a dose card. A clock with nothing after
 * the digits ("20:30"), or with the period first, stays whole.
 */
function splitClock(label: string): [string, string | null] {
  const match = /^([\d:.]+)\s*(\S.*)$/u.exec(label);
  return match ? [match[1], match[2]] : [label, null];
}

/**
 * One dose in the day's list, as a card of its own like a compartment of a pill box: the
 * time, big, in a block in the medicine's colour (a pill in a circle for an any-time
 * dose), the medicine with how to take it, and a status mark (✓ taken, ! missed, –
 * anything else). Taken doses are struck through. Tap a pending dose for I took it /
 * Skip, which open inside the card. Undo sits under the mark, and the menu stays at the
 * right edge. A long press also opens the menu.
 */
export function TimelineItem({
  dose,
  line,
  now,
  graceMinutes,
  canEdit: owner,
  highlighted = false,
  onChangeStatus,
}: TimelineItemProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scale = useFontScale();
  const { members } = useSession();
  const palette = PersonColors[useResolvedScheme()];
  // On a soft tile (e.g. Today's Anytime strip) the card is the raised colour instead.
  const cardFill = useControlFill('backgroundElement');
  // Until tapped, a highlighted dose starts open.
  const [openChoice, setOpen] = useState<boolean | null>(null);
  const open = openChoice ?? highlighted;
  const [choosingReason, setChoosingReason] = useState(false);
  const canEdit = owner && canMarkDose(dose, now);
  const [confirmingEarly, setConfirmingEarly] = useState(false);
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const actions = useMedicineActions();
  const { medicine } = dose;
  const status = timelineStatus(dose, now, graceMinutes);
  const timing = status === 'taken' ? takenTiming(t, dose.minutesOffset) : null;
  const badge: BadgeStatus = status === 'upcoming' ? 'pending' : status;
  const caring = badge === 'taken' || status === 'upcoming' ? line : undefined;
  const title = doseTitle(medicine.name, dose.amount);
  const time = doseTimeLabel(t, dose);
  const statusWord =
    status === 'skipped'
      ? skippedLabel(t, dose.skipReason, dose.skipNote)
      : status === 'missed'
        ? t('status.missed')
        : status === 'due'
          ? (snoozedLabel(t, dose, now) ?? t('status.due'))
          : timing?.label;
  // The time has its own block, so the line under the name only says how to take it.
  const timed = !medicine.anyTime;
  const detail = timed ? medicineDetail(t, medicine) : whenAndHow(t, time, medicine);
  const [clock, dayPeriod] = splitClock(time);
  const tone = palette[medicineSeed(medicine.id) % palette.length];
  const next = nextHint(t, medicine, dose.date);
  const warnings = medicineWarnings(medicine, members);
  const pending = dose.status === 'pending';
  const lit = highlighted && pending;

  // A dose a reminder opened Today for scrolls into view once the page has laid out
  // (Today may only just have opened), as the water card does.
  const ref = useRef<ViewInstance>(null);
  const scrollIntoView = useScrollIntoView();
  const latestScroll = useRef(scrollIntoView);
  useEffect(() => {
    latestScroll.current = scrollIntoView;
  });
  useEffect(() => {
    if (!lit) return;
    const timer = setTimeout(() => latestScroll.current?.(ref.current), 400);
    return () => clearTimeout(timer);
  }, [lit]);

  const change = (next: DoseStatus, skip?: SkipDetails | null) => {
    setOpen(false);
    setChoosingReason(false);
    setConfirmingUndo(false);
    setConfirmingEarly(false);
    onChangeStatus(next, skip);
  };

  const row = (
    <>
      {timed ? (
        <View
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[styles.time, { backgroundColor: tone.circle }]}>
          <ThemedText type="cardName" numberOfLines={1} adjustsFontSizeToFit style={styles.center}>
            {clock}
          </ThemedText>
          {dayPeriod ? (
            <ThemedText type="smallBold" numberOfLines={1} style={styles.center}>
              {dayPeriod}
            </ThemedText>
          ) : null}
        </View>
      ) : (
        <MedicineIcon id={medicine.id} />
      )}
      <View style={styles.info}>
        <ThemedText
          type="item"
          themeColor={badge === 'taken' ? 'textSecondary' : 'text'}
          style={badge === 'taken' ? styles.struck : null}>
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
          <ThemedText type="smallBold" themeColor={timing?.color ?? STATUS_UI[badge].textColor}>
            {statusWord}
          </ThemedText>
        ) : null}
        {caring ? <ThemedText type="small" themeColor="textSecondary">{caring}</ThemedText> : null}
        <MedicineWarningBadge matches={warnings} />
      </View>
    </>
  );
  const label = t('timelineItem.label', {
    time,
    title,
    detail: medicineDetail(t, medicine),
    next: next ? `${next}. ` : '',
    status: statusWord ?? statusLabel(t, badge),
    caring: caring ?? '',
  }).trim();

  return (
    <View
      ref={ref}
      style={[
        styles.wrap,
        { backgroundColor: theme[cardFill] },
        lit && { backgroundColor: theme.tintSoft, borderColor: theme.primary },
      ]}>
      <View style={styles.row}>
        {canEdit ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={pending ? t('timelineItem.hintPending') : t('timelineItem.hintDone')}
            accessibilityState={pending ? { expanded: open } : undefined}
            onPress={() => (pending ? setOpen(!open) : actions.open(medicine))}
            onLongPress={() => actions.open(medicine)}
            style={({ pressed }) => [styles.content, pressed && styles.pressed]}>
            {row}
          </Pressable>
        ) : (
          <View accessible accessibilityLabel={label} style={styles.content}>
            {row}
          </View>
        )}
        <View style={styles.status}>
          <StatusBadge status={badge} variant="mark" size={28 * Math.min(scale, 1.15)} />
          {canEdit && !pending ? (
            <Button
              label={t('timelineItem.undo')}
              variant="text"
              size="small"
              accessibilityLabel={t(dose.status === 'skipped' ? 'timelineItem.undoSkippedLabel' : 'timelineItem.undoTakenLabel', { medicine: medicine.name })}
              onPress={() => setConfirmingUndo(true)}
            />
          ) : null}
        </View>
        {canEdit ? (
          <MedicineMoreButton compact name={medicine.name} onPress={() => actions.open(medicine)} />
        ) : null}
      </View>

      {canEdit && dose.status === 'skipped' && !dose.skipReason ? (
        <View style={styles.addReason}>
          <AddSkipReason dose={dose} />
        </View>
      ) : null}

      {canEdit && pending && open ? (
        <View style={styles.actions} accessibilityLiveRegion="polite">
          {choosingReason ? (
            <SkipReasonChoices
              medicineName={medicine.name}
              size="medium"
              onCancel={() => setChoosingReason(false)}
              onSkip={(skip) => change('skipped', skip)}
            />
          ) : (
            <View style={styles.buttons}>
              <View style={styles.grow}>
                <Button
                  label={t('dose.iTookIt')}
                  icon="check"
                  size="medium"
                  accessibilityLabel={t('dose.markTaken', { medicine: medicine.name })}
                  onPress={() => {
                    if (needsEarlyConfirmation(dose, Date.now())) setConfirmingEarly(true);
                    else change('taken');
                  }}
                />
              </View>
              <Button
                label={t('dose.skip')}
                variant="secondary"
                accessibilityLabel={t('dose.skipMedicine', { medicine: medicine.name })}
                accessibilityHint={t('dose.skipHint')}
                onPress={() => setChoosingReason(true)}
              />
            </View>
          )}
        </View>
      ) : null}
      {confirmingEarly && canEdit && pending ? (
        <ConfirmDialog
          question={t('timelineItem.earlyQuestion', { time })}
          confirmLabel={t('timelineItem.markTaken')}
          onConfirm={() => change('taken')}
          onCancel={() => setConfirmingEarly(false)}
        />
      ) : null}
      {confirmingUndo ? (
        <ConfirmDialog
          question={t('timelineItem.undoQuestion', { title, time })}
          detail={t(dose.status === 'skipped' ? 'timelineItem.undoSkippedDetail' : 'timelineItem.undoTakenDetail')}
          confirmLabel={t('timelineItem.undo')}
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
    gap: Spacing.twoHalf,
    padding: Spacing.twoHalf,
    borderRadius: Radius.card,
    // Always there (clear unless highlighted), so lighting a dose never shifts it.
    borderWidth: 2,
    borderColor: 'transparent',
  },
  time: {
    minWidth: 68,
    minHeight: 64,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    borderRadius: Radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  status: {
    alignItems: 'center',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: MinTapTarget + 16,
    borderRadius: Radius.input,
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
  },
  addReason: {
    alignSelf: 'flex-start',
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
});
