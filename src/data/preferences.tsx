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
  /** Medicines whose "add to flagged medicines?" suggestion was answered "Not now". */
  dismissedFlagSuggestions: string[];
  setThemeMode: (mode: ThemeMode) => void;
  setTextSize: (size: TextSize) => void;
  setIntroSeen: (seen: boolean) => void;
  dismissFlagSuggestion: (medicineId: string) => void;
};

/** Saved on this device only (AsyncStorage), not in the account. */
const KEYS = {
  themeMode: 'dosely.themeMode',
  textSize: 'dosely.textSize',
  introSeen: 'dosely.introSeen',
  dismissedFlagSuggestions: 'dosely.dismissedFlagSuggestions',
} as const;

/** A saved JSON list of strings, or an empty list if it is missing or not valid. */
function parseStringList(text: string | null | undefined): string[] {
  try {
    const value: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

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

/**
 * Device settings: theme, text size, whether the intro was seen, and dismissed suggestions.
 * Changes apply instantly.
 */
export function PreferencesProvider({ children }: PropsWithChildren) {
  const [loaded, setLoaded] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [textSize, setTextSizeState] = useState<TextSize>('normal');
  const [introSeen, setIntroSeenState] = useState(false);
  const [dismissedFlagSuggestions, setDismissed] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.multiGet([
      KEYS.themeMode,
      KEYS.textSize,
      KEYS.introSeen,
      KEYS.dismissedFlagSuggestions,
    ])
      .then((entries) => {
        if (cancelled) return;
        const values = Object.fromEntries(entries);
        const mode = THEME_MODES.find((m) => m === values[KEYS.themeMode]) ?? 'system';
        setThemeModeState(mode);
        applyNativeColorScheme(mode);
        setTextSizeState(TEXT_SIZES.find((t) => t === values[KEYS.textSize]) ?? 'normal');
        setIntroSeenState(values[KEYS.introSeen] === 'true');
        setDismissed(parseStringList(values[KEYS.dismissedFlagSuggestions]));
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

  const dismissFlagSuggestion = (medicineId: string) => {
    if (dismissedFlagSuggestions.includes(medicineId)) return;
    const next = [...dismissedFlagSuggestions, medicineId];
    setDismissed(next);
    save(KEYS.dismissedFlagSuggestions, JSON.stringify(next));
  };

  return (
    <PreferencesContext
      value={{
        loaded,
        themeMode,
        textSize,
        introSeen,
        dismissedFlagSuggestions,
        setThemeMode,
        setTextSize,
        setIntroSeen,
        dismissFlagSuggestion,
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
