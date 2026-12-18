import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { FormError } from '@/components/form-error';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { createFamily, joinFamily } from '@/data/family-actions';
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

  const userName = profile?.name || user?.displayName || '';
  const firstName = userName.split(' ')[0];

  const run = async (action: (uid: string) => Promise<void>) => {
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      // On success the user's familyId is set and the root layout opens the tabs.
      await action(user.uid);
    } catch (e) {
      setError(dataErrorMessage(e));
      setBusy(false);
    }
  };

  const create = () => run((uid) => createFamily(uid, userName, familyName));
  const join = () => run((uid) => joinFamily(uid, userName, code));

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
        <FormError message={error} />
        <BigButton
          label="Create family"
          loading={busy}
          onPress={create}
        />
      </Screen>
    );
  }

  if (mode === 'join') {
    return (
      <Screen
        title="Join a family"
        subtitle="Ask someone in your family for the code on their Family tab."
        back={{ label: 'Back', onPress: () => goTo('choose') }}>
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
        <FormError message={error} />
        <BigButton
          label="Join family"
          loading={busy}
          onPress={join}
        />
      </Screen>
    );
  }

  return (
    <Screen
      title={firstName ? `Welcome, ${firstName}!` : 'Welcome!'}
      subtitle="Dosely works best with your family. Choose one:">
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
        <BigButton label="Log out" variant="secondary" onPress={() => signOut()} />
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, borderColor: theme.tint },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.cardIcon, { backgroundColor: theme.tintSoft }]}>
        <Icon name={icon} size={36} color={theme.tint} />
      </View>
      <View style={styles.cardText}>
        <ThemedText type="subtitle" themeColor="tint">
          {title}
        </ThemedText>
        <ThemedText themeColor="textSecondary">{description}</ThemedText>
      </View>
      <ThemedText type="title" themeColor="tint">
        ›
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 120,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 2,
  },
  cardIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: {
    flex: 1,
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
  logOut: {
    marginTop: Spacing.four,
    gap: Spacing.two,
  },
});
