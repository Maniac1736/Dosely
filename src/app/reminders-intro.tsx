import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useDoseReminders } from '@/data/dose-reminder-data';
import { useTheme } from '@/hooks/use-theme';
import { askForExactAlarms, askForNotifications, exactAlarmsAllowed } from '@/lib/notifications';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

// The words are in "remindersIntro.points.<key>".
const POINTS: { key: 'due' | 'buttons' | 'followUp'; icon: IconName }[] = [
  { key: 'due', icon: 'bell' },
  { key: 'buttons', icon: 'check' },
  { key: 'followUp', icon: 'timer' },
];

/**
 * Shown once, the first time Today opens while the phone can still ask (right after sign-up,
 * for instance), before the phone asks for notification permission (Android 13+ and iOS), so
 * the question makes sense. "Not now" leaves the phone's
 * question for later (Settings → Reminders can ask again).
 *
 * On Android 12+, once notifications are allowed, a second step asks for exact times
 * ("Alarms & reminders"), which Android 14 turns off for new apps; without it reminders can
 * come a few minutes late.
 */
export default function RemindersIntroScreen() {
  const { t } = useTranslation();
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
        title={t('remindersIntro.exactTitle')}
        subtitle={t('remindersIntro.exactSubtitle')}
        back={{ label: t('common.notNow'), onPress: close }}
        footer={
          <>
            <Button label={t('remindersIntro.allowExact')} icon="timer" loading={asking} onPress={allowExact} />
            <Button label={t('common.notNow')} variant="text" disabled={asking} onPress={close} />
          </>
        }>
        <Card style={styles.card}>
          <ThemedText>
            {t('remindersIntro.exactBody')}
          </ThemedText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      title={t('intro.reminders.title')}
      subtitle={t('remindersIntro.subtitle')}
      back={{ label: t('common.notNow'), onPress: close }}
      footer={
        <>
          <Button label={t('remindersIntro.turnOn')} icon="bell" loading={asking} onPress={turnOn} />
          <Button label={t('common.notNow')} variant="text" disabled={asking} onPress={close} />
        </>
      }>
      <Card style={styles.card}>
        {POINTS.map((point) => (
          <View key={point.key} style={styles.row}>
            <View style={[styles.circle, { backgroundColor: theme.tintSoft }]}>
              <Icon name={point.icon} size={20} color={theme.onTintSoft} />
            </View>
            <ThemedText style={styles.flex}>{t(`remindersIntro.points.${point.key}`, { minutes: point.key === 'buttons' ? 15 : 30 })}</ThemedText>
          </View>
        ))}
      </Card>
      <ThemedText type="small" themeColor="textSecondary">
        {t('remindersIntro.footnote')}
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
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
});
