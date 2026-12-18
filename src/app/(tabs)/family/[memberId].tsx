import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { DoseSections } from '@/components/dose-sections';
import { FormError } from '@/components/form-error';
import { HealthInfo } from '@/components/health-info';
import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { memberDayLine, summarizeMemberDay } from '@/data/dose-status';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { formatToday } from '@/data/format';
import { memberLabel } from '@/data/member-names';
import { isoDateOf, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import type { UserProfile } from '@/data/types';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const BACK = { label: 'Family', fallbackHref: '/family' } as const;

/** One member's doses today. View-only unless it is the current user's own list. */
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
  const ui = MEMBER_STATUS_UI[summary.status];
  const isSelf = member.uid === me.uid;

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
      subtitle={`${formatToday(new Date(now))} · ${memberDayLine(summary)}`}>
      {!isSelf ? <NicknameEditor member={member} nickname={nicknames[member.uid] ?? ''} /> : null}

      {!isSelf ? (
        <View style={[styles.viewOnly, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold">
            View only. Only {label.title} can mark these doses.
          </ThemedText>
        </View>
      ) : null}

      <DoseSections
        doses={memberDoses}
        now={now}
        graceMinutes={member.graceMinutes}
        emptyText="No doses due today."
      />

      <View style={styles.health}>
        <HealthInfo allergies={member.allergies} flaggedMedicines={member.flaggedMedicines} />
      </View>
    </Screen>
  );
}

/** "Edit nickname": a private name for this member that only you see. Empty removes it. */
function NicknameEditor({ member, nickname }: { member: UserProfile; nickname: string }) {
  const { setNickname } = useFamilyData();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(nickname);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    setText(nickname);
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      await setNickname(member.uid, text);
      setEditing(false);
    } catch (e) {
      setError(dataErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <BigButton
        label={nickname ? 'Edit nickname' : 'Add a nickname'}
        variant="secondary"
        accessibilityHint="A name for this person that only you can see"
        onPress={start}
      />
    );
  }

  return (
    <View style={styles.editor}>
      <TextField
        label="Nickname"
        hint={`Only you see this, e.g. "Mom" for ${member.name || 'them'}. Leave it empty to remove it.`}
        value={text}
        onChangeText={setText}
        onSubmitEditing={save}
        placeholder="e.g. Mom"
        autoCapitalize="words"
        autoFocus
        maxLength={40}
        returnKeyType="done"
      />
      <FormError message={error} />
      <BigButton label="Save nickname" loading={saving} onPress={save} />
      <BigButton
        label="Cancel"
        variant="secondary"
        disabled={saving}
        onPress={() => setEditing(false)}
      />
    </View>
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
  viewOnly: {
    padding: Spacing.three,
    borderRadius: Radius.medium,
  },
  editor: {
    gap: Spacing.two,
  },
  health: {
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
});
