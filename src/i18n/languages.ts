import bn from './bn.json';
import de from './de.json';
import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import hi from './hi.json';
import id from './id.json';
import pt from './pt.json';

/**
 * The languages Dosely can show, in the order of the "Choose your language" list.
 *
 * To add a language:
 * 1. Copy en.json to <code>.json (e.g. it.json) and translate the values. Keep the keys,
 *    the {{placeholders}} and the _one / _other endings for plurals as they are.
 * 2. Import it above and add one entry below: its code, its name in its own language,
 *    the locale used for dates and times, and its script (for the font).
 * Anything not translated yet shows in English. Left-to-right languages only for now.
 */
export const LANGUAGES = [
  { code: 'en', name: 'English', locale: 'en-IN', script: 'latin', resources: en },
  { code: 'hi', name: 'हिन्दी', locale: 'hi-IN', script: 'devanagari', resources: hi },
  { code: 'es', name: 'Español', locale: 'es-ES', script: 'latin', resources: es },
  { code: 'fr', name: 'Français', locale: 'fr-FR', script: 'latin', resources: fr },
  { code: 'pt', name: 'Português', locale: 'pt-BR', script: 'latin', resources: pt },
  { code: 'de', name: 'Deutsch', locale: 'de-DE', script: 'latin', resources: de },
  { code: 'id', name: 'Bahasa Indonesia', locale: 'id-ID', script: 'latin', resources: id },
  { code: 'bn', name: 'বাংলা', locale: 'bn-IN', script: 'bengali', resources: bn },
] as const;

export type Language = (typeof LANGUAGES)[number];
export type LanguageCode = Language['code'];
/** Which font family a language needs (see fontFor in constants/theme). */
export type Script = 'latin' | 'devanagari' | 'bengali';

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && LANGUAGES.some((l) => l.code === value);
}

export function languageInfo(code: string): Language {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}
