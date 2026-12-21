import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { Screen } from '@/components/screen';
import { SettingsLink, SettingsSection } from '@/components/settings-parts';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useDoseReminders } from '@/data/dose-reminder-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { usePreferences } from '@/data/preferences';
import { useSession } from '@/data/session';
import { appearanceSummary } from '@/data/settings-options';
import { notificationsSupported } from '@/lib/notifications';

/**
 * A card for each group of settings that opens its own page, the tutorial, and your account
 * with Log out. Testing tools show in development builds only. Editing the family is on the
 * Family tab.
 */
export default function SettingsScreen() {
  const me = useCurrentUser();
  const { signOut } = useSession();
  const preferences = usePreferences();
  const { permission } = useDoseReminders();

  const openingIntro = useRef(false);

  const [confirmingLogOut, setConfirmingLogOut] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logOutError, setLogOutError] = useState<string | null>(null);

  // The intro route only exists while "seen" is false, so open it once that has applied.
  // Finishing it sets "seen" again, which removes the route and comes back here.
  useEffect(() => {
    if (openingIntro.current && !preferences.introSeen) {
      openingIntro.current = false;
      router.push('/intro');
    }
  }, [preferences.introSeen]);

  const showIntro = () => {
    // Already unseen (e.g. logged in before the intro existed): the route is there now.
    if (!preferences.introSeen) {
      router.push('/intro');
      return;
    }
    openingIntro.current = true;
    preferences.setIntroSeen(false);
  };

  const logOut = async () => {
    setLogOutError(null);
    setLoggingOut(true);
    try {
      // The root layout then shows the Log in screen.
      await signOut();
    } catch (e) {
      setLogOutError(dataErrorMessage(e));
      setLoggingOut(false);
    }
  };

  const reminders = preferences.doseReminders;
  // "Reminders on, with a follow-up." for the card's second line.
  const remindersDetail = !notificationsSupported
    ? 'work in the phone app'
    : !reminders.enabled
      ? 'off'
      : permission === 'denied'
        ? 'blocked by the phone'
        : reminders.followUp
          ? 'on, with a follow-up'
          : 'on';

  const version = Constants.expoConfig?.version;

  return (
    <Screen title="Settings" back={{ label: 'Profile', fallbackHref: '/profile' }}>
      <SettingsLink
        icon="bell"
        title="Reminders and missed doses"
        detail={`Reminders ${remindersDetail}. Missed after ${me.graceMinutes} min.`}
        accessibilityHint="Dose reminders, the follow-up, and how long before a dose counts as missed"
        onPress={() => router.push('/settings/reminders')}
      />

      <SettingsLink
        icon="palette"
        title="Text size and theme"
        detail={appearanceSummary(preferences.themeMode, preferences.textSize)}
        accessibilityHint="Light or dark colours and the size of all text"
        onPress={() => router.push('/settings/appearance')}
      />

      <SettingsLink
        icon="today"
        title="Tutorial"
        detail="See how Dosely works again"
        accessibilityHint="Replays the four welcome screens"
        onPress={showIntro}
      />

      {__DEV__ ? (
        <SettingsLink
          icon="settings"
          title="Testing"
          detail="Test reminder and time-of-day preview. Development builds only."
          onPress={() => router.push('/settings/testing')}
        />
      ) : null}

      <SettingsSection icon="profile" title="Account">
        <ThemedText themeColor="textSecondary">Logged in as {me.email}</ThemedText>
        {confirmingLogOut ? (
          <ConfirmDialog
            question="Log out of Dosely on this device?"
            confirmLabel="Yes, log out"
            tone="danger"
            loading={loggingOut}
            error={logOutError}
            onConfirm={logOut}
            onCancel={() => setConfirmingLogOut(false)}
          />
        ) : (
          <Button label="Log out" variant="danger" onPress={() => setConfirmingLogOut(true)} />
        )}
        <FormError message={logOutError} />
      </SettingsSection>

      <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
        {version ? `Dosely version ${version}` : 'Dosely'}
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  version: {
    textAlign: 'center',
    paddingVertical: Spacing.two,
  },
});
