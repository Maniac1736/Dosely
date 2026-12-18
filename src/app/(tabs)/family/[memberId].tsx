import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DoseSections } from '@/components/dose-sections';
import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { memberDayLine, summarizeMemberDay } from '@/data/dose-status';
import { useFamilyData } from '@/data/family-data';
import { formatToday } from '@/data/format';
import { isoDateOf, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const BACK = { label: 'Family', fallbackHref: '/family' } as const;

/** One member's doses today. View-only unless it is the current user's own list. */
export default function MemberDayScreen() {
  const theme = useTheme();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, logs } = useFamilyData();
  const { members } = useSession();
  // memberId is the member's Firebase user id.
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const member = members.find((m) => m.uid === memberId);

  if (!member) {
    return (
      <Screen title="Not found" back={BACK}>
        <ThemedText themeColor="textSecondary">This family member could not be found.</ThemedText>
      </Screen>
    );
  }

  const memberDoses = memberDosesOn(medicines, logs, member.uid, isoDateOf(now));
  const name = member.name || 'No name yet';
  const summary = summarizeMemberDay(memberDoses, now);
  const ui = MEMBER_STATUS_UI[summary.status];
  const isSelf = member.uid === me.uid;

  return (
    <Screen
      title={name}
      back={BACK}
      titleNode={
        <View style={styles.titleRow} accessible accessibilityRole="header">
          <StatusMark status={summary.status} size={36} />
          <ThemedText type="title" themeColor={ui.color}>
            {name}
          </ThemedText>
        </View>
      }
      subtitle={`${formatToday()} · ${memberDayLine(summary)}`}>
      {!isSelf ? (
        <View style={[styles.viewOnly, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold">
            View only. Only {name} can mark these doses.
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
