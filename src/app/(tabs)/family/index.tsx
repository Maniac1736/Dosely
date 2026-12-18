import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DabbaMini } from '@/components/dabba-strip';
import { InviteCodeCard } from '@/components/invite-code-card';
import { InviteButton } from '@/components/invite-sheet';
import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, StatusEdge, type ThemeColor } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { memberDayLine, summarizeMemberDay, type MemberDoseStatus } from '@/data/dose-status';
import { useFamilyData } from '@/data/family-data';
import { memberLabel } from '@/data/member-names';
import { isoDateOf, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const LEGEND: MemberDoseStatus[] = ['done', 'missed', 'none'];

/** Edge and tint of a member's row. Nothing due yet: a plain row. */
const ROW_COLORS: Record<MemberDoseStatus, { edge: ThemeColor; fill: ThemeColor } | null> = {
  missed: { edge: 'danger', fill: 'dangerSoft' },
  done: { edge: 'success', fill: 'successSoft' },
  none: null,
};

/**
 * Everyone's day at a glance, answering "Has Mom taken hers?": one row per member with
 * a status edge and tint, their mark, name, a small dabba and one line.
 */
export default function FamilyScreen() {
  const theme = useTheme();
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

  return (
    <Screen
      title={family?.name || 'Family'}
      subtitle="Everyone's medicines today. Tap a name to see their doses."
      headerRight={
        family?.inviteCode && !alone ? (
          <InviteButton code={family.inviteCode} open={inviteOpen} onOpenChange={setInviteOpen} />
        ) : null
      }
      header={
        <View style={styles.legend}>
          {LEGEND.map((status) => (
            <View key={status} style={styles.legendItem}>
              <StatusMark status={status} size={20} />
              <ThemedText type="small" themeColor="textSecondary">
                {MEMBER_STATUS_UI[status].label}
              </ThemedText>
            </View>
          ))}
        </View>
      }>
      {error ? <ThemedText themeColor="dangerText">{error}</ThemedText> : null}
      <View style={[styles.list, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        {ordered.map((member, i) => {
          const doses = memberDosesOn(medicines, logs, member.uid, today);
          const summary = summarizeMemberDay(doses, now, member.graceMinutes);
          const ui = MEMBER_STATUS_UI[summary.status];
          const row = ROW_COLORS[summary.status];
          const isMe = member.uid === me.uid;
          const label = memberLabel(member, nicknames);
          const line = memberDayLine(summary);
          // Under the name: the real name when a nickname is shown, or "You" on your own row.
          const second = [label.realName, isMe ? 'You' : null].filter(Boolean).join(', ');

          return (
            <Pressable
              key={member.uid}
              accessibilityRole="button"
              accessibilityLabel={`${label.title}${second ? ` (${second})` : ''}: ${ui.label}. ${line}.`}
              accessibilityHint="Opens their doses for today"
              onPress={() => router.push(`/family/${member.uid}`)}
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: row ? theme[row.fill] : theme.backgroundElement,
                  borderLeftColor: row ? theme[row.edge] : theme.backgroundElement,
                  borderTopColor: theme.border,
                  borderTopWidth: i === 0 ? 0 : 1,
                },
                pressed && styles.pressed,
              ]}>
              <View style={styles.rowTop}>
                <StatusMark status={summary.status} size={36} />
                <View style={styles.info}>
                  <ThemedText type="name" themeColor={ui.textColor}>
                    {label.title}
                  </ThemedText>
                  {second ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {second}
                    </ThemedText>
                  ) : null}
                </View>
                <ThemedText type="name" themeColor="textSecondary">
                  ›
                </ThemedText>
              </View>
              <DabbaMini doses={doses} now={now} graceMinutes={member.graceMinutes} />
              <ThemedText
                type={summary.status === 'missed' ? 'defaultBold' : 'default'}
                themeColor={summary.status === 'missed' ? 'dangerText' : 'textSecondary'}>
                {line}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {family?.inviteCode && alone ? <InviteCodeCard code={family.inviteCode} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.three,
    rowGap: Spacing.one,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  list: {
    borderRadius: Radius.medium,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderLeftWidth: StatusEdge,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  pressed: {
    opacity: 0.75,
  },
  info: {
    flex: 1,
    gap: Spacing.half,
  },
});
