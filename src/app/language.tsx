import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { LanguageList } from '@/components/language-list';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useChangeLanguage } from '@/data/language-sync';
import { currentLanguage, type LanguageCode } from '@/i18n';

/**
 * The very first screen, before the intro and Log in: "Choose your language", with every
 * language in its own name and the phone's language already chosen. This screen speaks
 * the language being picked, so the words change as you tap. Continue saves the choice
 * on this phone (and in the account once logged in); the root layout then moves on.
 */
export default function ChooseLanguageScreen() {
  const { i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();
  // Before a choice the app already shows the phone's language (see PreferencesProvider).
  const [selected, setSelected] = useState<LanguageCode>(() => currentLanguage());
  const t = i18n.getFixedT(selected);

  return (
    <Screen
      large
      title={t('language.title')}
      footer={
        <Button
          label={t('common.continue')}
          icon="check"
          onPress={() => changeLanguage(selected)}
        />
      }>
      <LanguageList label={t('language.title')} value={selected} onChange={setSelected} />
      <ThemedText type="small" themeColor="textSecondary">
        {t('language.changeLater')}
      </ThemedText>
    </Screen>
  );
}
