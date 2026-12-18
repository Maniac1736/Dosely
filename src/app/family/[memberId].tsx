import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DoseSections } from '@/components/dose-sections';
import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useDoses } from '@/data/dose-store';
import { memberDayLine, summarizeMemberDay } from '@/data/dose-status';
import { formatToday } from '@/data/format';
import { dosesForMember, getMember } from '@/data/queries';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const BACK = { label: 'Family', fallbackHref: '/family' } as const;

/** One member's doses today. View-only unless it is the current user's own list. */
export default function MemberDayScreen() {
  const theme = useTheme();
  const now = useNow();
  const { currentUser } = useCurrentUser();
  const { doses } = useDoses();
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const member = getMember(memberId);

  if (!member) {
    return (
      <Screen title="Not found" back={BACK}>
        <ThemedText themeColor="textSecondary">This family member could not be found.</ThemedText>
      </Screen>
    );
  }

  const memberDoses = dosesForMember(doses, member.id);
  const summary = summarizeMemberDay(memberDoses, now);
  const ui = MEMBER_STATUS_UI[summary.status];
  const isSelf = member.id === currentUser.id;

  return (
    <Screen
      title={member.name}
      back={BACK}
      titleNode={
        <View style={styles.titleRow} accessible accessibilityRole="header">
          <StatusMark status={summary.status} size={36} />
          <ThemedText type="title" themeColor={ui.color}>
            {member.name}
          </ThemedText>
        </View>
      }
      subtitle={`${formatToday()} · ${memberDayLine(summary)}`}>
      {!isSelf ? (
        <View style={[styles.viewOnly, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold">
            View only. Only {member.name} can mark these doses.
          </ThemedText>
        </View>
      ) : null}

      <DoseSections doses={memberDoses} now={now} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  viewOnly: {
    padding: Spacing.three,
    borderRadius: Radius.medium,
  },
});
