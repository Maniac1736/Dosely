import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DayProgress } from '@/components/day-progress';
import { DoseTimeline } from '@/components/dose-timeline';
import { MemberAvatar } from '@/components/member-avatar';
import { Screen } from '@/components/screen';
import { StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { timelineStatus } from '@/components/timeline-item';
import { WhenNeededRow } from '@/components/when-needed';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { dabbaAnswer } from '@/data/dabba';
import { summarizeMemberDay } from '@/data/dose-status';
import { useFamilyData } from '@/data/family-data';
import { formatToday } from '@/data/format';
import { memberLabel } from '@/data/member-names';
import { isoDateOf, lastDueDate, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const BACK = { label: 'Family', fallbackHref: '/family' } as const;

/**
 * One member's day: their ringed avatar, name, dose bar and status in the header, then
 * today's doses and their "only when needed" medicines with the times taken today.
 * View-only unless it is the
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

  const today = isoDateOf(now);
  const memberDoses = memberDosesOn(medicines, logs, member.uid, today);
  // "Only when needed" medicines that can be taken today.
  const whenNeeded = medicines.filter((m) => {
    if (m.ownerUid !== member.uid || m.schedule.type !== 'asNeeded' || m.startDate > today) return false;
    const end = lastDueDate(m);
    return end === null || end >= today;
  });
  const label = memberLabel(member, nicknames);
  const summary = summarizeMemberDay(memberDoses, now, member.graceMinutes);
  const isMe = member.uid === me.uid;
  const answer = dabbaAnswer(memberDoses, now, member.graceMinutes, isMe ? null : label.title);

  const statuses = memberDoses.map((d) => timelineStatus(d, now, member.graceMinutes));
  const name = isMe ? member.name || label.title : label.title;
  const stripFill =
    answer.tone === 'missed' ? theme.dangerSoft : answer.tone === 'done' ? theme.successSoft : theme.backgroundElement;

  return (
    <Screen
      title={label.title}
      back={BACK}
      titleNode={
        <View style={styles.titleBlock}>
          <MemberAvatar
            uid={member.uid}
            initial={(name.trim().charAt(0) || '?').toUpperCase()}
            isMe={isMe}
            summary={summary}
            backdrop={theme.background}
          />
          <View style={styles.flex} accessible accessibilityRole="header">
            <ThemedText type="title">{label.title}</ThemedText>
            {label.realName ? (
              <ThemedText type="defaultBold" themeColor="textSecondary">
                {label.realName}
              </ThemedText>
            ) : null}
          </View>
        </View>
      }
      header={
        <View style={styles.headerExtras}>
          {statuses.length > 0 ? <DayProgress statuses={statuses} /> : null}
          <ThemedText type="small" themeColor="textSecondary">
            {formatToday(new Date(now))}
          </ThemedText>
          <View
            style={[styles.strip, { backgroundColor: stripFill }]}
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
          {isMe ? (
            <Button
              label="Edit in Profile tab"
              variant="secondary"
              size="compact"
              icon="profile"
              accessibilityLabel="Edit your profile in the Profile tab"
              onPress={() => router.navigate('/profile')}
            />
          ) : (
            <Button
              label="View profile"
              variant="secondary"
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
          )}
        </View>
      }>
      <View style={styles.section}>
        <DoseTimeline
          doses={memberDoses}
          now={now}
          graceMinutes={member.graceMinutes}
          emptyText={whenNeeded.length > 0 ? 'No doses at set times today.' : 'No doses due today.'}
        />
      </View>
      {whenNeeded.length > 0 ? (
        <View style={styles.section}>
          <ThemedText type="section" accessibilityRole="header">
            When needed
          </ThemedText>
          <Card style={styles.whenNeeded}>
            {whenNeeded.map((medicine) => (
              <WhenNeededRow
                key={medicine.id}
                medicine={medicine}
                logs={logs}
                now={now}
                canEdit={isMe}
              />
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  headerExtras: {
    gap: Spacing.twoHalf,
  },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    marginTop: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.twoHalf + 2,
    borderRadius: Radius.large,
  },
  flex: {
    flex: 1,
  },
  section: {
    gap: Spacing.twoHalf,
  },
  whenNeeded: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
});
