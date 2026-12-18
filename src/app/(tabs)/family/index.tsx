import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { InviteCodeCard } from '@/components/invite-code-card';
import { InviteButton } from '@/components/invite-sheet';
import { MemberTile, memberTileLine } from '@/components/member-tile';
import { Screen } from '@/components/screen';
import { StatusBadge } from '@/components/status-badge';
import { MEMBER_STATUS_UI } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { memberDayLine, summarizeMemberDay } from '@/data/dose-status';
import { useFamilyData } from '@/data/family-data';
import { memberLabel } from '@/data/member-names';
import { isoDateOf, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useFontScale, useTheme } from '@/hooks/use-theme';

/**
 * Everyone's day at a glance, answering "Has Mom taken hers?": a tile per member with
 * their status mark and one line, in two columns. Missed tiles are red, and the header
 * says how many people have a missed dose.
 */
export default function FamilyScreen() {
  const theme = useTheme();
  const scale = useFontScale();
  const { width } = useWindowDimensions();
  const now = useNow();
  const { medicines, logs, nicknames, error } = useFamilyData();
  const { family, members } = useSession();
  const me = useCurrentUser();
  const today = isoDateOf(now);

  // Me first, then everyone else in the order they joined. Updates live from Firestore.
  const ordered = [...members].sort((a, b) => Number(b.uid === me.uid) - Number(a.uid === me.uid));
  // Just you: show the invite card. Once others have joined: a small Invite button instead.
  const alone = members.length <= 1;
  const [inviteOpen, setInviteOpen] = useState(false);

  const days = ordered.map((member) => {
    const doses = memberDosesOn(medicines, logs, member.uid, today);
    return { member, doses, summary: summarizeMemberDay(doses, now, member.graceMinutes) };
  });
  const missedCount = days.filter((d) => d.summary.status === 'missed').length;

  // Two columns, or one when the text is large on a narrow phone.
  const column = Math.min(width, MaxContentWidth) - 2 * Spacing.gutter;
  const twoUp = (column - Spacing.twoHalf) / 2 >= 150 * scale;
  const tileWidth = twoUp ? (column - Spacing.twoHalf) / 2 : ('100%' as const);

  return (
    <Screen
      title={family?.name || 'Family'}
      subtitle={members.length === 1 ? '1 person' : `${members.length} people`}
      headerRight={
        family?.inviteCode && !alone ? (
          <InviteButton code={family.inviteCode} open={inviteOpen} onOpenChange={setInviteOpen} />
        ) : null
      }
      header={
        missedCount > 0 ? (
          <View
            accessibilityLiveRegion="polite"
            style={[styles.alert, { backgroundColor: theme.headerStrip }]}>
            <StatusBadge status="missed" variant="mark" size={26} label="Missed" />
            <ThemedText type="defaultBold" style={styles.flex}>
              {missedCount === 1 ? '1 person has' : `${missedCount} people have`} a missed dose
            </ThemedText>
          </View>
        ) : null
      }>
      {error ? <ThemedText themeColor="dangerText">{error}</ThemedText> : null}

      <View style={styles.grid}>
        {days.map(({ member, doses, summary }) => {
          const isMe = member.uid === me.uid;
          const label = memberLabel(member, nicknames);
          const line = memberTileLine(summary, doses, now);
          const count = summary.total > 0 ? `${summary.taken} of ${summary.total} taken` : '';
          const title = isMe ? 'You' : label.title;
          const detail = (isMe ? null : label.realName) ?? count;
          const name = isMe ? member.name || label.title : label.title;

          return (
            <MemberTile
              key={member.uid}
              title={title}
              detail={detail}
              initial={(name.trim().charAt(0) || '?').toUpperCase()}
              isMe={isMe}
              summary={summary}
              line={line}
              width={tileWidth}
              accessibilityLabel={`${label.title}${label.realName ? ` (${label.realName})` : ''}${isMe ? ', you' : ''}: ${MEMBER_STATUS_UI[summary.status].label}. ${memberDayLine(summary)}.`}
              onPress={() => router.push(`/family/${member.uid}`)}
            />
          );
        })}
      </View>

      {family?.inviteCode && alone ? <InviteCodeCard code={family.inviteCode} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    marginTop: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.twoHalf,
    borderRadius: Radius.medium,
  },
  flex: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.twoHalf,
  },
});
