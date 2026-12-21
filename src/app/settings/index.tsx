import Constants from "expo-constants";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";

import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CurrentFamily } from "@/components/family-settings";
import { FormError } from "@/components/form-error";
import { Screen } from "@/components/screen";
import {
  SectionIconButton,
  SettingsLink,
  SettingsSection,
} from "@/components/settings-parts";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useCurrentUser } from "@/data/current-user";
import { useDoseReminders } from "@/data/dose-reminder-data";
import { dataErrorMessage } from "@/data/firebase-errors";
import { usePreferences } from "@/data/preferences";
import { useSession } from "@/data/session";
import { appearanceSummary } from "@/data/settings-options";
import { notificationsSupported } from "@/lib/notifications";

/**
 * The family you're in (three dots to edit it), then a card for each group of settings
 * that opens its own page, the intro, and your account with Log out. Testing tools show in
 * development builds only.
 */
export default function SettingsScreen() {
  const me = useCurrentUser();
  const { family, signOut } = useSession();
  const preferences = usePreferences();
  const { permission } = useDoseReminders();

  const openingIntro = useRef(false);

  const [confirmingLogOut, setConfirmingLogOut] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logOutError, setLogOutError] = useState<string | null>(null);

  // The intro route only exists while "seen" is false, so open it once that has applied.
  // Finishing it sets "seen" again, which removes the route and comes back here.
  useEffect(() => {
    if (openingIntro.current && !preferences.introSeen) {
      openingIntro.current = false;
      router.push("/intro");
    }
  }, [preferences.introSeen]);

  const showIntro = () => {
    // Already unseen (e.g. logged in before the intro existed): the route is there now.
    if (!preferences.introSeen) {
      router.push("/intro");
      return;
    }
    openingIntro.current = true;
    preferences.setIntroSeen(false);
  };

  const logOut = async () => {
    setLogOutError(null);
    setLoggingOut(true);
    try {
      // The root layout then shows the Log in screen.
      await signOut();
    } catch (e) {
      setLogOutError(dataErrorMessage(e));
      setLoggingOut(false);
    }
  };

  const reminders = preferences.doseReminders;
  const remindersDetail = !notificationsSupported
    ? "Work in the phone app"
    : !reminders.enabled
      ? "Off"
      : permission === "denied"
        ? "Notifications are off on this phone"
        : reminders.followUp
          ? "On, with a follow-up after 30 min"
          : "On";

  const version = Constants.expoConfig?.version;

  return (
    <Screen
      title="Settings"
      back={{ label: "Profile", fallbackHref: "/profile" }}
    >
      {family ? (
        <SettingsSection
          icon="family"
          title="Family"
          action={
            <SectionIconButton
              icon="more"
              accessibilityLabel="Edit family"
              accessibilityHint="Switch to another family or leave this one"
              onPress={() => router.push("/settings/family")}
            />
          }
        >
          <CurrentFamily
            name={family.name || "Your family"}
            memberCount={family.memberUids.length}
          />
        </SettingsSection>
      ) : null}

      <SettingsLink
        icon="bell"
        title="Reminders"
        detail={remindersDetail}
        accessibilityHint="Dose reminders and the follow-up"
        onPress={() => router.push("/settings/reminders")}
      />

      <SettingsLink
        icon="palette"
        title="Text size and theme"
        detail={appearanceSummary(preferences.themeMode, preferences.textSize)}
        accessibilityHint="Light or dark colours and the size of all text"
        onPress={() => router.push("/settings/appearance")}
      />

      <SettingsLink
        icon="timer"
        title="Missed-dose grace period"
        detail={`${me.graceMinutes} min before a dose turns red`}
        accessibilityHint="How long to wait before a dose counts as missed"
        onPress={() => router.push("/settings/grace")}
      />

      <SettingsLink
        icon="today"
        title="Show intro again"
        detail="The four welcome screens"
        onPress={showIntro}
      />

      {__DEV__ ? (
        <SettingsLink
          icon="settings"
          title="Testing"
          detail="Test reminder and time-of-day preview. Development builds only."
          onPress={() => router.push("/settings/testing")}
        />
      ) : null}

      <SettingsSection icon="profile" title="Account">
        <ThemedText themeColor="textSecondary">
          Logged in as {me.email}
        </ThemedText>
        {confirmingLogOut ? (
          <ConfirmDialog
            question="Log out of Dosely on this device?"
            confirmLabel="Yes, log out"
            tone="danger"
            loading={loggingOut}
            error={logOutError}
            onConfirm={logOut}
            onCancel={() => setConfirmingLogOut(false)}
          />
        ) : (
          <Button
            label="Log out"
            variant="danger"
            onPress={() => setConfirmingLogOut(true)}
          />
        )}
        <FormError message={logOutError} />
      </SettingsSection>

      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.version}
      >
        {version ? `Dosely version ${version}` : "Dosely"}
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  version: {
    textAlign: "center",
    paddingVertical: Spacing.two,
  },
});
