import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { doseDisplayStatus } from '@/data/dose-status';
import { formatTime, timeOfDay, withFoodLabel, type TimeOfDay } from '@/data/format';
import { doseTimeLabel } from '@/data/schedule';
import { medicineWarnings } from '@/data/health-warnings';
import { useSession } from '@/data/session';
import { skippedLabel, type SkipDetails } from '@/data/skip-reasons';
import type { Dose, DoseStatus } from '@/data/types';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card, type CardTone } from './card';
import { MedicineWarningBadge } from './health-warning';
import { SkipReasonChoices } from './skip-reason-choices';
import { STATUS_UI, StatusBadge, type BadgeStatus } from './status-badge';
import { ThemedText } from './themed-text';

/** What a timeline row shows: the dose's status, with "due" for one inside its grace period. */
export type TimelineStatus = 'taken' | 'skipped' | 'missed' | 'due' | 'upcoming';

export function timelineStatus(dose: Dose, now: number, graceMinutes: number): TimelineStatus {
  const display = doseDisplayStatus(dose, now, graceMinutes);
  if (display !== 'pending') return display;
  return new Date(dose.scheduledAt).getTime() <= now ? 'due' : 'upcoming';
}

const UPCOMING_WORD: Record<TimeOfDay, string> = {
  Morning: 'This morning',
  Afternoon: 'This afternoon',
  Night: 'Tonight',
};

const ROW_UI: Record<TimelineStatus, { dot: ThemeColor; hollow: boolean; card: CardTone; badge: BadgeStatus }> = {
  taken: { dot: 'success', hollow: false, card: 'plain', badge: 'taken' },
  skipped: { dot: 'neutral', hollow: false, card: 'plain', badge: 'skipped' },
  missed: { dot: 'danger', hollow: false, card: 'missed', badge: 'missed' },
  due: { dot: 'neutral', hollow: false, card: 'soft', badge: 'due' },
  upcoming: { dot: 'neutral', hollow: true, card: 'soft', badge: 'pending' },
};

type TimelineItemProps = {
  dose: Dose;
  now: number;
  graceMinutes: number;
  /** False for someone else's dose: status only, no actions. */
  canEdit: boolean;
  onChangeStatus: (status: DoseStatus, skip?: SkipDetails | null) => void;
  first: boolean;
  last: boolean;
  /** True when the next row is later than now, so the line below this dot is dashed. */
  nextIsLater: boolean;
};

/**
 * One dose on the day's timeline: the time on the left, a dot on the line (green taken,
 * red missed, grey due now, hollow grey upcoming), and a card with the medicine and its status.
 * Tapping your own dose opens its actions: I took it / Skip, or Undo.
 */
export function TimelineItem({
  dose,
  now,
  graceMinutes,
  canEdit,
  onChangeStatus,
  first,
  last,
  nextIsLater,
}: TimelineItemProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const { members } = useSession();
  const [open, setOpen] = useState(false);
  const [choosingReason, setChoosingReason] = useState(false);
  const { medicine } = dose;
  const status = timelineStatus(dose, now, graceMinutes);
  const ui = ROW_UI[status];
  // "9:00" over "PM", or "Any" over "time" for a medicine taken any time of day.
  const [clock, meridiem] = medicine.anyTime ? ['Any', 'time'] : formatTime(dose.scheduledAt).split(' ');
  const later = new Date(dose.scheduledAt).getTime() > now;
  const title = [medicine.name, medicine.strength].filter(Boolean).join(' ');
  const statusWord =
    status === 'skipped'
      ? skippedLabel(dose.skipReason, dose.skipNote)
      : status === 'upcoming'
        ? medicine.anyTime
          ? 'Any time today'
          : UPCOMING_WORD[timeOfDay(dose.scheduledAt)]
        : undefined;
  const warnings = medicineWarnings(medicine, members);
  const pending = dose.status === 'pending';

  const change = (next: DoseStatus, skip?: SkipDetails | null) => {
    setOpen(false);
    setChoosingReason(false);
    onChangeStatus(next, skip);
  };

  const body = (
    <>
      <View style={styles.cardTop}>
        <View style={styles.info}>
          <ThemedText type="item">{title}</ThemedText>
          <ThemedText
            type="small"
            themeColor={ui.card === 'soft' ? 'onTintSoft' : 'textSecondary'}>
            {withFoodLabel(medicine.withFood)}
          </ThemedText>
        </View>
        <StatusBadge status={ui.badge} label={statusWord} />
      </View>
      <MedicineWarningBadge matches={warnings} />
    </>
  );

  return (
    <View style={styles.row}>
      <View style={[styles.time, { width: 52 * scale }]}>
        <ThemedText type="item">{clock}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {meridiem}
        </ThemedText>
      </View>

      <View style={styles.rail} importantForAccessibility="no-hide-descendants">
        <Line hidden={first} dashed={later} color={theme.timeline} fixed />
        <View
          style={[
            styles.dot,
            ui.hollow
              ? { borderColor: theme[ui.dot], borderWidth: 2.5, backgroundColor: theme.background }
              : { backgroundColor: theme[ui.dot] },
          ]}
        />
        <Line hidden={last && !later} dashed={last ? later : nextIsLater} color={theme.timeline} />
      </View>

      <View style={styles.cardColumn}>
        <Card
          tone={ui.card}
          onPress={canEdit ? () => setOpen((o) => !o) : undefined}
          accessibilityLabel={`${doseTimeLabel(dose)}, ${title}, ${withFoodLabel(medicine.withFood)}. ${statusWord ?? STATUS_UI[ui.badge].label}.`}
          accessibilityHint={
            canEdit ? (pending ? 'Shows I took it and Skip' : 'Shows Undo') : undefined
          }
          style={styles.card}>
          {body}
        </Card>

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
              </View>
            ) : (
              <Button
                label="Undo"
                variant="secondary"
                size="compact"
                accessibilityLabel={`Undo, mark ${medicine.name} as not taken`}
                onPress={() => change('pending')}
              />
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** A piece of the timeline's line: solid before now, dashed after. */
function Line({
  hidden,
  dashed,
  color,
  fixed = false,
}: {
  hidden: boolean;
  dashed: boolean;
  color: string;
  /** The short piece above the dot; otherwise it fills the rest of the row. */
  fixed?: boolean;
}) {
  const style = fixed ? styles.lineTop : styles.lineRest;
  if (hidden) return <View style={style} />;
  if (!dashed) return <View style={[style, styles.line, { backgroundColor: color }]} />;
  return (
    <View style={[style, styles.dashClip]}>
      {/* Laid out absolutely, so the dashes never make the row taller. */}
      <View style={styles.dashes}>
        {Array.from({ length: fixed ? 2 : 24 }, (_, i) => (
          <View key={i} style={[styles.dash, { backgroundColor: color }]} />
        ))}
      </View>
    </View>
  );
}

const DOT = 14;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  time: {
    paddingTop: Spacing.three,
    alignItems: 'flex-end',
  },
  rail: {
    width: DOT + 4,
    alignItems: 'center',
  },
  lineTop: {
    height: Spacing.three + 4,
    width: 2,
  },
  lineRest: {
    flex: 1,
    width: 2,
  },
  line: {
    borderRadius: 1,
  },
  dashClip: {
    overflow: 'hidden',
  },
  dashes: {
    position: 'absolute',
    top: 0,
    left: 0,
    gap: 4,
    paddingTop: 3,
  },
  dash: {
    width: 2,
    height: 6,
    borderRadius: 1,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
  cardColumn: {
    flex: 1,
    gap: Spacing.two,
    paddingBottom: Spacing.twoHalf,
  },
  card: {
    gap: Spacing.one,
    paddingVertical: Spacing.twoHalf + 2,
    borderRadius: Radius.large - 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  info: {
    flex: 1,
    gap: Spacing.half,
  },
  actions: {
    gap: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
});
