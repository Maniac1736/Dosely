import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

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
          ? `${dataErrorMessage(e)} Your data is safe. Please try again to finish moving it.`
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
      Your medicines and history from your last family are saved. They will move into the family
      you create or join.
    </ThemedText>
  ) : null;

  const movingNote = progress ? (
    <ThemedText themeColor="textSecondary" accessibilityLiveRegion="polite">
      Moving your data… {progress.total > 0 ? `${progress.done} of ${progress.total} done.` : ''}
    </ThemedText>
  ) : null;

  const goTo = (next: Mode) => {
    setError(null);
    setMode(next);
  };

  if (mode === 'create') {
    return (
      <Screen
        title="Create a family"
        subtitle="You will get an invite code to share with your family."
        back={{ label: 'Back', onPress: () => goTo('choose') }}>
        <Card style={styles.form}>
          <TextField
            label="Family name"
            value={familyName}
            onChangeText={setFamilyName}
            placeholder="e.g. Gupta family"
            autoCapitalize="words"
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={create}
          />
          {heldNote}
          <FormError message={error} />
          <Button
            label="Create family"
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
        title="Join a family"
        subtitle="Ask someone in your family for the code on their Family tab."
        back={{ label: 'Back', onPress: () => goTo('choose') }}>
        <Card style={styles.form}>
          <TextField
            label="Invite code"
            hint={`${INVITE_CODE_LENGTH} letters and numbers, like K7P2QX`}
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
            label="Join family"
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
      title={firstName ? `Welcome, ${firstName}!` : 'Welcome!'}
      subtitle="Dosely works best with your family. Choose one:">
      {heldNote}
      <ChoiceCard
        icon="family"
        title="Create a family"
        description="Start a new family group and invite others."
        onPress={() => goTo('create')}
      />
      <ChoiceCard
        icon="profile"
        title="Join a family"
        description="Someone already made one? Enter their invite code."
        onPress={() => goTo('join')}
      />
      <View style={styles.logOut}>
        <ThemedText themeColor="textSecondary">
          Logged in as {user?.email ?? 'unknown'}
        </ThemedText>
        <Button label="Log out" variant="secondary" onPress={() => signOut()} />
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
