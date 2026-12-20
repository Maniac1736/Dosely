import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { HealthInfo } from '@/components/health-info';
import { MyMedicines } from '@/components/my-medicines';
import { HeaderIconButton, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { courseEndDate, isoDateOf } from '@/data/schedule';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

export default function ProfileScreen() {
  const theme = useTheme();
  const member = useCurrentUser();
  const { family } = useSession();
  const { medicines } = useFamilyData();
  const today = isoDateOf(useNow());
  // Medicines still being taken or not started yet; finished ones are in History.
  const current = medicines
    .filter((m) => m.ownerUid === member.uid)
    .filter((m) => {
      const end = courseEndDate(m);
      return end === null || end >= today;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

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
      <MyMedicines medicines={current} today={today} />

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
