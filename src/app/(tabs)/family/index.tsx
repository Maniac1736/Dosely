import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { InviteCodeCard } from '@/components/invite-code-card';
import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useDoses } from '@/data/dose-store';
import { memberDayLine, summarizeMemberDay, type MemberDoseStatus } from '@/data/dose-status';
import { dosesForMember } from '@/data/queries';
import { sampleMemberIdFor } from '@/data/sample-slots';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const LEGEND: MemberDoseStatus[] = ['done', 'missed', 'none'];

export default function FamilyScreen() {
  const theme = useTheme();
  const now = useNow();
  const { doses } = useDoses();
  const { family, members } = useSession();
  const me = useCurrentUser();
  const memberUids = family?.memberUids ?? [];

  // Me first, then everyone else in the order they joined. Updates live from Firestore.
  const ordered = [...members].sort((a, b) => Number(b.uid === me.uid) - Number(a.uid === me.uid));
  const count = `${members.length} ${members.length === 1 ? 'member' : 'members'}`;

  return (
    <Screen
      title={family?.name || 'Family'}
      subtitle={`${count} · Tap a name to see their doses today`}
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
      {ordered.map((member) => {
        // Doses are still sample data for now; see sample-slots.ts.
        const sampleId = sampleMemberIdFor(member.uid, memberUids);
        const summary = summarizeMemberDay(sampleId ? dosesForMember(doses, sampleId) : [], now);
        const ui = MEMBER_STATUS_UI[summary.status];
        const isMe = member.uid === me.uid;
        const name = member.name || 'No name yet';
        const line = isMe ? `You · ${memberDayLine(summary)}` : memberDayLine(summary);

        return (
          <Pressable
            key={member.uid}
            accessibilityRole="button"
            accessibilityLabel={`${name}: ${ui.label}. ${line}.`}
            accessibilityHint="Opens their doses for today"
            onPress={() => router.push(`/family/${member.uid}`)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: summary.status === 'missed' ? theme.danger : theme.border,
              },
              pressed && styles.pressed,
            ]}>
            <StatusMark status={summary.status} size={44} />
            <View style={styles.info}>
              <ThemedText type="title" themeColor={ui.color} style={styles.name}>
                {name}
              </ThemedText>
              <ThemedText themeColor={summary.status === 'missed' ? 'danger' : 'textSecondary'}>
                {line}
              </ThemedText>
            </View>
            <ThemedText type="title" themeColor="textSecondary">
              ›
            </ThemedText>
          </Pressable>
        );
      })}

      {family?.inviteCode ? <InviteCodeCard code={family.inviteCode} /> : null}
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
  name: {
    fontSize: 30,
    lineHeight: 36,
  },
});
