import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useDoseReminders } from '@/data/dose-reminder-data';
import { useTheme } from '@/hooks/use-theme';
import { askForExactAlarms, askForNotifications, exactAlarmsAllowed } from '@/lib/notifications';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

const POINTS: { icon: IconName; text: string }[] = [
  { icon: 'bell', text: 'A reminder when each dose is due, with how to take it.' },
  { icon: 'check', text: 'Tap Taken, Snooze 15 min or Skip right on the reminder.' },
  { icon: 'timer', text: 'One gentle follow-up if a dose isn’t marked after 30 minutes.' },
];

/**
 * Shown once, after the first medicine with set times is added, before the phone asks for
 * notification permission, so the question makes sense. "Not now" leaves the phone's
 * question for later (Settings → Reminders can ask again).
 *
 * On Android 12+, once notifications are allowed, a second step asks for exact times
 * ("Alarms & reminders"), which Android 14 turns off for new apps; without it reminders can
 * come a few minutes late.
 */
export default function RemindersIntroScreen() {
  const theme = useTheme();
  const { refreshPermission } = useDoseReminders();
  const [asking, setAsking] = useState(false);
  const [exactStep, setExactStep] = useState(false);

  const turnOn = async () => {
    setAsking(true);
    let next = false;
    try {
      next = (await askForNotifications()) && !(await exactAlarmsAllowed());
    } catch (e) {
      console.warn('Could not ask for notifications', e);
    }
    refreshPermission();
    setAsking(false);
    if (next) setExactStep(true);
    else close();
  };

  const allowExact = async () => {
    setAsking(true);
    await askForExactAlarms();
    refreshPermission();
    close();
  };

  if (exactStep) {
    return (
      <Screen
        title="One more thing"
        subtitle="So each reminder comes right when the dose is due."
        back={{ label: 'Not now', onPress: close }}
        footer={
          <>
            <Button label="Allow exact times" icon="timer" loading={asking} onPress={allowExact} />
            <Button label="Not now" variant="text" disabled={asking} onPress={close} />
          </>
        }>
        <Card style={styles.card}>
          <ThemedText>
            To save battery, Android can hold a reminder back by a few minutes. Your phone will
            open “Alarms & reminders”: turn it on for Dosely, then come back.
          </ThemedText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      title="Never miss a dose"
      subtitle="Dosely will remind you when each dose is due."
      back={{ label: 'Not now', onPress: close }}
      footer={
        <>
          <Button label="Turn on reminders" icon="bell" loading={asking} onPress={turnOn} />
          <Button label="Not now" variant="text" disabled={asking} onPress={close} />
        </>
      }>
      <Card style={styles.card}>
        {POINTS.map((point) => (
          <View key={point.text} style={styles.row}>
            <View style={[styles.circle, { backgroundColor: theme.tintSoft }]}>
              <Icon name={point.icon} size={20} color={theme.onTintSoft} />
            </View>
            <ThemedText style={styles.flex}>{point.text}</ThemedText>
          </View>
        ))}
      </Card>
      <ThemedText type="small" themeColor="textSecondary">
        Your phone will ask next. Reminders stay on this phone, and you can change them any
        time in Settings.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.gutter,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  circle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
});
