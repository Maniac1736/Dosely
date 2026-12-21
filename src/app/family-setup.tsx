import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormError } from '@/components/form-error';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { checkHeldData, createFamily, joinFamily, type MoveProgress } from '@/data/family-actions';
import { dataErrorMessage } from '@/data/firebase-errors';
import { INVITE_CODE_LENGTH, normalizeInviteCode } from '@/data/invite-code';
import { useSession } from '@/data/session';
import { useTheme } from '@/hooks/use-theme';

type Mode = 'choose' | 'create' | 'join';

/** Shown after sign-up (and to anyone not in a family yet): create a family or join one. */
export default function FamilySetupScreen() {
  const { t } = useTranslation();
  const { user, profile, signOut } = useSession();
  const [mode, setMode] = useState<Mode>('choose');
  const [familyName, setFamilyName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  // Data kept from a family the user left, waiting to move into the next one.
  const [heldFor, setHeldFor] = useState<string | null>(null);
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!uid) return;
    let current = true;
    checkHeldData(uid)
      .then((held) => {
        if (current && held) setHeldFor(uid);
      })
      // Only for the note below; creating or joining checks again.
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [uid]);
  const hasHeldData = heldFor !== null && heldFor === uid;

  const userName = profile?.name || user?.displayName || '';
  const firstName = userName.split(' ')[0];

  const run = async (action: (uid: string, onProgress: MoveProgress) => Promise<void>) => {
    if (!user) return;
    setError(null);
    setProgress(null);
    setBusy(true);
    let moving = false;
    try {
      // On success the user's familyId is set and the root layout opens the tabs.
      await action(user.uid, (step) => {
        moving = true;
        setProgress(step);
      });
    } catch (e) {
      setError(
        moving
          ? t('familySetup.moveFailed', { error: dataErrorMessage(e) })
          : dataErrorMessage(e)
      );
      setBusy(false);
      setProgress(null);
    }
  };

  const create = () => run((uid, onProgress) => createFamily(uid, userName, familyName, onProgress));
  const join = () => run((uid, onProgress) => joinFamily(uid, userName, code, onProgress));

  const heldNote = hasHeldData ? (
    <ThemedText themeColor="textSecondary">
      {t('familySetup.heldNote')}
    </ThemedText>
  ) : null;

  const movingNote = progress ? (
    <ThemedText themeColor="textSecondary" accessibilityLiveRegion="polite">
      {progress.total > 0
        ? t('familySetup.movingCount', { done: progress.done, count: progress.total })
        : t('familySetup.moving')}
    </ThemedText>
  ) : null;

  const goTo = (next: Mode) => {
    setError(null);
    setMode(next);
  };

  if (mode === 'create') {
    return (
      <Screen
        title={t('familySetup.create')}
        subtitle={t('familySetup.createSubtitle')}
        back={{ label: t('common.back'), onPress: () => goTo('choose') }}>
        <Card style={styles.form}>
          <TextField
            label={t('familySetup.familyName')}
            value={familyName}
            onChangeText={setFamilyName}
            placeholder={t('familySetup.familyNamePlaceholder')}
            autoCapitalize="words"
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={create}
          />
          {heldNote}
          <FormError message={error} />
          <Button
            label={t('familySetup.createButton')}
            loading={busy}
            onPress={create}
          />
        </Card>
        {movingNote}
      </Screen>
    );
  }

  if (mode === 'join') {
    return (
      <Screen
        title={t('familySetup.join')}
        subtitle={t('familySetup.joinSubtitle')}
        back={{ label: t('common.back'), onPress: () => goTo('choose') }}>
        <Card style={styles.form}>
          <TextField
            label={t('familySetup.inviteCode')}
            hint={t('familySetup.inviteCodeHint', { count: INVITE_CODE_LENGTH })}
            value={code}
            onChangeText={(text) => setCode(normalizeInviteCode(text).slice(0, INVITE_CODE_LENGTH))}
            placeholder="K7P2QX"
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="done"
            onSubmitEditing={join}
          />
          {heldNote}
          <FormError message={error} />
          <Button
            label={t('familySetup.joinButton')}
            loading={busy}
            onPress={join}
          />
        </Card>
        {movingNote}
      </Screen>
    );
  }

  return (
    <Screen
      large
      title={firstName ? t('familySetup.welcomeName', { name: firstName }) : t('familySetup.welcome')}
      subtitle={t('familySetup.chooseSubtitle')}>
      {heldNote}
      <ChoiceCard
        icon="family"
        title={t('familySetup.create')}
        description={t('familySetup.createDescription')}
        onPress={() => goTo('create')}
      />
      <ChoiceCard
        icon="profile"
        title={t('familySetup.join')}
        description={t('familySetup.joinDescription')}
        onPress={() => goTo('join')}
      />
      <View style={styles.logOut}>
        <ThemedText themeColor="textSecondary">
          {t('familySetup.loggedInAs', { email: user?.email ?? t('familySetup.unknown') })}
        </ThemedText>
        <Button label={t('session.logOut')} variant="secondary" onPress={() => signOut()} />
      </View>
    </Screen>
  );
}

function ChoiceCard({
  icon,
  title,
  description,
  onPress,
}: {
  icon: IconName;
  title: string;
  description: string;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Card
      accessibilityLabel={`${title}. ${description}`}
      onPress={onPress}
      style={styles.card}>
      <View style={[styles.cardIcon, { backgroundColor: theme.primary }]}>
        <Icon name={icon} size={30} color={theme.onPrimary} />
      </View>
      <View style={styles.cardText}>
        <ThemedText type="cardName">{title}</ThemedText>
        <ThemedText themeColor="textSecondary">{description}</ThemedText>
      </View>
      <Icon name="chevron" size={24} color={theme.textSecondary} />
    </Card>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 112,
  },
  cardIcon: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: {
    flex: 1,
    gap: Spacing.one,
  },
  logOut: {
    marginTop: Spacing.four,
    gap: Spacing.two,
  },
});
