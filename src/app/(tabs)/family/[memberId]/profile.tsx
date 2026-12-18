import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { FormError } from '@/components/form-error';
import { HealthInfo } from '@/components/health-info';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { memberLabel } from '@/data/member-names';
import { useSession } from '@/data/session';
import type { UserProfile } from '@/data/types';

/**
 * A family member's profile: name (and your nickname for them), allergies and flagged
 * medicines. View-only for other members; only the nickname, which is private to you,
 * can be changed here.
 */
export default function MemberProfileScreen() {
  const me = useCurrentUser();
  const { nicknames } = useFamilyData();
  const { members } = useSession();
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const member = members.find((m) => m.uid === memberId);
  const back = {
    label: 'Back',
    fallbackHref: { pathname: '/family/[memberId]', params: { memberId } },
  } as const;

  if (!member) {
    return (
      <Screen title="Not found" back={back}>
        <ThemedText themeColor="textSecondary">This family member could not be found.</ThemedText>
      </Screen>
    );
  }

  const label = memberLabel(member, nicknames);
  const isSelf = member.uid === me.uid;

  return (
    <Screen
      title={label.title}
      back={back}
      titleNode={
        <View style={styles.titleBlock} accessible accessibilityRole="header">
          <ThemedText type="title">{label.title}</ThemedText>
          {label.realName ? (
            <ThemedText type="defaultBold" themeColor="textSecondary">
              {label.realName}
            </ThemedText>
          ) : null}
        </View>
      }>
      {isSelf ? (
        <BigButton
          label="Edit my profile"
          variant="secondary"
          accessibilityHint="Change your name, allergies and flagged medicines"
          onPress={() => router.push('/profile-edit')}
        />
      ) : (
        <NicknameEditor member={member} nickname={nicknames[member.uid] ?? ''} />
      )}

      <HealthInfo allergies={member.allergies} flaggedMedicines={member.flaggedMedicines} />
    </Screen>
  );
}

/**
 * "Edit nickname": a private name for this member that only you see. Empty removes it.
 * Changing or removing an existing nickname asks first.
 */
function NicknameEditor({ member, nickname }: { member: UserProfile; nickname: string }) {
  const { setNickname } = useFamilyData();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(nickname);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const start = () => {
    setText(nickname);
    setError(null);
    setConfirming(false);
    setEditing(true);
  };

  const write = async () => {
    setError(null);
    setSaving(true);
    try {
      await setNickname(member.uid, text);
      setConfirming(false);
      setEditing(false);
    } catch (e) {
      setError(dataErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    const trimmed = text.trim();
    if (trimmed === nickname) {
      setEditing(false);
      return;
    }
    // A first nickname is saved straight away; changing or clearing one asks first.
    if (!nickname) void write();
    else setConfirming(true);
  };

  if (editing && confirming) {
    const trimmed = text.trim();
    return (
      <View style={styles.editor} accessibilityLiveRegion="polite">
        <ThemedText type="defaultBold">
          {trimmed
            ? `Change the nickname "${nickname}" to "${trimmed}"?`
            : `Remove the nickname "${nickname}"?`}
        </ThemedText>
        {!trimmed ? (
          <ThemedText themeColor="textSecondary">
            You will see {member.name || 'their name'} instead.
          </ThemedText>
        ) : null}
        <FormError message={error} />
        <BigButton
          label={trimmed ? 'Save nickname' : 'Remove nickname'}
          variant={trimmed ? 'primary' : 'danger'}
          loading={saving}
          onPress={write}
        />
        <BigButton
          label="Go back"
          variant="secondary"
          disabled={saving}
          onPress={() => setConfirming(false)}
        />
      </View>
    );
  }

  if (!editing) {
    return (
      <View style={styles.editor}>
        <BigButton
          label={nickname ? 'Edit nickname' : 'Add a nickname'}
          variant="secondary"
          accessibilityHint="A name for this person that only you can see"
          onPress={start}
        />
        <ThemedText type="small" themeColor="textSecondary">
          Only you see the nickname.
        </ThemedText>
      </View>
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
  editor: {
    gap: Spacing.two,
  },
});
