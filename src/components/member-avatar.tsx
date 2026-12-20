import { StyleSheet, View } from 'react-native';

import { Radius } from '@/constants/theme';
import type { MemberDaySummary } from '@/data/dose-status';
import { usePersonColor } from '@/hooks/use-person-color';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { RingArc } from './illustrations';
import { StatusMark } from './status-mark';
import { ThemedText } from './themed-text';

type MemberAvatarProps = {
  uid: string;
  initial: string;
  isMe: boolean;
  /** Their day: draws the taken ring and the status mark. Leave out for a plain avatar. */
  summary?: MemberDaySummary;
  /** Outer size before text scaling. */
  size?: number;
  /** What the ring's gap and the mark's outline should blend into. */
  backdrop?: string;
};

/**
 * A member's initial in their own colour (yours in ink and marigold). With their day, it
 * sits in a ring that fills as they take their doses, green, or red once one is missed,
 * with their status mark (✓ ! –) on the corner.
 */
export function MemberAvatar({ uid, initial, isMe, summary, size = 68, backdrop }: MemberAvatarProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const person = usePersonColor(uid);
  const outer = size * Math.min(scale, 1.15);
  const inner = summary ? outer - 16 : outer;
  const fraction = summary && summary.total > 0 ? summary.taken / summary.total : 0;

  return (
    <View style={[styles.ring, { width: outer, height: outer }]} importantForAccessibility="no-hide-descendants">
      {summary ? (
        <RingArc
          size={outer}
          stroke={4}
          fraction={fraction}
          color={summary.status === 'missed' ? theme.danger : theme.success}
          track={theme.onTile}
        />
      ) : null}
      <View
        style={[
          styles.avatar,
          { width: inner, height: inner, backgroundColor: isMe ? theme.avatarMe : person.circle },
        ]}>
        <ThemedText
          type={outer >= 80 ? 'title' : 'section'}
          style={{ color: isMe ? theme.onAvatarMe : person.onCircle }}>
          {initial}
        </ThemedText>
      </View>
      {summary ? (
        <View
          style={[
            styles.mark,
            { borderColor: backdrop ?? person.tile, backgroundColor: theme.onTile },
          ]}>
          <StatusMark status={summary.status} size={22} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
});
