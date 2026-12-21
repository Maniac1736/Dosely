import { useTranslation } from 'react-i18next';

import type { Script } from '@/constants/theme';
import { languageInfo } from '@/i18n';

/**
 * The script of the chosen language, for text the user types (a text field can't know
 * its text in advance): Hindi and Bengali fields use Noto Sans so the letters never show
 * as boxes. Changes with the language.
 */
export function useLanguageScript(): Script {
  const { i18n } = useTranslation();
  return languageInfo(i18n.language).script;
}
