import { Stack } from 'expo-router';

/** Settings and the pages it opens: reminders and missed doses, text size and theme, testing. */
export default function SettingsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
