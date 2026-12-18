import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { DoseSections } from '@/components/dose-sections';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { memberDayLine, summarizeMemberDay } from '@/data/dose-status';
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
 * current user's own list. Allergies, flagged medicines and the nickname are on their
 * profile ("View profile").
 */
export default function MemberDayScreen() {
  const now = useNow();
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
      headerRight={<ViewProfileButton memberId={member.uid} name={label.title} />}
      subtitle={`${formatToday(new Date(now))} · ${memberDayLine(summary)}`}>
      <DoseSections
        doses={memberDoses}
        now={now}
        graceMinutes={member.graceMinutes}
        emptyText="No doses due today."
      />
    </Screen>
  );
}

/** A small "Profile" button next to the name that opens the member's profile. */
function ViewProfileButton({ memberId, name }: { memberId: string; name: string }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View profile of ${name}`}
      accessibilityHint="Allergies, flagged medicines and nickname"
      onPress={() =>
        router.push({ pathname: '/family/[memberId]/profile', params: { memberId } })
      }
      style={({ pressed }) => [
        styles.profileButton,
        { backgroundColor: theme.tintSoft },
        pressed && styles.pressed,
      ]}>
      <Icon name="profile" size={22} color={theme.tint} />
      <ThemedText type="smallBold" themeColor="tint">
        View profile
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
