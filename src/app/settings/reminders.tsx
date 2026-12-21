import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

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

const GRACE_CHOICES = GRACE_OPTIONS.map((minutes) => ({
  value: String(minutes),
  label: `${minutes} min`,
}));

/**
 * Reminders and missed doses. Dose reminders on this phone (on or off, and the follow-up
 * 30 minutes later), with a way to the phone's settings when notifications are blocked.
 * Then the grace period before a dose counts as missed, saved to my account.
 */
export default function RemindersScreen() {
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
      title="Reminders and missed doses"
      back={{ label: 'Settings', fallbackHref: '/settings' }}>
      <SettingsSection icon="bell" title="Dose reminders">
        {notificationsSupported ? (
          <>
            <SwitchRow
              label="Remind me when a dose is due"
              detail="For your own medicines with set times"
              value={prefs.enabled}
              onChange={toggleReminders}
            />
            <SwitchRow
              label="Follow up after 30 minutes"
              detail="Once, if a dose isn't marked by then"
              value={prefs.enabled && prefs.followUp}
              disabled={!prefs.enabled}
              onChange={(on) => setDoseReminders({ followUp: on })}
            />
            {permission === 'denied' ? (
              <Card tone="warning" style={styles.blocked}>
                <ThemedText>
                  Notifications are off for Dosely, so reminders can&apos;t show.
                </ThemedText>
                <Button label="Open settings" variant="secondary" onPress={openAppSettings} />
              </Card>
            ) : permission === 'undecided' && prefs.enabled ? (
              <Button label="Allow notifications" variant="secondary" onPress={ask} />
            ) : permission === 'allowed' && prefs.enabled && exactAlarms === false ? (
              <Card tone="soft" style={styles.blocked}>
                <ThemedText>
                  Android may send reminders a few minutes late. Allow exact times so each one comes
                  when the dose is due.
                </ThemedText>
                <Button
                  label="Allow exact times"
                  variant="secondary"
                  onPress={async () => {
                    await askForExactAlarms();
                    refreshPermission();
                  }}
                />
              </Card>
            ) : null}
            <ThemedText type="small" themeColor="textSecondary">
              Saved on this phone. Tap Taken, Snooze 15 min or Skip right on a reminder.
            </ThemedText>
          </>
        ) : (
          <ThemedText themeColor="textSecondary">Reminders work in the phone app.</ThemedText>
        )}
      </SettingsSection>

      {notificationsSupported ? (
        <SettingsLink
          icon="warning"
          title="Reminders not arriving?"
          detail="How to allow notifications and stop the battery saver holding them back"
          onPress={() => router.push('/settings/reminders-help')}
        />
      ) : null}

      <GraceSection />
    </Screen>
  );
}

/** How long after its time a dose waits before it turns red as missed. */
function GraceSection() {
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
    <SettingsSection icon="timer" title="Missed-dose grace period">
      <ChoiceButtons
        label="Wait before marking a dose missed"
        options={GRACE_CHOICES}
        value={String(grace)}
        onChange={change}
      />
      <ThemedText type="small" themeColor="textSecondary">
        A dose not taken this long after its time turns red for you and your family.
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
