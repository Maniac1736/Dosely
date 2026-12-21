import { Linking, StyleSheet } from "react-native";

import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { SettingsSection, SwitchRow } from "@/components/settings-parts";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useDoseReminders } from "@/data/dose-reminder-data";
import { usePreferences } from "@/data/preferences";
import {
  askForNotifications,
  notificationsSupported,
} from "@/lib/notifications";

/**
 * Dose reminders on this phone: on or off, and the follow-up 30 minutes later. Says so,
 * with a way to the phone's settings, when notifications are blocked.
 */
export default function RemindersScreen() {
  const { doseReminders: prefs, setDoseReminders } = usePreferences();
  const { permission, refreshPermission } = useDoseReminders();

  const ask = async () => {
    try {
      await askForNotifications();
    } catch (e) {
      console.warn("Could not ask for notifications", e);
    }
    refreshPermission();
  };

  const toggleReminders = (on: boolean) => {
    setDoseReminders({ enabled: on });
    if (on && permission === "undecided") void ask();
  };

  return (
    <Screen
      title="Reminders"
      back={{ label: "Settings", fallbackHref: "/settings" }}
    >
      <SettingsSection icon="bell" title="Dose reminders">
        {notificationsSupported ? (
          <>
            <SwitchRow
              label="Remind me when a dose is due"
              detail="For your own medicines with set times"
              value={prefs.enabled}
              onChange={toggleReminders}
            />
            <SwitchRow
              label="Follow up after 30 minutes"
              detail="Once, if a dose isn't marked by then"
              value={prefs.enabled && prefs.followUp}
              disabled={!prefs.enabled}
              onChange={(on) => setDoseReminders({ followUp: on })}
            />
            {permission === "denied" ? (
              <Card tone="warning" style={styles.blocked}>
                <ThemedText>
                  Notifications are off for Dosely, so reminders can&apos;t
                  show.
                </ThemedText>
                <Button
                  label="Open settings"
                  variant="secondary"
                  onPress={() => Linking.openSettings().catch(() => {})}
                />
              </Card>
            ) : permission === "undecided" && prefs.enabled ? (
              <Button
                label="Allow notifications"
                variant="secondary"
                onPress={ask}
              />
            ) : null}
            <ThemedText type="small" themeColor="textSecondary">
              Saved on this phone. Tap Taken, Snooze 15 min or Skip right on a
              reminder.
            </ThemedText>
          </>
        ) : (
          <ThemedText themeColor="textSecondary">
            Reminders work in the phone app.
          </ThemedText>
        )}
      </SettingsSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocked: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
});
