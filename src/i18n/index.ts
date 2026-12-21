import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n, { type TFunction } from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';
import { DEFAULT_LANGUAGE, isLanguageCode, LANGUAGES, languageInfo, type LanguageCode } from './languages';
import { installPluralRules } from './plural-rules';

export { LANGUAGES, isLanguageCode, languageInfo, type LanguageCode } from './languages';
export type { TFunction };

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    // Keys are checked against the English file, so a typo is a type error.
    resources: { translation: typeof en };
  }
}

installPluralRules();

/**
 * Every text the app shows comes from the JSON files here, through i18next. Components use
 * useTranslation(); code that builds text (dates, reminders, summaries) takes the `t` it
 * gets from there, so the text is built again when the language changes. Code outside
 * React (notifications with the app closed) uses i18n.t.
 */
// i18next's own instance (the default export), shared by react-i18next and i18n.t.
// eslint-disable-next-line import/no-named-as-default-member
i18n.use(initReactI18next).init({
  resources: Object.fromEntries(LANGUAGES.map((l) => [l.code, { translation: l.resources }])),
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: LANGUAGES.map((l) => l.code),
  // The translations are bundled, so they are ready straight away.
  initAsync: false,
  interpolation: { escapeValue: false },
  returnNull: false,
  react: { useSuspense: false },
});

export default i18n;

/** The phone's language if Dosely has it, else English: pre-selected on Choose your language. */
export function deviceLanguage(): LanguageCode {
  try {
    for (const locale of getLocales()) {
      const code = locale.languageCode?.toLowerCase();
      if (isLanguageCode(code)) return code;
    }
  } catch {
    // No locale information (e.g. while rendering on the server for web).
  }
  return DEFAULT_LANGUAGE;
}

/** Where the chosen language is saved on the device (see data/preferences). */
export const LANGUAGE_KEY = 'dosely.language';

/** The language saved on this device, or null if none was chosen yet. */
export async function readSavedLanguage(): Promise<LanguageCode | null> {
  try {
    const saved = await AsyncStorage.getItem(LANGUAGE_KEY);
    return isLanguageCode(saved) ? saved : null;
  } catch {
    return null;
  }
}

/**
 * Switches to the saved language (the phone's, if none was chosen). For code that runs
 * without the app's screens, e.g. a notification button tapped with the app closed.
 */
export async function loadSavedLanguage(): Promise<void> {
  applyLanguage((await readSavedLanguage()) ?? deviceLanguage());
}

/** Switches every text to this language. Synchronous: the translations are bundled. */
export function applyLanguage(code: LanguageCode): void {
  // eslint-disable-next-line import/no-named-as-default-member
  if (i18n.language !== code) i18n.changeLanguage(code);
}

/** The current language's code ("en", "hi", …). */
export function currentLanguage(): LanguageCode {
  const code = i18n.resolvedLanguage ?? i18n.language;
  return isLanguageCode(code) ? code : DEFAULT_LANGUAGE;
}

/** The locale for dates and times in the current language, e.g. "es-ES". */
export function currentLocale(): string {
  return languageInfo(currentLanguage()).locale;
}
