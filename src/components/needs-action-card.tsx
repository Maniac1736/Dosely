import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { PersonColors, Radius, Spacing } from '@/constants/theme';
import { doseTitle, formatTime, periodPhrase, periodTitle, timeOfDay, type TimeOfDay } from '@/data/format';
import { snoozedLabel } from '@/data/dose-status';
import { medicineWarnings } from '@/data/health-warnings';
import { useSession } from '@/data/session';
import type { SkipDetails } from '@/data/skip-reasons';
import type { Dose, DoseStatus } from '@/data/types';
import { useNow } from '@/hooks/use-now';
import { useResolvedScheme, useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { MedicineWarningBadge } from './health-warning';
import { DoneMedallion } from './illustrations';
import { MedicineMoreButton, useMedicineActions } from './medicine-actions';
import { MedicineIcon } from './medicine-icon';
import { SkipReasonChoices } from './skip-reason-choices';
import { StatusBadge } from './status-badge';
import { TaperNote } from './taper-note';
import { ThemedText } from './themed-text';
import { medicineDetail, whenAndHow } from './timeline-item';

type NeedsActionCardProps = {
  dose: Dose;
  /** missed: past its grace period. due: its time has come, still inside the grace period. */
  kind: 'missed' | 'due';
  /** How many other doses also need action. */
  more: number;
  /** Where the dose is from when it is not in the tile being looked at, e.g. "From this morning". */
  from?: string;
  onChangeStatus: (status: DoseStatus, skip?: SkipDetails | null) => void;
};

/**
 * The floating white card at the top of Today, shown only while a dose is missed or due
 * now: a medicine icon, "! Missed at 9:00 AM", the medicine and how to take it, then a big
 * "I took it" and "Skip". It is always the most urgent dose of the day, so it can be from
 * another part of the day than the tile chosen below; `from` then says which.
 */
export function NeedsActionCard({ dose, kind, more, from, onChangeStatus }: NeedsActionCardProps) {
  const { t } = useTranslation();
  const { members } = useSession();
  const actions = useMedicineActions();
  const [choosingReason, setChoosingReason] = useState(false);
  const now = useNow();
  const { medicine } = dose;
  const title = doseTitle(medicine.name, dose.amount);
  const time = formatTime(t, dose.scheduledAt);
  // An any-time dose has no clock time to show, only its day.
  const when = medicine.anyTime
    ? kind === 'missed'
      ? t('needsAction.missedAnyTime')
      : t('needsAction.dueAnyTime')
    : kind === 'missed'
      ? t('needsAction.missedAt', { time })
      : (snoozedLabel(t, dose, now) ?? t('memberTile.dueNow', { time }));

  return (
    <View accessibilityLiveRegion="polite">
      <Card tone="raised" style={styles.card}>
        <View style={styles.top}>
          <MedicineIcon id={medicine.id} />
          <View style={styles.grow}>
            {from ? (
              <ThemedText type="smallBold" themeColor="textSecondary">
                {from}
              </ThemedText>
            ) : null}
            <StatusBadge status={kind} variant="pill" label={when} />
            <ThemedText type="hero" accessibilityRole="header">
              {title}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {medicineDetail(t, medicine)}
            </ThemedText>
            <TaperNote medicine={medicine} date={dose.date} />
          </View>
          <MedicineMoreButton compact name={medicine.name} onPress={() => actions.open(medicine)} />
        </View>
        <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />

        <View style={styles.actions}>
          {choosingReason ? (
            <SkipReasonChoices
              medicineName={medicine.name}
              onCancel={() => setChoosingReason(false)}
              onSkip={(skip) => {
                setChoosingReason(false);
                onChangeStatus('skipped', skip);
              }}
            />
          ) : (
            <View style={styles.buttons}>
              <View style={styles.grow}>
                <Button
                  label={t('dose.iTookIt')}
                  accessibilityLabel={t('dose.markTaken', { medicine: medicine.name })}
                  onPress={() => onChangeStatus('taken')}
                />
              </View>
              <Button
                label={t('dose.skip')}
                variant="secondary"
                size="large"
                accessibilityLabel={t('dose.skipMedicine', { medicine: medicine.name })}
                accessibilityHint={t('dose.skipHint')}
                onPress={() => setChoosingReason(true)}
              />
            </View>
          )}
        </View>

        {more > 0 ? (
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.more}>
            {t('needsAction.more', { count: more })}
          </ThemedText>
        ) : null}
      </Card>
      {actions.sheet}
    </View>
  );
}

/** The person colour that tints the next-dose card: peach morning, butter afternoon, lavender night. */
const PERIOD_TINT: Record<TimeOfDay, number> = { Morning: 0, Afternoon: 4, Night: 2 };

type AllDoneProps = {
  /** today: nothing left for the day. period: the part of the day it is now is done. */
  scope: 'today' | 'period';
  beforeMorning: boolean;
  /** The part of the day it is now, for "All done for this morning". */
  period: TimeOfDay;
  taken: number;
  total: number;
  /** The next dose still to take today, if any. */
  next: Dose | null;
  nextLine?: string;
};

/**
 * In the same spot once nothing needs you: the all-done medallion, a line on how the day
 * went, and the next dose still to come.
 */
export function AllDone({ scope, period, taken, total, next, nextLine, beforeMorning }: AllDoneProps) {
  const { t } = useTranslation();
  const allTaken = taken === total;
  const title =
    scope === 'period'
      ? t('allDone.forPeriod', { period: periodPhrase(t, period) })
      : allTaken
        ? t('allDone.forToday')
        : t('allDone.nothingLeft');
  const body =
    scope === 'today'
      ? allTaken
        ? t('allDone.tookAll', { count: total })
        : t('allDone.restSkipped', { taken, total })
      : total === 0
        ? t('timeline.noDoses')
        : t('allDone.soFar', { taken, total });

  return (
    <View style={styles.done} accessibilityLiveRegion="polite">
      <DoneMedallion size={190} />
      <ThemedText type="title" accessibilityRole="header" style={styles.center}>
        {title}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {body}
      </ThemedText>
      {next ? <NextDoseCard dose={next} line={nextLine} beforeMorning={beforeMorning} /> : null}
    </View>
  );
}

/** "Next dose: Atorvastatin 10 mg, tonight at 9:00 PM, after food." */
export function NextDoseCard({
  dose,
  line,
  beforeMorning,
}: {
  dose: Dose;
  line?: string;
  beforeMorning: boolean;
}) {
  const { t } = useTranslation();
  const scheme = useResolvedScheme();
  const theme = useTheme();
  const people = PersonColors[scheme];
  const { medicine } = dose;
  const period = timeOfDay(dose.scheduledAt);
  const title = doseTitle(medicine.name, dose.amount);
  const when = medicine.anyTime
    ? t('timeline.anyTimeToday')
    : t('nextDose.when', {
        period: beforeMorning ? t('dates.today') : periodTitle(t, period),
        time: formatTime(t, dose.scheduledAt),
      });
  const detail = whenAndHow(t, when, medicine);

  return (
    <View
      accessible
      accessibilityLabel={t('nextDose.label', { title, detail, line: line ?? '' }).trim()}
      style={[
        styles.next,
        // Lavender in dark mode; in light mode, tinted by the part of the day.
        { backgroundColor: scheme === 'dark' ? theme.nightSoft : people[PERIOD_TINT[period]].tile },
      ]}>
      <MedicineIcon id={medicine.id} />
      <View style={styles.grow}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {t('nextDose.title')}
        </ThemedText>
        <ThemedText type="item">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {detail}
        </ThemedText>
        {line ? <ThemedText type="small" themeColor="textSecondary">{line}</ThemedText> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.gutter,
    gap: Spacing.twoHalf,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  actions: {
    marginTop: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
  },
  grow: {
    flex: 1,
    gap: Spacing.one,
  },
  more: {
    textAlign: 'center',
  },
  done: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  next: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
});
