import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';
import { Appearance, Platform } from 'react-native';

import type { TextSize } from '@/constants/theme';

export type ThemeMode = 'system' | 'light' | 'dark';

type Preferences = {
  /** False until the saved choices have been read from the device. */
  loaded: boolean;
  themeMode: ThemeMode;
  textSize: TextSize;
  /** True once the intro tutorial has been finished or skipped on this device. */
  introSeen: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  setTextSize: (size: TextSize) => void;
  setIntroSeen: (seen: boolean) => void;
};

/** Saved on this device only (AsyncStorage), not in the account. */
const KEYS = {
  themeMode: 'dosely.themeMode',
  textSize: 'dosely.textSize',
  introSeen: 'dosely.introSeen',
} as const;

const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];
const TEXT_SIZES: TextSize[] = ['normal', 'large', 'extraLarge'];

const PreferencesContext = createContext<Preferences | null>(null);

function save(key: string, value: string) {
  AsyncStorage.setItem(key, value).catch((e) => console.warn(`Could not save ${key}`, e));
}

/** Tells native parts (tab bar, status bar, system dialogs) which mode to use. */
function applyNativeColorScheme(mode: ThemeMode) {
  if (Platform.OS === 'web') return;
  Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
}

/** Device settings: theme, text size and whether the intro was seen. Changes apply instantly. */
export function PreferencesProvider({ children }: PropsWithChildren) {
  const [loaded, setLoaded] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [textSize, setTextSizeState] = useState<TextSize>('normal');
  const [introSeen, setIntroSeenState] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.multiGet([KEYS.themeMode, KEYS.textSize, KEYS.introSeen])
      .then((entries) => {
        if (cancelled) return;
        const values = Object.fromEntries(entries);
        const mode = THEME_MODES.find((m) => m === values[KEYS.themeMode]) ?? 'system';
        setThemeModeState(mode);
        applyNativeColorScheme(mode);
        setTextSizeState(TEXT_SIZES.find((t) => t === values[KEYS.textSize]) ?? 'normal');
        setIntroSeenState(values[KEYS.introSeen] === 'true');
      })
      .catch((e) => console.warn('Could not read saved settings', e))
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    applyNativeColorScheme(mode);
    save(KEYS.themeMode, mode);
  };

  const setTextSize = (size: TextSize) => {
    setTextSizeState(size);
    save(KEYS.textSize, size);
  };

  const setIntroSeen = (seen: boolean) => {
    setIntroSeenState(seen);
    save(KEYS.introSeen, String(seen));
  };

  return (
    <PreferencesContext
      value={{
        loaded,
        themeMode,
        textSize,
        introSeen,
        setThemeMode,
        setTextSize,
        setIntroSeen,
      }}>
      {children}
    </PreferencesContext>
  );
}

export function usePreferences(): Preferences {
  const preferences = use(PreferencesContext);
  if (!preferences) {
    throw new Error('usePreferences must be used inside <PreferencesProvider>');
  }
  return preferences;
}
