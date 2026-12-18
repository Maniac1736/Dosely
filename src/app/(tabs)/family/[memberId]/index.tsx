import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { DabbaStrip } from '@/components/dabba-strip';
import { DoseSections } from '@/components/dose-sections';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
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
 * One member's day: their name, status and today's doses. View-only unless it is the
 * current user's own list. For others, allergies, flagged medicines and the nickname are on
 * their profile ("View profile"); your own profile is in the Profile tab.
 */
export default function MemberDayScreen() {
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
  const ui = MEMBER_STATUS_UI[summary.status];
  const isMe = member.uid === me.uid;
  const answer = dabbaAnswer(memberDoses, now, member.graceMinutes, isMe ? null : label.title);

  return (
    <Screen
      title={label.title}
      back={BACK}
      titleNode={
        <View style={styles.titleBlock} accessible accessibilityRole="header">
          <View style={styles.titleRow}>
            <StatusMark status={summary.status} size={36} />
            <ThemedText type="title" themeColor={ui.textColor} style={styles.flex}>
              {label.title}
            </ThemedText>
          </View>
          {label.realName ? (
            <ThemedText type="defaultBold" themeColor="textSecondary">
              {label.realName}
            </ThemedText>
          ) : null}
        </View>
      }
      headerRight={
        isMe ? (
          <HeaderLink
            label="Edit in Profile tab"
            accessibilityLabel="Edit your profile in the Profile tab"
            onPress={() => router.navigate('/profile')}
          />
        ) : (
          <HeaderLink
            label="View profile"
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
      }>
      <View style={styles.answer} accessibilityLiveRegion="polite">
        <ThemedText type="answer" themeColor={answer.tone === 'missed' ? 'dangerText' : 'text'}>
          {answer.headline}
        </ThemedText>
        {answer.next ? <ThemedText type="defaultBold">{answer.next}</ThemedText> : null}
      </View>

      <DabbaStrip
        doses={memberDoses}
        now={now}
        graceMinutes={member.graceMinutes}
        lid={formatToday(new Date(now))}
      />

      <DoseSections
        doses={memberDoses}
        now={now}
        graceMinutes={member.graceMinutes}
        emptyText="No doses due today."
      />
    </Screen>
  );
}

/** A small pill button next to the name, e.g. "View profile". */
function HeaderLink({
  label,
  accessibilityLabel,
  accessibilityHint,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.profileButton,
        { backgroundColor: theme.tintSoft },
        pressed && styles.pressed,
      ]}>
      <Icon name="profile" size={22} color={theme.tint} />
      <ThemedText type="smallBold" themeColor="tint">
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  answer: {
    gap: Spacing.one,
  },
  titleBlock: {
    gap: Spacing.half,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  profileButton: {
    minHeight: MinTapTarget - 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.7,
  },
});
