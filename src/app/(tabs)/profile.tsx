import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card } from '@/components/card';
import { HealthInfo } from '@/components/health-info';
import { Icon } from '@/components/icon';
import { MemberAvatar } from '@/components/member-avatar';
import { MyMedicines } from '@/components/my-medicines';
import { HeaderIconButton, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { isoDateOf } from '@/data/schedule';
import { useSession } from '@/data/session';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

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
      titleNode={
        <View style={styles.identity} accessible accessibilityRole="header">
          <MemberAvatar
            uid={member.uid}
            initial={member.name.charAt(0).toUpperCase() || '?'}
            isMe
            size={72}
          />
          <View style={styles.flex}>
            <ThemedText type="title">{member.name || t('family.noNameYet')}</ThemedText>
            {family ? <ThemedText themeColor="textSecondary">{family.name}</ThemedText> : null}
          </View>
        </View>
      }
      headerRight={
        <HeaderIconButton
          icon="edit"
          accessibilityLabel={t('profile.edit')}
          accessibilityHint={t('nickname.editMyProfileHint')}
          onPress={() => router.push('/profile-edit')}
        />
      }>
      <HealthInfo allergies={member.allergies} flaggedMedicines={member.flaggedMedicines} />

      <MyMedicines medicines={mine} today={today} />

      <Card
        onPress={() => router.push('/settings')}
        accessibilityLabel={t('settings.title')}
        accessibilityHint={t('profile.settingsHint')}
        style={styles.settings}>
        <Icon name="settings" size={24} color={theme.text} />
        <ThemedText type="item" style={styles.flex}>
          {t('settings.title')}
        </ThemedText>
        <Icon name="chevron" size={20} color={theme.textSecondary} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
    gap: Spacing.half,
  },
  settings: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    marginTop: Spacing.three,
    minHeight: 64,
  },
});
