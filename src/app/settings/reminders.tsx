import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoiceButtons } from '@/components/choice-buttons';
import { FormError } from '@/components/form-error';
import { Screen } from '@/components/screen';
import { SettingsLink, SettingsSection, SwitchRow } from '@/components/settings-parts';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useDoseReminders } from '@/data/dose-reminder-data';
import { GRACE_OPTIONS, isGraceMinutes, type GraceMinutes } from '@/data/dose-status';
import { dataErrorMessage } from '@/data/firebase-errors';
import { usePreferences } from '@/data/preferences';
import { saveGraceMinutes } from '@/data/profile-actions';
import {
  askForExactAlarms,
  askForNotifications,
  notificationsSupported,
  openAppSettings,
} from '@/lib/notifications';

/**
 * Reminders and missed doses. Dose reminders on this phone (on or off, and the follow-up
 * 30 minutes later), with a way to the phone's settings when notifications are blocked.
 * Then the grace period before a dose counts as missed, saved to my account.
 */
export default function RemindersScreen() {
  const { t } = useTranslation();
  const { doseReminders: prefs, setDoseReminders } = usePreferences();
  const { permission, exactAlarms, refreshPermission } = useDoseReminders();

  const ask = async () => {
    try {
      await askForNotifications();
    } catch (e) {
      console.warn('Could not ask for notifications', e);
    }
    refreshPermission();
  };

  const toggleReminders = (on: boolean) => {
    setDoseReminders({ enabled: on });
    if (on && permission === 'undecided') void ask();
  };

  return (
    <Screen
      title={t('settings.reminders')}
      back={{ label: t('settings.title'), fallbackHref: '/settings' }}>
      <SettingsSection icon="bell" title={t('notifications.doseChannel')}>
        {notificationsSupported ? (
          <>
            <SwitchRow
              label={t('remindersSettings.remindMe')}
              detail={t('remindersSettings.remindMeDetail')}
              value={prefs.enabled}
              onChange={toggleReminders}
            />
            <SwitchRow
              label={t('remindersSettings.followUp', { count: 30 })}
              detail={t('remindersSettings.followUpDetail')}
              value={prefs.enabled && prefs.followUp}
              disabled={!prefs.enabled}
              onChange={(on) => setDoseReminders({ followUp: on })}
            />
            {permission === 'denied' ? (
              <Card tone="warning" style={styles.blocked}>
                <ThemedText>
                  {t('remindersSettings.blocked')}
                </ThemedText>
                <Button label={t('waterScreen.openSettings')} variant="secondary" onPress={openAppSettings} />
              </Card>
            ) : permission === 'undecided' && prefs.enabled ? (
              <Button label={t('remindersHelp.notifications.title')} variant="secondary" onPress={ask} />
            ) : permission === 'allowed' && prefs.enabled && exactAlarms === false ? (
              <Card tone="soft" style={styles.blocked}>
                <ThemedText>
                  {t('remindersSettings.exactLate')}
                </ThemedText>
                <Button
                  label={t('remindersIntro.allowExact')}
                  variant="secondary"
                  onPress={async () => {
                    await askForExactAlarms();
                    refreshPermission();
                  }}
                />
              </Card>
            ) : null}
            <ThemedText type="small" themeColor="textSecondary">
              {t('remindersSettings.savedHere', { minutes: 15 })}
            </ThemedText>
          </>
        ) : (
          <ThemedText themeColor="textSecondary">{t('waterScreen.phoneOnly')}</ThemedText>
        )}
      </SettingsSection>

      {notificationsSupported ? (
        <SettingsLink
          icon="warning"
          title={t('remindersHelp.title')}
          detail={t('remindersSettings.helpDetail')}
          onPress={() => router.push('/settings/reminders-help')}
        />
      ) : null}

      <GraceSection />
    </Screen>
  );
}

/** How long after its time a dose waits before it turns red as missed. */
function GraceSection() {
  const { t } = useTranslation();
  const me = useCurrentUser();

  // Shown straight away while the save is on its way; undone if it fails.
  const [pending, setPending] = useState<GraceMinutes | null>(null);
  const [error, setError] = useState<string | null>(null);
  const grace = pending ?? me.graceMinutes;

  const change = async (value: string) => {
    const minutes = Number(value);
    if (!isGraceMinutes(minutes) || minutes === grace) return;
    setError(null);
    setPending(minutes);
    try {
      await saveGraceMinutes(me.uid, minutes);
    } catch (e) {
      setError(dataErrorMessage(e));
    } finally {
      setPending(null);
    }
  };

  return (
    <SettingsSection icon="timer" title={t('remindersSettings.grace')}>
      <ChoiceButtons
        label={t('remindersSettings.graceLabel')}
        options={GRACE_OPTIONS.map((minutes) => ({
          value: String(minutes),
          label: t('units.minutesShort', { count: minutes }),
        }))}
        value={String(grace)}
        onChange={change}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {t('remindersSettings.graceDetail')}
      </ThemedText>
      <FormError message={error} />
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  blocked: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
});
