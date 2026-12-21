import { Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { SettingsSection } from '@/components/settings-parts';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useDoseReminders } from '@/data/dose-reminder-data';
import { WINDOW_DAYS } from '@/data/dose-reminders';
import type { IconName } from '@/components/icon';
import { askForExactAlarms, openAppSettings, openBatterySettings } from '@/lib/notifications';

/** The words are in "remindersHelp.<key>.title" and "remindersHelp.<key>.text". */
type TipKey = 'notifications' | 'exact' | 'battery' | 'openOften' | 'iosNotifications' | 'focus';
type Tip = { key: TipKey; icon: IconName; action?: 'app' | 'battery' | 'exact' };

const ANDROID_TIPS: Tip[] = [
  { key: 'notifications', icon: 'bell', action: 'app' },
  { key: 'exact', icon: 'timer', action: 'exact' },
  { key: 'battery', icon: 'settings', action: 'battery' },
  { key: 'openOften', icon: 'today' },
];

const IOS_TIPS: Tip[] = [
  { key: 'iosNotifications', icon: 'bell', action: 'app' },
  { key: 'focus', icon: 'night' },
  { key: 'openOften', icon: 'today' },
];

/** Settings → Reminders → "Reminders not arriving?": what to check, in plain words. */
export default function RemindersHelpScreen() {
  const { t } = useTranslation();
  const { exactAlarms, refreshPermission } = useDoseReminders();
  const tips = Platform.OS === 'ios' ? IOS_TIPS : ANDROID_TIPS;

  const allowExact = async () => {
    await askForExactAlarms();
    refreshPermission();
  };

  return (
    <Screen
      title={t('remindersHelp.title')}
      subtitle={t('remindersHelp.subtitle')}
      back={{ label: t('remindersSettings.back'), fallbackHref: '/settings/reminders' }}>
      {tips.map((tip, index) => (
        <SettingsSection
          key={tip.key}
          icon={tip.icon}
          title={t('remindersHelp.numbered', { n: index + 1, title: t(`remindersHelp.${tip.key}.title`) })}>
          <ThemedText>{t(`remindersHelp.${tip.key}.text`, { days: WINDOW_DAYS })}</ThemedText>
          {tip.action === 'app' ? (
            <Button label={t('remindersHelp.openAppSettings')} variant="secondary" onPress={openAppSettings} />
          ) : tip.action === 'battery' ? (
            <Button
              label={t('remindersHelp.openBattery')}
              variant="secondary"
              accessibilityHint={t('remindersHelp.openBatteryHint')}
              onPress={openBatterySettings}
            />
          ) : tip.action === 'exact' ? (
            exactAlarms === false ? (
              <Button label={t('remindersIntro.allowExact')} variant="secondary" onPress={allowExact} />
            ) : (
              <View style={styles.done}>
                <ThemedText themeColor="successText">{t('remindersHelp.alreadyOn')}</ThemedText>
              </View>
            )
          ) : null}
        </SettingsSection>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  done: {
    paddingTop: Spacing.half,
  },
});
