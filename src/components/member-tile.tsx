import { StyleSheet, View } from 'react-native';

import { Spacing, type ThemeColor } from '@/constants/theme';
import type { MemberDaySummary } from '@/data/dose-status';
import { formatTime } from '@/data/format';
import type { Dose } from '@/data/types';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Card } from './card';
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
 * One family member on the Family grid: avatar with their initial, a status mark at the
 * top right, their name, and one status line. Missed tiles are tinted red.
 */
export function MemberTile({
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
  const avatar = 44 * Math.min(scale, 1.15);

  return (
    <Card
      tone={summary.status === 'missed' ? 'missed' : 'plain'}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Opens their doses for today"
      style={[styles.tile, { width }]}>
      <View style={styles.top}>
        <View
          style={[
            styles.avatar,
            {
              width: avatar,
              height: avatar,
              borderRadius: avatar / 2,
              backgroundColor: isMe ? theme.avatarMe : theme.avatar,
            },
          ]}>
          <ThemedText type="section" themeColor={isMe ? 'onAvatarMe' : 'onAvatar'}>
            {initial}
          </ThemedText>
        </View>
        <StatusMark status={summary.status} size={26} />
      </View>
      <View style={styles.text}>
        <ThemedText type="cardName" numberOfLines={2}>
          {title}
        </ThemedText>
        {detail ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {detail}
          </ThemedText>
        ) : null}
        <ThemedText type="smallBold" themeColor={line.color}>
          {line.text}
        </ThemedText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: {
    gap: Spacing.twoHalf,
    minHeight: 148,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    gap: Spacing.half,
  },
});
