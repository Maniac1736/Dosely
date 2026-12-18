import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StyleSheet, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SessionOverlay } from '@/components/session-overlay';
import { Colors } from '@/constants/theme';
import { FamilyDataProvider } from '@/data/family-data';
import { SessionProvider, useSession } from '@/data/session';

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme];

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.tint,
          background: colors.background,
          card: colors.backgroundElement,
          text: colors.text,
          border: colors.border,
        },
      }}>
      <GestureHandlerRootView style={styles.root}>
        <SessionProvider>
          <FamilyDataProvider>
            <RootNavigator />
            <SessionOverlay />
          </FamilyDataProvider>
        </SessionProvider>
      </GestureHandlerRootView>
    </ThemeProvider>
  );
}

/**
 * Shows only the screens that fit the login state (protected routes):
 * logged out → Log in / Sign up; logged in without a family → Create or Join;
 * logged in with a family → the tabs. While loading, the overlay covers everything.
 */
function RootNavigator() {
  const { user, profile, status } = useSession();
  const loggedIn = user !== null;
  const inFamily = loggedIn && Boolean(profile?.familyId) && status !== 'needsFamily';

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={inFamily}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="prescription-new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="medicine-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="profile-edit" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={loggedIn && !inFamily}>
        <Stack.Screen name="family-setup" />
      </Stack.Protected>
      <Stack.Protected guard={!loggedIn}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
