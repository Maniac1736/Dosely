import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { NotificationDebugSection } from '@/components/notification-debug';
import { OptionList } from '@/components/option-list';
import { Screen } from '@/components/screen';
import { SettingsLink, SettingsSection, ValueRow } from '@/components/settings-parts';
import { ThemedText } from '@/components/themed-text';
import { Spacing, type TextSize } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useDoseReminders } from '@/data/dose-reminder-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { usePreferences, type ThemeMode } from '@/data/preferences';
import { useSession } from '@/data/session';
import { TEXT_SIZES, textSizeLabel, THEME_MODES, themeLabel } from '@/data/settings-options';
import { currentLanguage, languageInfo } from '@/i18n';
import { notificationsSupported } from '@/lib/notifications';

/**
 * Personalise first (language, theme and text size, each showing what it is set to now),
 * then a card for each group of settings that opens its own page, the tutorial, and your
 * account with Log out. Testing tools show in development builds only. Editing the family
 * is on the Family tab.
 */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const me = useCurrentUser();
  const { signOut } = useSession();
  const preferences = usePreferences();
  const { permission } = useDoseReminders();

  const openingIntro = useRef(false);

  // Theme and Text size open their choices in a sheet; a choice applies straight away.
  const [choosing, setChoosing] = useState<'theme' | 'textSize' | null>(null);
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
      <SettingsSection icon="palette" title={t('personalise.title')}>
        <View style={styles.rows}>
          <ValueRow
            label={t('personalise.language')}
            value={languageInfo(currentLanguage()).name}
            accessibilityHint={t('personalise.languageHint')}
            onPress={() => router.push('/settings/language')}
          />
          <ValueRow
            label={t('personalise.themeLabel')}
            value={themeLabel(t, preferences.themeMode)}
            accessibilityHint={t('personalise.themeHint')}
            onPress={() => setChoosing('theme')}
          />
          <ValueRow
            label={t('personalise.textSizeLabel')}
            value={textSizeLabel(t, preferences.textSize)}
            accessibilityHint={t('personalise.textSizeHint')}
            onPress={() => setChoosing('textSize')}
          />
        </View>
      </SettingsSection>

      <SettingsLink
        icon="bell"
        title={t('settings.reminders')}
        detail={t('settings.remindersDetail', {
          reminders: remindersDetail,
          minutes: me.graceMinutes,
        })}
        accessibilityHint={t('settings.remindersHint')}
        onPress={() => router.push('/settings/reminders')}
      />

      <SettingsLink
        icon="today"
        title={t('settings.tutorial')}
        detail={t('settings.tutorialDetail')}
        accessibilityHint={t('settings.tutorialHint')}
        onPress={showIntro}
      />

      {__DEV__ ? (
        <SettingsLink
          icon="settings"
          title={t('settings.testing')}
          detail={t('settings.testingDetail')}
          onPress={() => router.push('/settings/testing')}
        />
      ) : null}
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

      <BottomSheet visible={choosing === 'theme'} onClose={() => setChoosing(null)}>
        <ThemedText type="section" accessibilityRole="header">
          {t('personalise.themeLabel')}
        </ThemedText>
        <OptionList<ThemeMode>
          label={t('personalise.themeLabel')}
          value={preferences.themeMode}
          onChange={preferences.setThemeMode}
          options={THEME_MODES.map((mode) => ({
            value: mode,
            label: themeLabel(t, mode),
            detail: mode === 'system' ? t('personalise.themeSystemDetail') : undefined,
          }))}
        />
        <Button label={t('common.done')} onPress={() => setChoosing(null)} />
      </BottomSheet>

      <BottomSheet visible={choosing === 'textSize'} onClose={() => setChoosing(null)}>
        <ThemedText type="section" accessibilityRole="header">
          {t('personalise.textSizeLabel')}
        </ThemedText>
        <OptionList<TextSize>
          label={t('personalise.textSizeLabel')}
          value={preferences.textSize}
          onChange={preferences.setTextSize}
          options={TEXT_SIZES.map((size) => ({ value: size, label: textSizeLabel(t, size) }))}
        />
        {/* Grows with the choice, to show how text will look everywhere. */}
        <View style={styles.preview} accessibilityLiveRegion="polite">
          <ThemedText type="small" themeColor="textSecondary">
            {t('personalise.previewLabel')}
          </ThemedText>
          <ThemedText>{t('personalise.previewLine')}</ThemedText>
        </View>
        <Button label={t('common.done')} onPress={() => setChoosing(null)} />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rows: {
    gap: Spacing.one,
  },
  preview: {
    gap: Spacing.one,
  },
  version: {
    textAlign: 'center',
    paddingVertical: Spacing.two,
  },
});
