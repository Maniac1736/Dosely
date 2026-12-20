import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { HealthInfo } from '@/components/health-info';
import { MemberAvatar } from '@/components/member-avatar';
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
        <View style={styles.titleBlock}>
          <MemberAvatar
            uid={member.uid}
            initial={((isSelf ? member.name : label.title).trim().charAt(0) || '?').toUpperCase()}
            isMe={isSelf}
            size={64}
          />
          <View style={styles.titleText} accessible accessibilityRole="header">
            <ThemedText type="title">{label.title}</ThemedText>
            {label.realName ? (
              <ThemedText type="defaultBold" themeColor="textSecondary">
                {label.realName}
              </ThemedText>
            ) : null}
          </View>
        </View>
      }>
      {isSelf ? (
        <Button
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
      <View style={styles.editor}>
        <ConfirmDialog
          question={
            trimmed
              ? `Change the nickname "${nickname}" to "${trimmed}"?`
              : `Remove the nickname "${nickname}"?`
          }
          detail={!trimmed ? `You will see ${member.name || 'their name'} instead.` : undefined}
          confirmLabel={trimmed ? 'Save nickname' : 'Remove nickname'}
          cancelLabel="Go back"
          tone={trimmed ? 'default' : 'danger'}
          loading={saving}
          onConfirm={write}
          onCancel={() => setConfirming(false)}>
          <FormError message={error} />
        </ConfirmDialog>
      </View>
    );
  }

  if (!editing) {
    return (
      <View style={styles.editor}>
        <Button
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
      <Button label="Save nickname" loading={saving} onPress={save} />
      <Button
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  titleText: {
    flex: 1,
    gap: Spacing.half,
  },
  editor: {
    gap: Spacing.twoHalf,
  },
});
