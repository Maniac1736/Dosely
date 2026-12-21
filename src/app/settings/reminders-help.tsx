import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { SettingsSection } from '@/components/settings-parts';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useDoseReminders } from '@/data/dose-reminder-data';
import { WINDOW_DAYS } from '@/data/dose-reminders';
import type { IconName } from '@/components/icon';
import { askForExactAlarms, openAppSettings, openBatterySettings } from '@/lib/notifications';

type Tip = { icon: IconName; title: string; text: string; action?: 'app' | 'battery' | 'exact' };

const ANDROID_TIPS: Tip[] = [
  {
    icon: 'bell',
    title: 'Allow notifications',
    text: 'In Dosely’s settings, open Notifications and turn them on, with “Dose reminders” on too.',
    action: 'app',
  },
  {
    icon: 'timer',
    title: 'Allow exact times',
    text: 'Turn on “Alarms & reminders” for Dosely. Without it, Android can hold a reminder back by a few minutes.',
    action: 'exact',
  },
  {
    icon: 'settings',
    title: 'Turn off battery optimisation',
    text: 'Set Dosely’s battery use to “Unrestricted” (or “Don’t optimise”). On Xiaomi, Redmi, Oppo, Vivo, Realme and OnePlus phones, also turn on “Autostart” and keep Dosely out of “Sleeping apps”.',
    action: 'battery',
  },
  {
    icon: 'today',
    title: 'Open Dosely every few days',
    text: `Reminders are set ${WINDOW_DAYS} days ahead, and topped up each time you open Dosely.`,
  },
];

const IOS_TIPS: Tip[] = [
  {
    icon: 'bell',
    title: 'Allow notifications',
    text: 'In Settings → Notifications → Dosely, turn on Allow Notifications, with banners and sounds.',
    action: 'app',
  },
  {
    icon: 'night',
    title: 'Check Focus and Do Not Disturb',
    text: 'They keep reminders quiet. To let them through, add Dosely to the apps allowed in your Focus.',
  },
  {
    icon: 'today',
    title: 'Open Dosely every few days',
    text: `Reminders are set ${WINDOW_DAYS} days ahead, and topped up each time you open Dosely.`,
  },
];

/** Settings → Reminders → "Reminders not arriving?": what to check, in plain words. */
export default function RemindersHelpScreen() {
  const { exactAlarms, refreshPermission } = useDoseReminders();
  const tips = Platform.OS === 'ios' ? IOS_TIPS : ANDROID_TIPS;

  const allowExact = async () => {
    await askForExactAlarms();
    refreshPermission();
  };

  return (
    <Screen
      title="Reminders not arriving?"
      subtitle="Check these on your phone. Each one only takes a moment."
      back={{ label: 'Reminders', fallbackHref: '/settings/reminders' }}>
      {tips.map((tip, index) => (
        <SettingsSection key={tip.title} icon={tip.icon} title={`${index + 1}. ${tip.title}`}>
          <ThemedText>{tip.text}</ThemedText>
          {tip.action === 'app' ? (
            <Button label="Open Dosely's settings" variant="secondary" onPress={openAppSettings} />
          ) : tip.action === 'battery' ? (
            <Button
              label="Open battery settings"
              variant="secondary"
              accessibilityHint="Find Dosely in the list and choose Don't optimise"
              onPress={openBatterySettings}
            />
          ) : tip.action === 'exact' ? (
            exactAlarms === false ? (
              <Button label="Allow exact times" variant="secondary" onPress={allowExact} />
            ) : (
              <View style={styles.done}>
                <ThemedText themeColor="successText">Already on.</ThemedText>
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
