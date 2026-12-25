import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing } from '@/constants/theme';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { doseTitle, formatDay, formatTime, formatWeekdayDay, withFoodPhrase } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { joinWords } from '@/data/join-words';
import { isoDateOf, loggedDoses, strengthLabel, takenNowDose, type LogIndex } from '@/data/schedule';
import { useSession } from '@/data/session';
import type { Dose, Medicine } from '@/data/types';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';
import type { TFunction } from '@/i18n';

import { Button } from './button';
import { ConfirmDialog } from './confirm-dialog';
import { FormError } from './form-error';
import { MedicineWarningBadge } from './health-warning';
import { Icon } from './icon';
import { MedicineIcon } from './medicine-icon';
import { MedicineMoreButton, useMedicineActions } from './medicine-actions';
import { ThemedText } from './themed-text';

const timeOf = (t: TFunction, dose: Dose) => formatTime(t, dose.scheduledAt);

/** "Took one now" this soon after the last one asks first, in case of a double tap. */
const RECENT_MINUTES = 30;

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
 * "Taken today at [9:10 AM ×] [2:45 PM ×] [8:30 PM ×] 3 today": every time "Took one now"
 * was tapped that day, newest last, and how many. × asks "Remove the 2:45 PM dose?" first.
 * View-only for anyone but the owner. Never shown as missed: these doses are never due.
 */
export function WhenNeededTimes({ medicine, logs, date, now, canEdit }: WhenNeededTimesProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  const { setDoseStatus } = useFamilyData();
  const [removing, setRemoving] = useState<Dose | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = date === isoDateOf(now);
  const doses = takenOn(medicine, logs, date);
  const onDate = formatWeekdayDay(t, date);
  const count = today
    ? t('whenNeeded.countToday', { count: doses.length })
    : t('whenNeeded.countTimes', { count: doses.length });
  const times = joinWords(t, doses.map((d) => timeOf(t, d)));

  if (doses.length === 0) {
    return (
      <ThemedText type="smallBold" themeColor="textSecondary">
        {today ? t('whenNeeded.notTakenToday') : t('whenNeeded.notTakenOn', { date: onDate })}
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
        accessibilityLabel={t('whenNeeded.takenLabel', {
          taken: today
            ? t('whenNeeded.takenTodayAt', { times })
            : t('whenNeeded.takenOnAt', { date: onDate, times }),
          count,
        })}>
        <ThemedText type="smallBold" themeColor="successText">
          ✓ {today ? t('whenNeeded.takenTodayAtPrefix') : t('whenNeeded.takenOnAtPrefix', { date: onDate })}
        </ThemedText>
        {doses.map((dose) => (
          <View key={dose.id} style={[styles.timeChip, { backgroundColor: fill }]}>
            <ThemedText type="smallBold">{timeOf(t, dose)}</ThemedText>
            {canEdit ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('whenNeeded.removeLabel', { time: timeOf(t, dose) })}
                hitSlop={12}
                onPress={() => setRemoving(dose)}
                style={({ pressed }) => [styles.removeTime, pressed && styles.pressed]}>
                <Icon name="close" size={16} color={theme.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        ))}
        <ThemedText type="smallBold" themeColor="textSecondary">
          {count}
        </ThemedText>
      </View>
      {removing ? (
        <ConfirmDialog
          question={t('whenNeeded.removeQuestion', { time: timeOf(t, removing) })}
          detail={
            today
              ? t('whenNeeded.removeDetailToday', { medicine: medicine.name, time: timeOf(t, removing) })
              : t('whenNeeded.removeDetailOn', {
                  medicine: medicine.name,
                  time: timeOf(t, removing),
                  date: onDate,
                })
          }
          confirmLabel={t('removable.remove')}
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
  line,
}: {
  medicine: Medicine;
  logs: LogIndex;
  now: number;
  canEdit?: boolean;
  line?: string;
}) {
  const { t } = useTranslation();
  const { members } = useSession();
  const { setDoseStatus } = useFamilyData();
  const [error, setError] = useState<string | null>(null);
  // The last dose, when "Took one now" comes less than RECENT_MINUTES after it.
  const [recent, setRecent] = useState<{ time: string; minutes: number } | null>(null);
  const actions = useMedicineActions();

  const today = isoDateOf(now);
  const takenToday = takenOn(medicine, logs, today);
  const lastBefore = loggedDoses(medicine, logs)
    .filter((d) => d.status === 'taken' && d.date < today)
    .pop();
  const title = doseTitle(medicine.name, strengthLabel(t, medicine));
  const how =
    medicine.withFood === 'any'
      ? t('whenNeeded.title')
      : t('whenNeeded.titleWithFood', { food: withFoodPhrase(t, medicine.withFood) });

  const tookOne = (checked: boolean) => {
    setError(null);
    setRecent(null);
    const at = Date.now();
    const last = takenToday.at(-1);
    const minutes = last ? Math.floor((at - new Date(last.scheduledAt).getTime()) / 60_000) : null;
    if (!checked && last && minutes !== null && minutes < RECENT_MINUTES) {
      setRecent({ time: timeOf(t, last), minutes: Math.max(0, minutes) });
      return;
    }
    setDoseStatus(takenNowDose(medicine, logs, at), 'taken').catch((e) =>
      setError(dataErrorMessage(e))
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <MedicineIcon id={medicine.id} />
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
              {t('whenNeeded.lastTaken', { date: formatDay(t, lastBefore.date), time: timeOf(t, lastBefore) })}
            </ThemedText>
          ) : null}
          {medicine.notes ? (
            <ThemedText type="small" themeColor="textSecondary">
              {medicine.notes}
            </ThemedText>
          ) : null}
          {line ? <ThemedText type="small" themeColor="textSecondary">{line}</ThemedText> : null}
          <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />
        </View>
        {canEdit ? (
          <MedicineMoreButton compact name={medicine.name} onPress={() => actions.open(medicine)} />
        ) : null}
      </View>
      {canEdit ? (
        <View style={styles.buttons}>
          <Button
            label={t('whenNeeded.tookOne')}
            icon="check"
            variant="secondary"
            size="medium"
            fit
            accessibilityLabel={t('whenNeeded.tookOneLabel', { medicine: medicine.name })}
            accessibilityHint={t('whenNeeded.tookOneHint')}
            onPress={() => tookOne(false)}
          />
        </View>
      ) : null}
      {recent ? (
        <ConfirmDialog
          question={t('whenNeeded.recentQuestion', { medicine: medicine.name })}
          detail={t('whenNeeded.recentDetail', { time: recent.time, count: recent.minutes })}
          confirmLabel={t('whenNeeded.recentConfirm')}
          onConfirm={() => tookOne(true)}
          onCancel={() => setRecent(null)}
        />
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
    gap: Spacing.two,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    minHeight: 32,
    paddingLeft: Spacing.twoHalf,
    paddingRight: Spacing.two,
    borderRadius: Radius.pill,
  },
  // With hitSlop the × is a 48 pt target.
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
