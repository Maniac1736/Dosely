import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { HealthInfo } from '@/components/health-info';
import { HeaderIconButton, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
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
      titleNode={
        <View style={styles.identity} accessible accessibilityRole="header">
          <View style={[styles.avatar, { backgroundColor: theme.avatarMe }]}>
            <ThemedText type="title" themeColor="onAvatarMe">
              {member.name.charAt(0).toUpperCase() || '?'}
            </ThemedText>
          </View>
          <View style={styles.flex}>
            <ThemedText type="hero" themeColor="headerAccent">
              {member.name || 'No name yet'}
            </ThemedText>
            {family ? <ThemedText themeColor="onHeaderMuted">{family.name}</ThemedText> : null}
          </View>
        </View>
      }
      headerRight={
        <HeaderIconButton
          icon="settings"
          accessibilityLabel="Settings"
          accessibilityHint="Theme, text size, grace period and log out"
          onPress={() => router.push('/settings')}
        />
      }>
      <Button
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
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
    gap: Spacing.half,
  },
});
