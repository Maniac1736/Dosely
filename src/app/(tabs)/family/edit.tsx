import { FamilySettings } from '@/components/family-settings';
import { Screen } from '@/components/screen';
import { SettingsSection } from '@/components/settings-parts';

/** Opened from the three dots on the Family tab: switch to another family or leave this one. */
export default function EditFamilyScreen() {
  return (
    <Screen title="Edit family" back={{ label: 'Family', fallbackHref: '/family' }}>
      <SettingsSection icon="family" title="Family">
        <FamilySettings />
      </SettingsSection>
    </Screen>
  );
}
