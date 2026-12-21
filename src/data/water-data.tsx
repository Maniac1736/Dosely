import * as Notifications from 'expo-notifications';
import { onSnapshot } from 'firebase/firestore';
import {
  createContext,
  use,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useNow } from '@/hooks/use-now';
import i18n from '@/i18n';
import { notificationsSupported, replaceScheduled } from '@/lib/notifications';

import { dataErrorMessage } from './firebase-errors';
import { DEFAULT_WATER, waterDay, type WaterSettings } from './water';
import {
  addGlass,
  handleWaterResponse,
  removeGlass,
  saveWaterSettings,
  scheduleWaterReminders,
  toWaterSettings,
  waterDayRef,
  waterSettingsRef,
} from './water-sync';
import { useSession } from './session';

type Water = {
  /** False until the settings have loaded. */
  loaded: boolean;
  settings: WaterSettings;
  /** The day glasses count towards right now (see waterDay). */
  day: string;
  glasses: number;
  error: string | null;
  addGlass: () => Promise<void>;
  undoGlass: () => Promise<void>;
  saveSettings: (settings: WaterSettings) => Promise<void>;
};

const WaterContext = createContext<Water | null>(null);

type Loaded<T> = { key: string; value: T; error: string | null };

/**
 * The signed-in user's water settings and today's glasses, live, and their reminders kept
 * in step: rescheduled whenever the settings or the count change and when the app comes
 * back, so the rest of the day goes quiet once the goal is reached. Also handles "Drank a
 * glass" tapped while the app is open (see lib/notification-task for when it is closed).
 */
export function WaterProvider({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const { status, user } = useSession();
  const uid = status === 'ready' ? (user?.uid ?? null) : null;
  const now = useNow();

  const [settingsSnap, setSettingsSnap] = useState<Loaded<WaterSettings> | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      waterSettingsRef(uid),
      (snap) => setSettingsSnap({ key: uid, value: toWaterSettings(snap.data()), error: null }),
      (e) => setSettingsSnap({ key: uid, value: DEFAULT_WATER, error: dataErrorMessage(e) })
    );
  }, [uid]);
  const loaded = uid !== null && settingsSnap?.key === uid;
  const settings = loaded ? settingsSnap.value : DEFAULT_WATER;

  const day = waterDay(settings, new Date(now));
  const dayKey = uid ? `${uid}/${day}` : null;
  const [daySnap, setDaySnap] = useState<Loaded<number> | null>(null);
  useEffect(() => {
    if (!uid || !dayKey) return;
    return onSnapshot(
      waterDayRef(uid, dayKey.split('/')[1]),
      (snap) => {
        const glasses = snap.data()?.glasses;
        setDaySnap({ key: dayKey, value: typeof glasses === 'number' ? glasses : 0, error: null });
      },
      (e) => setDaySnap({ key: dayKey, value: 0, error: dataErrorMessage(e) })
    );
  }, [uid, dayKey]);
  const dayLoaded = dayKey !== null && daySnap?.key === dayKey;
  const glasses = dayLoaded ? daySnap.value : 0;

  // Keep the reminders in step with the settings and the count, and top them up whenever
  // the app comes back (only so many can be scheduled ahead).
  const [foregrounds, setForegrounds] = useState(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setForegrounds((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);
  const settingsKey = JSON.stringify(settings);
  useEffect(() => {
    if (!notificationsSupported) return;
    if (status === 'signedOut') {
      replaceScheduled('water', []).catch(() => {});
      return;
    }
    if (!loaded || !dayLoaded) return;
    scheduleWaterReminders(JSON.parse(settingsKey) as WaterSettings, { [day]: glasses }).catch((e) =>
      console.warn('Could not schedule water reminders', e)
    );
    // `t` changes with the language: the reminders are written again in the new one.
  }, [t, status, loaded, dayLoaded, settingsKey, day, glasses, foregrounds]);

  // "Drank a glass" while the app is running, and one tapped just before it opened.
  useEffect(() => {
    if (!notificationsSupported) return;
    const handle = (response: Notifications.NotificationResponse) =>
      handleWaterResponse(response).catch((e) => console.warn('Could not add the glass', e));
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    Notifications.getLastNotificationResponseAsync()
      .then((response) => (response ? handle(response) : undefined))
      .catch(() => {});
    return () => subscription.remove();
  }, []);

  const requireUid = () => {
    if (!uid) throw new Error(i18n.t('errors.needLogin'));
    return uid;
  };

  const value: Water = {
    loaded,
    settings,
    day,
    glasses,
    error: (loaded ? settingsSnap.error : null) ?? (dayLoaded ? daySnap.error : null),
    addGlass: () => addGlass(requireUid(), day),
    undoGlass: () => removeGlass(requireUid(), day, glasses),
    saveSettings: (next) => saveWaterSettings(requireUid(), next),
  };

  return <WaterContext value={value}>{children}</WaterContext>;
}

export function useWater(): Water {
  const water = use(WaterContext);
  if (!water) throw new Error('useWater must be used inside <WaterProvider>');
  return water;
}
