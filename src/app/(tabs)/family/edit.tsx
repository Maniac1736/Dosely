import { useTranslation } from 'react-i18next';

import { FamilySettings } from '@/components/family-settings';
import { Screen } from '@/components/screen';
import { SettingsSection } from '@/components/settings-parts';

/** Opened from the three dots on the Family tab: switch to another family or leave this one. */
export default function EditFamilyScreen() {
  const { t } = useTranslation();
  return (
    <Screen title={t('family.edit')} back={{ label: t('tabs.family'), fallbackHref: '/family' }}>
      <SettingsSection icon="family" title={t('tabs.family')}>
        <FamilySettings />
      </SettingsSection>
    </Screen>
  );
}
