import { StyleSheet, View } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import type { MemberDaySummary } from '@/data/dose-status';
import { formatTime } from '@/data/format';
import type { Dose } from '@/data/types';
import { usePersonColor } from '@/hooks/use-person-color';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { RingArc } from './illustrations';
import { StatusMark } from './status-mark';
import { ThemedText } from './themed-text';

/**
 * The one status line on a tile: "Missed 8:30 AM", "Next at 1:00 PM", "All taken"...
 * `doses` and `summary` are the member's day, with their own grace period applied.
 */
export function memberTileLine(
  summary: MemberDaySummary,
  doses: Dose[],
  now: number
): { text: string; color: ThemeColor } {
  const [first, ...rest] = summary.overdue;
  if (first) {
    const word = first.status === 'skipped' ? 'Skipped' : 'Missed';
    const more = rest.length > 0 ? ` (+${rest.length})` : '';
    const at = first.medicine.anyTime ? 'any-time dose' : formatTime(first.scheduledAt);
    return {
      text: `${word} ${at}${more}`,
      color: word === 'Missed' ? 'dangerText' : 'textSecondary',
    };
  }
  if (summary.total === 0) return { text: 'No medicines today', color: 'textSecondary' };
  const next = doses
    .filter((d) => d.status === 'pending')
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  if (next) {
    const time = formatTime(next.scheduledAt);
    const due = new Date(next.scheduledAt).getTime() <= now;
    if (next.medicine.anyTime) return { text: 'Any time today', color: 'text' };
    return { text: due ? `Due now, ${time}` : `Next at ${time}`, color: 'text' };
  }
  if (summary.taken === summary.total) return { text: 'All taken', color: 'successText' };
  return { text: 'Done for today', color: 'textSecondary' };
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
  const theme = useTheme();
  const scale = useFontScale();
  const person = usePersonColor(uid);
  const ring = 68 * Math.min(scale, 1.15);
  const avatar = ring - 16;
  const fraction = summary.total > 0 ? summary.taken / summary.total : 0;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Opens their doses for today"
      style={[styles.tile, { width, backgroundColor: person.tile }]}>
      <View style={[styles.ring, { width: ring, height: ring }]}>
        <RingArc
          size={ring}
          stroke={4}
          fraction={fraction}
          color={summary.status === 'missed' ? theme.danger : theme.success}
          track={theme.onTile}
        />
        <View
          style={[
            styles.avatar,
            {
              width: avatar,
              height: avatar,
              backgroundColor: isMe ? theme.avatarMe : person.circle,
            },
          ]}>
          <ThemedText type="section" style={{ color: isMe ? theme.onAvatarMe : person.onCircle }}>
            {initial}
          </ThemedText>
        </View>
        <View style={[styles.mark, { borderColor: person.tile, backgroundColor: theme.onTile }]}>
          <StatusMark status={summary.status} size={22} />
        </View>
      </View>
      <View style={styles.text}>
        <ThemedText type="cardName" numberOfLines={2} style={styles.center}>
          {title}
        </ThemedText>
        {detail ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.center}>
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
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    padding: 2,
    borderRadius: Radius.pill,
    borderWidth: 2,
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
    paddingVertical: Spacing.one + 1,
    borderRadius: Radius.small,
  },
});
