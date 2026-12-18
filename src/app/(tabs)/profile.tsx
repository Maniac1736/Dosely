import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { HealthInfo } from '@/components/health-info';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useSession } from '@/data/session';
import { useTheme } from '@/hooks/use-theme';

export default function ProfileScreen() {
  const theme = useTheme();
  const member = useCurrentUser();
  const { family } = useSession();

  return (
    <Screen
      title="Profile"
      headerRight={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          accessibilityHint="Theme, text size, grace period and log out"
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [
            styles.gear,
            { backgroundColor: theme.tintSoft },
            pressed && styles.pressed,
          ]}>
          <Icon name="settings" size={30} color={theme.tint} />
        </Pressable>
      }>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  gear: {
    width: MinTapTarget,
    height: MinTapTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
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
  flex: {
    flex: 1,
  },
});
