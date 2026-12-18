import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { FormError } from '@/components/form-error';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { dataErrorMessage } from '@/data/firebase-errors';
import { useSession } from '@/data/session';
import { useTheme } from '@/hooks/use-theme';

export default function ProfileScreen() {
  const theme = useTheme();
  const member = useCurrentUser();
  const { family, signOut } = useSession();
  const flagged = member.flaggedMedicines;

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
          {member.relation ? (
            <ThemedText themeColor="textSecondary">{member.relation}</ThemedText>
          ) : null}
          {family ? <ThemedText themeColor="textSecondary">{family.name}</ThemedText> : null}
        </View>
      </View>

      <View
        style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Allergies
        </ThemedText>
        {member.allergies.length === 0 ? (
          <ThemedText themeColor="textSecondary">No known allergies</ThemedText>
        ) : (
          <View style={styles.chips}>
            {member.allergies.map((allergy) => (
              <View key={allergy} style={[styles.chip, { backgroundColor: theme.warningSoft }]}>
                <Icon name="warning" size={22} color={theme.warning} />
                <ThemedText type="defaultBold">{allergy}</ThemedText>
              </View>
            ))}
          </View>
        )}
      </View>

      <View
        style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Flagged medicines
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Medicines that caused a problem before. Tell the doctor.
        </ThemedText>
        {flagged.length === 0 ? (
          <ThemedText themeColor="textSecondary">None</ThemedText>
        ) : (
          flagged.map((f) => (
            <View
              key={f.name}
              style={[styles.flagged, { backgroundColor: theme.warningSoft, borderColor: theme.warning }]}>
              <Icon name="warning" size={28} color={theme.warning} />
              <View style={styles.flex}>
                <ThemedText type="defaultBold">{f.name}</ThemedText>
                <ThemedText>{f.reason}</ThemedText>
              </View>
            </View>
          ))
        )}
      </View>

      <View
        style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  flagged: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
    alignItems: 'flex-start',
  },
  flex: {
    flex: 1,
  },
});
