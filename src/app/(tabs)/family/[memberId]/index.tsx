import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DoseTimeline } from '@/components/dose-timeline';
import { Screen } from '@/components/screen';
import { StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { dabbaAnswer } from '@/data/dabba';
import { summarizeMemberDay } from '@/data/dose-status';
import { useFamilyData } from '@/data/family-data';
import { formatToday } from '@/data/format';
import { memberLabel } from '@/data/member-names';
import { isoDateOf, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const BACK = { label: 'Family', fallbackHref: '/family' } as const;

/**
 * One member's day: their name and status in the header, then today's doses as a timeline. View-only unless it is the
 * current user's own list. For others, allergies, flagged medicines and the nickname are on
 * their profile ("View profile"); your own profile is in the Profile tab.
 */
export default function MemberDayScreen() {
  const theme = useTheme();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, logs, nicknames } = useFamilyData();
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
  const label = memberLabel(member, nicknames);
  const summary = summarizeMemberDay(memberDoses, now, member.graceMinutes);
  const isMe = member.uid === me.uid;
  const answer = dabbaAnswer(memberDoses, now, member.graceMinutes, isMe ? null : label.title);

  return (
    <Screen
      title={label.title}
      back={BACK}
      kicker={formatToday(new Date(now))}
      titleNode={
        <View style={styles.titleBlock} accessible accessibilityRole="header">
          <ThemedText type="title" themeColor="headerAccent">
            {label.title}
          </ThemedText>
          {label.realName ? (
            <ThemedText type="defaultBold" themeColor="onHeaderMuted">
              {label.realName}
            </ThemedText>
          ) : null}
        </View>
      }
      headerRight={
        isMe ? (
          <Button
            label="Edit in Profile tab"
            variant="ink"
            size="compact"
            icon="profile"
            accessibilityLabel="Edit your profile in the Profile tab"
            onPress={() => router.navigate('/profile')}
          />
        ) : (
          <Button
            label="View profile"
            variant="ink"
            size="compact"
            icon="profile"
            accessibilityLabel={`View profile of ${label.title}`}
            accessibilityHint="Allergies, flagged medicines and nickname"
            onPress={() =>
              router.push({
                pathname: '/family/[memberId]/profile',
                params: { memberId: member.uid },
              })
            }
          />
        )
      }
      header={
        <View
          style={[styles.strip, { backgroundColor: theme.headerStrip }]}
          accessibilityLiveRegion="polite">
          <StatusMark status={summary.status} size={28} />
          <View style={styles.flex}>
            <ThemedText type="item" themeColor={answer.tone === 'missed' ? 'dangerText' : 'text'}>
              {answer.headline}
            </ThemedText>
            {answer.next ? (
              <ThemedText type="small" themeColor="textSecondary">
                {answer.next}
              </ThemedText>
            ) : null}
          </View>
        </View>
      }>
      <View style={styles.section}>
        <ThemedText type="section" accessibilityRole="header">
          {"Today's doses"}
        </ThemedText>
        <DoseTimeline
          doses={memberDoses}
          now={now}
          graceMinutes={member.graceMinutes}
          emptyText="No doses due today."
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleBlock: {
    gap: Spacing.half,
  },
  strip: {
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
  section: {
    gap: Spacing.twoHalf,
  },
});
