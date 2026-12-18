import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { InviteCodeCard } from '@/components/invite-code-card';
import { InviteButton } from '@/components/invite-sheet';
import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { FontSizes, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { memberDayLine, summarizeMemberDay, type MemberDoseStatus } from '@/data/dose-status';
import { useFamilyData } from '@/data/family-data';
import { memberLabel } from '@/data/member-names';
import { isoDateOf, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useFontScale, useShadows, useTheme } from '@/hooks/use-theme';

const LEGEND: MemberDoseStatus[] = ['done', 'missed', 'none'];

export default function FamilyScreen() {
  const theme = useTheme();
  const shadows = useShadows();
  const scale = useFontScale();
  const now = useNow();
  const { medicines, logs, nicknames, error } = useFamilyData();
  const { family, members } = useSession();
  const me = useCurrentUser();
  const today = isoDateOf(now);

  // Me first, then everyone else in the order they joined. Updates live from Firestore.
  const ordered = [...members].sort((a, b) => Number(b.uid === me.uid) - Number(a.uid === me.uid));
  const count = `${members.length} ${members.length === 1 ? 'member' : 'members'}`;
  // Just you: show the invite card. Once others have joined: a small Invite button instead.
  const alone = members.length <= 1;
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <Screen
      title={family?.name || 'Family'}
      subtitle={`${count} · Tap a name to see their doses today`}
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
      {ordered.map((member) => {
        const summary = summarizeMemberDay(
          memberDosesOn(medicines, logs, member.uid, today),
          now,
          member.graceMinutes
        );
        const ui = MEMBER_STATUS_UI[summary.status];
        const isMe = member.uid === me.uid;
        const label = memberLabel(member, nicknames);
        const line = isMe ? `You · ${memberDayLine(summary)}` : memberDayLine(summary);

        return (
          <Pressable
            key={member.uid}
            accessibilityRole="button"
            accessibilityLabel={`${label.title}${label.realName ? ` (${label.realName})` : ''}: ${ui.label}. ${line}.`}
            accessibilityHint="Opens their doses for today"
            onPress={() => router.push(`/family/${member.uid}`)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: summary.status === 'missed' ? theme.danger : theme.border,
                boxShadow: shadows.card,
              },
              pressed && styles.pressed,
            ]}>
            <StatusMark status={summary.status} size={44} />
            <View style={styles.info}>
              <ThemedText
                type="title"
                themeColor={ui.textColor}
                style={{
                  fontSize: FontSizes.name.fontSize * scale,
                  lineHeight: FontSizes.name.lineHeight * scale,
                }}>
                {label.title}
              </ThemedText>
              {label.realName ? (
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {label.realName}
                </ThemedText>
              ) : null}
              <ThemedText themeColor={summary.status === 'missed' ? 'dangerText' : 'textSecondary'}>
                {line}
              </ThemedText>
            </View>
            <ThemedText type="title" themeColor="textSecondary">
              ›
            </ThemedText>
          </Pressable>
        );
      })}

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
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 112,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  info: {
    flex: 1,
    gap: Spacing.one,
  },
});
