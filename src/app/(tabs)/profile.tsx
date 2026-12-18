import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { FormError } from '@/components/form-error';
import { HealthInfo } from '@/components/health-info';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { dataErrorMessage } from '@/data/firebase-errors';
import { useSession } from '@/data/session';
import { useShadows, useTheme } from '@/hooks/use-theme';

export default function ProfileScreen() {
  const theme = useTheme();
  const shadows = useShadows();
  const member = useCurrentUser();
  const { family, signOut } = useSession();

  const [confirmingLogOut, setConfirmingLogOut] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logOutError, setLogOutError] = useState<string | null>(null);

  const logOut = async () => {
    setLogOutError(null);
    setLoggingOut(true);
    try {
      // The root layout then shows the Log in screen.
      await signOut();
    } catch (e) {
      setLogOutError(dataErrorMessage(e));
      setLoggingOut(false);
    }
  };

  return (
    <Screen title="Profile">
      <View style={styles.identity}>
        <View style={[styles.avatar, { backgroundColor: theme.tintSoft }]}>
          <ThemedText type="title" themeColor="tint">
            {member.name.charAt(0).toUpperCase() || '?'}
          </ThemedText>
        </View>
        <View style={styles.flex}>
          <ThemedText type="subtitle">{member.name || 'No name yet'}</ThemedText>
          {family ? <ThemedText themeColor="textSecondary">{family.name}</ThemedText> : null}
        </View>
      </View>

      <BigButton
        label="Edit profile"
        variant="secondary"
        accessibilityHint="Change your name, allergies and flagged medicines"
        onPress={() => router.push('/profile-edit')}
      />

      <HealthInfo allergies={member.allergies} flaggedMedicines={member.flaggedMedicines} />

      <View
        style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border, boxShadow: shadows.card }]}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Account
        </ThemedText>
        <ThemedText themeColor="textSecondary">Logged in as {member.email}</ThemedText>
        {confirmingLogOut ? (
          <>
            <ThemedText type="defaultBold">Log out of Dosely on this device?</ThemedText>
            <BigButton label="Yes, log out" variant="danger" loading={loggingOut} onPress={logOut} />
            <BigButton
              label="Cancel"
              variant="secondary"
              disabled={loggingOut}
              onPress={() => setConfirmingLogOut(false)}
            />
          </>
        ) : (
          <BigButton label="Log out" variant="danger" onPress={() => setConfirmingLogOut(true)} />
        )}
        <FormError message={logOutError} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
