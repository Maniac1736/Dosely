import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { NotificationDebugSection } from '@/components/notification-debug';
import { Screen } from '@/components/screen';
import { SettingsGroup, SettingsRow, SettingsSection } from '@/components/settings-parts';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useDoseReminders } from '@/data/dose-reminder-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { usePreferences } from '@/data/preferences';
import { useSession } from '@/data/session';
import { themeLabel } from '@/data/settings-options';
import { currentLanguage, languageInfo } from '@/i18n';
import { notificationsSupported } from '@/lib/notifications';

/**
 * One grouped list of rows that each open their own page (Personalise, Reminders, the
 * tutorial), each showing what it is set to now, then your account with Log out. Testing tools show in development builds only. Editing the family
 * is on the Family tab.
 */
export default function SettingsScreen() {
  const { t } = useTranslation();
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
    ? t('settings.remindersPhoneOnly')
    : !reminders.enabled
      ? t('settings.remindersOff')
      : permission === 'denied'
        ? t('settings.remindersBlocked')
        : reminders.followUp
          ? t('settings.remindersOnFollowUp')
          : t('settings.remindersOn');

  const version = Constants.expoConfig?.version;

  return (
    <Screen title={t('settings.title')} back={{ label: t('tabs.profile'), fallbackHref: '/profile' }}>
      <SettingsGroup>
        <SettingsRow
          icon="palette"
          hue={2}
          title={t('personalise.title')}
          detail={[
            languageInfo(currentLanguage()).name,
            themeLabel(t, preferences.themeMode),
            t('personalise.textSizeDetail', { percent: Math.round(preferences.textScale * 100) }),
          ].join(', ')}
          accessibilityHint={t('personalise.hint')}
          onPress={() => router.push('/settings/personalise')}
        />
        <SettingsRow
          icon="bell"
          hue={4}
          title={t('settings.reminders')}
          detail={t('settings.remindersDetail', {
            reminders: remindersDetail,
            minutes: me.graceMinutes,
          })}
          accessibilityHint={t('settings.remindersHint')}
          onPress={() => router.push('/settings/reminders')}
        />
        <SettingsRow
          icon="today"
          hue={1}
          title={t('settings.tutorial')}
          detail={t('settings.tutorialDetail')}
          accessibilityHint={t('settings.tutorialHint')}
          onPress={showIntro}
        />
        {__DEV__ ? (
          <SettingsRow
            icon="settings"
            hue={0}
            title={t('settings.testing')}
            detail={t('settings.testingDetail')}
            onPress={() => router.push('/settings/testing')}
          />
        ) : null}
      </SettingsGroup>
      {__DEV__ ? <NotificationDebugSection /> : null}

      <SettingsSection icon="profile" title={t('settings.account')}>
        <ThemedText themeColor="textSecondary">
          {t('familySetup.loggedInAs', { email: me.email })}
        </ThemedText>
        {confirmingLogOut ? (
          <ConfirmDialog
            question={t('settings.logOutQuestion')}
            confirmLabel={t('settings.logOutConfirm')}
            tone="danger"
            loading={loggingOut}
            error={logOutError}
            onConfirm={logOut}
            onCancel={() => setConfirmingLogOut(false)}
          />
        ) : (
          <Button
            label={t('session.logOut')}
            variant="danger"
            onPress={() => setConfirmingLogOut(true)}
          />
        )}
        <FormError message={logOutError} />
      </SettingsSection>

      <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
        {version ? t('settings.version', { version }) : 'Dosely'}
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
