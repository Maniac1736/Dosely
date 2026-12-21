import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef } from 'react';

import type { LanguageCode } from '@/i18n';

import { usePreferences } from './preferences';
import { saveLanguage } from './profile-actions';
import { useSession } from './session';

/** The account (uid) whose language this phone last agreed with. */
const SYNCED_FOR = 'dosely.languageSyncedFor';

function saveToAccount(uid: string, language: LanguageCode) {
  saveLanguage(uid, language).catch((e) => console.warn('Could not save the language', e));
}

/**
 * Keeps the language on this phone and on users/{uid}.language the same, once per login:
 * - The first time an account is used on this phone, its saved language comes along
 *   (so a new phone speaks the user's language straight after logging in).
 * - After that, this phone's choice wins and is written to the account if it differs
 *   (e.g. a change made while offline).
 * - An account with no language yet gets this phone's.
 * Renders nothing. Changing the language later goes through useChangeLanguage.
 */
export function LanguageSync() {
  const { user, profile } = useSession();
  const { loaded, language, setLanguage } = usePreferences();
  const uid = user?.uid ?? null;
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!loaded || !uid || profile?.uid !== uid || handled.current === uid) return;
    handled.current = uid;
    const account = profile.language;
    AsyncStorage.getItem(SYNCED_FOR)
      .catch(() => null)
      .then((syncedFor) => {
        if (account && (syncedFor !== uid || language === null)) {
          if (account !== language) setLanguage(account);
        } else if (language && account !== language) {
          saveToAccount(uid, language);
        } else if (!language) {
          // Neither has one yet: "Choose your language" is showing and will save it.
          return;
        }
        AsyncStorage.setItem(SYNCED_FOR, uid).catch(() => {});
      });
  }, [loaded, uid, profile, language, setLanguage]);

  return null;
}

/**
 * Changes the language everywhere at once: every text, the reminders (rescheduled in the
 * new language), this phone's saved choice and, when logged in, the account.
 */
export function useChangeLanguage(): (language: LanguageCode) => void {
  const { user } = useSession();
  const { setLanguage } = usePreferences();
  const uid = user?.uid ?? null;
  return (language: LanguageCode) => {
    setLanguage(language);
    if (uid) {
      saveToAccount(uid, language);
      AsyncStorage.setItem(SYNCED_FOR, uid).catch(() => {});
    }
  };
}
