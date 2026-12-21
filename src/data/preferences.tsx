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
  /** Dose reminders on this device (see data/dose-reminders). On unless turned off. */
  doseReminders: ReminderPrefs;
  setThemeMode: (mode: ThemeMode) => void;
  setTextSize: (size: TextSize) => void;
  setIntroSeen: (seen: boolean) => void;
  dismissFlagSuggestion: (medicineId: string) => void;
  setDoseReminders: (changes: Partial<ReminderPrefs>) => void;
};

/**
 * - enabled: a reminder when each dose is due
 * - followUp: one more 30 minutes later if the dose isn't marked
 * - asked: the "Dosely will remind you" screen was shown, so it isn't shown again
 */
export type ReminderPrefs = { enabled: boolean; followUp: boolean; asked: boolean };

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = { enabled: true, followUp: true, asked: false };

/** Saved on this device only (AsyncStorage), not in the account. */
const KEYS = {
  themeMode: 'dosely.themeMode',
  textSize: 'dosely.textSize',
  introSeen: 'dosely.introSeen',
  dismissedFlagSuggestions: 'dosely.dismissedFlagSuggestions',
  doseReminders: 'dosely.doseReminders',
} as const;

function parseReminderPrefs(text: string | null | undefined): ReminderPrefs {
  try {
    const value: unknown = JSON.parse(text ?? '{}');
    const saved = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
    const flag = (key: keyof ReminderPrefs) =>
      typeof saved[key] === 'boolean' ? saved[key] : DEFAULT_REMINDER_PREFS[key];
    return { enabled: flag('enabled'), followUp: flag('followUp'), asked: flag('asked') };
  } catch {
    return DEFAULT_REMINDER_PREFS;
  }
}

/** The saved reminder settings, outside React (e.g. for a notification button with the app closed). */
export async function readReminderPrefs(): Promise<ReminderPrefs> {
  try {
    return parseReminderPrefs(await AsyncStorage.getItem(KEYS.doseReminders));
  } catch {
    return DEFAULT_REMINDER_PREFS;
  }
}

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
 * Device settings: theme, text size, whether the intro was seen, dismissed suggestions and
 * dose reminders.
 * Changes apply instantly.
 */
export function PreferencesProvider({ children }: PropsWithChildren) {
  const [loaded, setLoaded] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [textSize, setTextSizeState] = useState<TextSize>('normal');
  const [introSeen, setIntroSeenState] = useState(false);
  const [dismissedFlagSuggestions, setDismissed] = useState<string[]>([]);
  const [doseReminders, setDoseRemindersState] = useState<ReminderPrefs>(DEFAULT_REMINDER_PREFS);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.multiGet([
      KEYS.themeMode,
      KEYS.textSize,
      KEYS.introSeen,
      KEYS.dismissedFlagSuggestions,
      KEYS.doseReminders,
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
        setDoseRemindersState(parseReminderPrefs(values[KEYS.doseReminders]));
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

  const setDoseReminders = (changes: Partial<ReminderPrefs>) => {
    setDoseRemindersState((current) => {
      const next = { ...current, ...changes };
      save(KEYS.doseReminders, JSON.stringify(next));
      return next;
    });
  };

  return (
    <PreferencesContext
      value={{
        loaded,
        themeMode,
        textSize,
        introSeen,
        dismissedFlagSuggestions,
        doseReminders,
        setThemeMode,
        setTextSize,
        setIntroSeen,
        dismissFlagSuggestion,
        setDoseReminders,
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
