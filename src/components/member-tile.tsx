import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { snoozedLabel, type MemberDaySummary } from '@/data/dose-status';
import { formatTime } from '@/data/format';
import type { Dose } from '@/data/types';
import type { TFunction } from '@/i18n';
import { usePersonColor } from '@/hooks/use-person-color';
import { useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { MemberAvatar } from './member-avatar';
import { ThemedText } from './themed-text';

/**
 * The one status line on a tile: "Missed 8:30 AM", "Next at 1:00 PM", "All taken"...
 * `doses` and `summary` are the member's day, with their own grace period applied.
 */
export function memberTileLine(
  t: TFunction,
  summary: MemberDaySummary,
  doses: Dose[],
  now: number
): { text: string; color: ThemeColor } {
  const [first, ...rest] = summary.overdue;
  if (first) {
    const skipped = first.status === 'skipped';
    const at = first.medicine.anyTime ? t('memberTile.anyTimeDose') : formatTime(t, first.scheduledAt);
    const text = t(skipped ? 'memberTile.skipped' : 'memberTile.missed', { time: at });
    return {
      text: rest.length > 0 ? t('memberTile.more', { text, count: rest.length }) : text,
      color: skipped ? 'textSecondary' : 'dangerText',
    };
  }
  if (summary.total === 0) return { text: t('memberDay.none'), color: 'textSecondary' };
  const next = doses
    .filter((d) => d.status === 'pending')
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  if (next) {
    const time = formatTime(t, next.scheduledAt);
    const due = new Date(next.scheduledAt).getTime() <= now;
    if (next.medicine.anyTime) return { text: t('timeline.anyTimeToday'), color: 'text' };
    const snoozed = due ? snoozedLabel(t, next, now) : null;
    if (snoozed) return { text: snoozed, color: 'text' };
    return { text: t(due ? 'memberTile.dueNow' : 'memberTile.nextAt', { time }), color: 'text' };
  }
  if (summary.taken === summary.total) return { text: t('memberTile.allTaken'), color: 'successText' };
  return { text: t('memberTile.doneForToday'), color: 'textSecondary' };
}

type MemberTileProps = {
  uid: string;
  /** Nickname, name, or "You". */
  title: string;
  /** Smaller, under the title: the real name, or "2 of 4 taken". */
  detail: string;
  /** The letter in the avatar. */
  initial: string;
  isMe: boolean;
  summary: MemberDaySummary;
  line: { text: string; color: ThemeColor };
  onPress: () => void;
  accessibilityLabel: string;
  width: number | '100%';
};

/**
 * One family member on the Family grid, on a tile in their own colour: their avatar inside
 * a ring that fills as they take their doses (green, or red once one is missed), a status
 * mark on the avatar, their name, and one status line on a white chip.
 */
export function MemberTile({
  uid,
  title,
  detail,
  initial,
  isMe,
  summary,
  line,
  onPress,
  accessibilityLabel,
  width,
}: MemberTileProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const person = usePersonColor(uid);

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={t('memberTile.hint')}
      style={[styles.tile, { width, backgroundColor: person.tile }]}>
      <MemberAvatar uid={uid} initial={initial} isMe={isMe} summary={summary} />
      <View style={styles.text}>
        <ThemedText type="cardName" numberOfLines={2} style={styles.center}>
          {title}
        </ThemedText>
        {detail ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2} style={styles.center}>
            {detail}
          </ThemedText>
        ) : null}
      </View>
      <View style={[styles.chip, { backgroundColor: theme.onTile }]}>
        <ThemedText type="smallBold" themeColor={line.color} style={styles.center}>
          {line.text}
        </ThemedText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 196,
    paddingVertical: Spacing.gutter,
  },
  text: {
    alignItems: 'center',
    gap: Spacing.half,
  },
  center: {
    textAlign: 'center',
  },
  chip: {
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.one,
    borderRadius: Radius.chip,
  },
});
