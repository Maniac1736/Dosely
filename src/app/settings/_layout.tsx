import { Stack } from "expo-router";

/** Settings and the pages it opens: family, reminders, text size and theme, grace period. */
export default function SettingsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
