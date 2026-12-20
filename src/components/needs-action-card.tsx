import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PersonColors, Radius, Spacing } from '@/constants/theme';
import { formatTime, PERIOD_PHRASE, periodTitle, timeOfDay, type TimeOfDay } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { useSession } from '@/data/session';
import type { SkipDetails } from '@/data/skip-reasons';
import type { Dose, DoseStatus } from '@/data/types';
import { useFontScale, useResolvedScheme, useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { MedicineWarningBadge } from './health-warning';
import { DoneMedallion, PeriodIcon } from './illustrations';
import { PillIcon } from './pill-icon';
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
  const theme = useTheme();
  const scale = useFontScale();
  const { members } = useSession();
  const [choosingReason, setChoosingReason] = useState(false);
  const { medicine } = dose;
  const title = [medicine.name, dose.amount].filter(Boolean).join(' ');
  const time = formatTime(dose.scheduledAt);
  // An any-time dose has no clock time to show, only its day.
  const when = medicine.anyTime
    ? kind === 'missed'
      ? 'Missed today, any time'
      : 'Due today, any time'
    : kind === 'missed'
      ? `Missed at ${time}`
      : `Due now, ${time}`;
  const circle = 56 * Math.min(scale, 1.15);

  return (
    <View accessibilityLiveRegion="polite">
      <Card tone="raised" style={styles.card}>
        <View style={styles.top}>
          <View
            style={[
              styles.circle,
              {
                width: circle,
                height: circle,
                backgroundColor: kind === 'missed' ? theme.dangerSoft : theme.tintSoft,
              },
            ]}>
            <PillIcon
              form={medicine.form}
              size={circle * 0.5}
              color={kind === 'missed' ? theme.danger : theme.primary}
              light={theme.surface}
              outline={theme.text}
            />
          </View>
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
              {medicineDetail(medicine)}
            </ThemedText>
            <TaperNote medicine={medicine} date={dose.date} />
          </View>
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
                  label="I took it"
                  accessibilityLabel={`Mark ${medicine.name} as taken`}
                  onPress={() => onChangeStatus('taken')}
                />
              </View>
              <Button
                label="Skip"
                variant="secondary"
                accessibilityLabel={`Skip ${medicine.name}`}
                accessibilityHint="Asks why, then skips this dose"
                onPress={() => setChoosingReason(true)}
              />
            </View>
          )}
        </View>

        {more > 0 ? (
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.more}>
            +{more} more {more === 1 ? 'needs' : 'need'} action today
          </ThemedText>
        ) : null}
      </Card>
    </View>
  );
}

/** The person colour that tints the next-dose card: peach morning, butter afternoon, lavender night. */
const PERIOD_TINT: Record<TimeOfDay, number> = { Morning: 0, Afternoon: 4, Night: 2 };

type AllDoneProps = {
  /** today: nothing left for the day. period: the part of the day it is now is done. */
  scope: 'today' | 'period';
  /** The part of the day it is now, for "All done for this morning". */
  period: TimeOfDay;
  taken: number;
  total: number;
  /** The next dose still to take today, if any. */
  next: Dose | null;
};

/**
 * In the same spot once nothing needs you: the all-done medallion, a line on how the day
 * went, and the next dose still to come.
 */
export function AllDone({ scope, period, taken, total, next }: AllDoneProps) {
  const allTaken = taken === total;
  const title =
    scope === 'period'
      ? `All done for ${PERIOD_PHRASE[period]}`
      : allTaken
        ? 'All done for today'
        : 'Nothing left for today';
  const body =
    scope === 'today'
      ? allTaken
        ? `You took all ${total} ${total === 1 ? 'dose' : 'doses'} today. See you tomorrow.`
        : `${taken} of ${total} taken. The rest were skipped.`
      : `${taken} of ${total} taken so far today.`;

  return (
    <View style={styles.done} accessibilityLiveRegion="polite">
      <DoneMedallion size={190} />
      <ThemedText type="title" accessibilityRole="header" style={styles.center}>
        {title}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {body}
      </ThemedText>
      {next ? <NextDoseCard dose={next} /> : null}
    </View>
  );
}

/** "Next dose: Atorvastatin 10 mg, tonight at 9:00 PM, after food." */
function NextDoseCard({ dose }: { dose: Dose }) {
  const theme = useTheme();
  const people = PersonColors[useResolvedScheme()];
  const { medicine } = dose;
  const period = timeOfDay(dose.scheduledAt);
  const title = [medicine.name, dose.amount].filter(Boolean).join(' ');
  const when = medicine.anyTime
    ? 'Any time today'
    : `${periodTitle(period)} at ${formatTime(dose.scheduledAt)}`;
  const detail = whenAndHow(when, medicine);

  return (
    <View
      accessible
      accessibilityLabel={`Next dose: ${title}. ${detail}.`}
      style={[styles.next, { backgroundColor: people[PERIOD_TINT[period]].tile }]}>
      <View style={[styles.nextIcon, { backgroundColor: theme.onTile }]}>
        <PeriodIcon period={period} size={24} color={period === 'Night' ? theme.text : theme.sun} />
      </View>
      <View style={styles.grow}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          Next dose
        </ThemedText>
        <ThemedText type="item">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {detail}
        </ThemedText>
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
  circle: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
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
    padding: Spacing.three + 2,
    borderRadius: Radius.large,
  },
  nextIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
