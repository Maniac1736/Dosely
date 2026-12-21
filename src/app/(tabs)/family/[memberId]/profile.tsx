import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
  const me = useCurrentUser();
  const { nicknames } = useFamilyData();
  const { members } = useSession();
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const member = members.find((m) => m.uid === memberId);
  const back = {
    label: t('common.back'),
    fallbackHref: { pathname: '/family/[memberId]', params: { memberId } },
  } as const;

  if (!member) {
    return (
      <Screen title={t('common.notFound')} back={back}>
        <ThemedText themeColor="textSecondary">{t('member.notFound')}</ThemedText>
      </Screen>
    );
  }

  const label = memberLabel(t, member, nicknames);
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
          label={t('nickname.editMyProfile')}
          variant="secondary"
          accessibilityHint={t('nickname.editMyProfileHint')}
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
  const { t } = useTranslation();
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
              ? t('nickname.changeQuestion', { from: nickname, to: trimmed })
              : t('nickname.removeQuestion', { nickname })
          }
          detail={
            !trimmed
              ? t('nickname.removeDetail', { name: member.name || t('nickname.theirName') })
              : undefined
          }
          confirmLabel={trimmed ? t('nickname.save') : t('nickname.remove')}
          cancelLabel={t('nickname.goBack')}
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
          label={nickname ? t('nickname.edit') : t('nickname.add')}
          variant="secondary"
          accessibilityHint={t('nickname.addHint')}
          onPress={start}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {t('nickname.onlyYou')}
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={styles.editor}>
      <TextField
        label={t('nickname.label')}
        hint={t('nickname.hint', { name: member.name || t('nickname.them') })}
        value={text}
        onChangeText={setText}
        onSubmitEditing={save}
        placeholder={t('nickname.placeholder')}
        autoCapitalize="words"
        autoFocus
        maxLength={40}
        returnKeyType="done"
      />
      <FormError message={error} />
      <Button label={t('nickname.save')} loading={saving} onPress={save} />
      <Button
        label={t('common.cancel')}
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
