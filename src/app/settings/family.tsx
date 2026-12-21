import { FamilySettings } from "@/components/family-settings";
import { Screen } from "@/components/screen";
import { SettingsSection } from "@/components/settings-parts";

/** Switch to another family or leave this one. */
export default function EditFamilyScreen() {
  return (
    <Screen
      title="Edit family"
      back={{ label: "Settings", fallbackHref: "/settings" }}
    >
      <SettingsSection icon="family" title="Family">
        <FamilySettings />
      </SettingsSection>
    </Screen>
  );
}
