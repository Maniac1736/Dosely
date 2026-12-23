// First, so the notification task is defined before anything else (see the file).
import '@/lib/notification-task';

import {
  NotoSansBengali_600SemiBold,
  NotoSansBengali_700Bold,
  NotoSansBengali_800ExtraBold,
  NotoSansBengali_900Black,
} from '@expo-google-fonts/noto-sans-bengali';
import {
  NotoSansDevanagari_600SemiBold,
  NotoSansDevanagari_700Bold,
  NotoSansDevanagari_800ExtraBold,
  NotoSansDevanagari_900Black,
} from '@expo-google-fonts/noto-sans-devanagari';
import {
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DoseReminderPopup } from '@/components/dose-reminder-popup';
import { SessionOverlay } from '@/components/session-overlay';
import { ToastProvider } from '@/components/toast';
import { Colors } from '@/constants/theme';
import { DoseRemindersProvider } from '@/data/dose-reminder-data';
import { FamilyDataProvider } from '@/data/family-data';
import { LanguageSync } from '@/data/language-sync';
import { WaterProvider } from '@/data/water-data';
import { PreferencesProvider, usePreferences } from '@/data/preferences';
import { SessionProvider, useSession } from '@/data/session';
import { useResolvedScheme } from '@/hooks/use-theme';

// Keep the splash screen up until the fonts and the saved settings (the language among
// them) are ready, so text never jumps or shows in the wrong language.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Nunito, and Noto Sans for Hindi and Bengali, in four weights each (see FontFamilies
  // and ScriptFonts in constants/theme).
  const [fontsLoaded, fontError] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
    NotoSansDevanagari_600SemiBold,
    NotoSansDevanagari_700Bold,
    NotoSansDevanagari_800ExtraBold,
    NotoSansDevanagari_900Black,
    NotoSansBengali_600SemiBold,
    NotoSansBengali_700Bold,
    NotoSansBengali_800ExtraBold,
    NotoSansBengali_900Black,
  });
  const fontsReady = fontsLoaded || fontError !== null;

  // If a font fails to load, the app still opens with the system font.
  if (!fontsReady) return null;

  return (
    <PreferencesProvider>
      <ThemedRoot />
    </PreferencesProvider>
  );
}

/** Applies the chosen Light / Dark / System mode to navigation and the status bar. */
function ThemedRoot() {
  const { loaded } = usePreferences();
  const scheme = useResolvedScheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme];

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.backgroundElement,
          text: colors.text,
          border: colors.border,
        },
      }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <GestureHandlerRootView style={styles.root}>
        <SessionProvider>
          <LanguageSync />
          <FamilyDataProvider>
            <WaterProvider>
              <DoseRemindersProvider>
                <ToastProvider>
                  <RootNavigator />
                  <DoseReminderPopup />
                  <SessionOverlay />
                </ToastProvider>
              </DoseRemindersProvider>
            </WaterProvider>
          </FamilyDataProvider>
        </SessionProvider>
      </GestureHandlerRootView>
    </ThemeProvider>
  );
}

/**
 * Shows only the screens that fit the login state (protected routes):
 * first launch → Choose your language, then the intro; logged out → Log in / Sign up;
 * logged in without a family →
 * Create or Join; logged in with a family → the tabs. While loading, the overlay covers
 * everything.
 */
function RootNavigator() {
  const { user, profile, status } = useSession();
  const preferences = usePreferences();
  const loggedIn = user !== null;
  const inFamily = loggedIn && Boolean(profile?.familyId) && status !== 'needsFamily';
  // The intro is listed before Log in, so it comes first until it has been seen. It stays
  // available while "seen" is false, so Settings can open it again.
  const showIntro = preferences.loaded && !preferences.introSeen;
  // Before anything else, until a language is chosen on this phone. Not when the account
  // already has one: that one is used (see LanguageSync), and not while it is loading.
  const needLanguage =
    preferences.loaded &&
    preferences.language === null &&
    !(loggedIn && (status === 'loading' || profile?.language));

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={needLanguage}>
        <Stack.Screen name="language" />
      </Stack.Protected>
      <Stack.Protected guard={inFamily && !needLanguage}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="prescription-new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="prescription-edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="medicine-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="profile-edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="episode/[episodeId]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="water" options={{ presentation: 'modal' }} />
        <Stack.Screen name="reminders-intro" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={loggedIn && !inFamily && !needLanguage}>
        <Stack.Screen name="family-setup" />
      </Stack.Protected>
      <Stack.Protected guard={showIntro && !needLanguage}>
        <Stack.Screen name="intro" />
      </Stack.Protected>
      <Stack.Protected guard={!loggedIn && !showIntro && !needLanguage}>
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
