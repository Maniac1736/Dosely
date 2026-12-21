import { useTranslation } from 'react-i18next';

import { LanguageList } from '@/components/language-list';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useChangeLanguage } from '@/data/language-sync';
import { currentLanguage } from '@/i18n';

/**
 * Settings → Language: the same list as "Choose your language". A tap switches every text
 * straight away, rewrites the reminders already set in the new language and saves the
 * choice on this phone and in the account.
 */
export default function LanguageSettingsScreen() {
  const { t } = useTranslation();
  const changeLanguage = useChangeLanguage();

  return (
    <Screen
      title={t('personalise.language')}
      back={{ label: t('settings.title'), fallbackHref: '/settings' }}>
      <LanguageList
        label={t('personalise.language')}
        value={currentLanguage()}
        onChange={changeLanguage}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {t('language.notTranslated')}
      </ThemedText>
    </Screen>
  );
}
