import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/**
 * Development builds only: "Quick test timings" in Settings > Testing. Snooze, the
 * follow-up and "missed" come after a few minutes instead of 15 to 30, so reminders can be
 * tested without long waits. Saved on the phone, so it stays on across reloads.
 */
const KEY = 'dosely.dev.quickTimings';

export const QUICK_SNOOZE_MINUTES = 2;
export const QUICK_FOLLOW_UP_MINUTES = 3;
export const QUICK_GRACE_MINUTES = 3;

let on = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Resolves once the saved choice is read. Await it before scheduling reminders. */
export const quickTimingsReady: Promise<void> = __DEV__
  ? AsyncStorage.getItem(KEY)
      .then((value) => {
        on = value === '1';
        if (on) notify();
      })
      .catch(() => {})
  : Promise.resolve();

export function quickTimingsOn(): boolean {
  return __DEV__ && on;
}

export async function setQuickTimings(value: boolean): Promise<void> {
  if (!__DEV__ || value === on) return;
  on = value;
  notify();
  await AsyncStorage.setItem(KEY, value ? '1' : '0').catch(() => {});
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useQuickTimings(): boolean {
  return useSyncExternalStore(subscribe, quickTimingsOn, quickTimingsOn);
}
