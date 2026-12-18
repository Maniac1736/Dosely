import { Stack } from 'expo-router';

/** Stack inside the tab, so detail screens open on top and the tab bar stays. */
export default function TabStackLayout() {
  // Our Screen component draws its own large back button, so the native header is hidden.
  return <Stack screenOptions={{ headerShown: false }} />;
}
