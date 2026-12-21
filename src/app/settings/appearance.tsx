import { ChoiceButtons } from "@/components/choice-buttons";
import { Screen } from "@/components/screen";
import { SettingsSection } from "@/components/settings-parts";
import { ThemedText } from "@/components/themed-text";
import { usePreferences } from "@/data/preferences";
import { TEXT_SIZE_OPTIONS, THEME_OPTIONS } from "@/data/settings-options";

/** Colours (system, light or dark) and the size of all text. Saved on this device. */
export default function AppearanceScreen() {
  const preferences = usePreferences();

  return (
    <Screen
      title="Text size and theme"
      back={{ label: "Settings", fallbackHref: "/settings" }}
    >
      <SettingsSection icon="palette" title="Theme">
        <ChoiceButtons
          label="Colours"
          options={THEME_OPTIONS}
          value={preferences.themeMode}
          onChange={preferences.setThemeMode}
        />
        <ThemedText type="small" themeColor="textSecondary">
          System follows your phone&apos;s light or dark setting. Saved on this
          device.
        </ThemedText>
      </SettingsSection>

      <SettingsSection icon="textSize" title="Text size">
        <ChoiceButtons
          label="Size of all text"
          options={TEXT_SIZE_OPTIONS}
          value={preferences.textSize}
          onChange={preferences.setTextSize}
        />
        <ThemedText>This is how text will look across Dosely.</ThemedText>
      </SettingsSection>
    </Screen>
  );
}
