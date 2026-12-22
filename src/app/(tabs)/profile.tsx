import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { HealthInfo } from '@/components/health-info';
import { MemberAvatar } from '@/components/member-avatar';
import { MyMedicines } from '@/components/my-medicines';
import { Screen } from '@/components/screen';
import { SettingsGroup, SettingsRow } from '@/components/settings-parts';
import { ThemedText } from '@/components/themed-text';
import { SkyCard } from '@/components/today-hero';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { isoDateOf } from '@/data/schedule';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

/**
 * You: a marigold card with your initial, your name and your family, and Edit profile;
 * then your health notes, your medicines, and the way to Settings.
 */

export default function ProfileScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const member = useCurrentUser();
  const { family } = useSession();
  const { medicines } = useFamilyData();
  const today = isoDateOf(useNow());
  const mine = medicines.filter((m) => m.ownerUid === member.uid);

  return (
    <Screen
      title={t('tabs.profile')}
      hero={
        <SkyCard part="Morning" style={styles.card}>
          <View style={styles.identity} accessible accessibilityRole="header">
            <MemberAvatar
              uid={member.uid}
              initial={member.name.charAt(0).toUpperCase() || '?'}
              isMe
              size={84}
            />
            <View style={styles.name}>
              <ThemedText type="display">{member.name || t('family.noNameYet')}</ThemedText>
              {family ? (
                <ThemedText type="defaultBold" style={{ color: theme.skyMuted }}>
                  {family.name}
                </ThemedText>
              ) : null}
            </View>
          </View>
          <Button
            label={t('profile.edit')}
            icon="edit"
            variant="secondary"
            size="medium"
            fit
            accessibilityHint={t('nickname.editMyProfileHint')}
            onPress={() => router.push('/profile-edit')}
          />
        </SkyCard>
      }>
      <HealthInfo allergies={member.allergies} flaggedMedicines={member.flaggedMedicines} />

      <MyMedicines medicines={mine} today={today} />

      <View style={styles.settings}>
        <SettingsGroup>
          <SettingsRow
            icon="settings"
            hue={2}
            title={t('settings.title')}
            accessibilityHint={t('profile.settingsHint')}
            onPress={() => router.push('/settings')}
          />
        </SettingsGroup>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  identity: {
    gap: Spacing.three,
    // Keep the name off the sun in the corner.
    paddingRight: Spacing.five,
  },
  name: {
    gap: Spacing.half,
  },
  settings: {
    marginTop: Spacing.two,
  },
});
