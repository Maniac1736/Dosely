import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import type * as Notifications from 'expo-notifications';

/**
 * Development builds only: a log of every notification response (a tap on a reminder or
 * one of its buttons) and what handling it did, shown in Settings → Notification debug
 * and written to the console. Kept on the device, so a tap handled with the app closed
 * (Android's background task) shows up once the app opens. Nothing is kept in a store build.
 */

export type NotificationDebugEntry = {
  /** When the response was handled, in ms. */
  at: number;
  actionIdentifier: string;
  notificationId: string;
  categoryIdentifier: string | null;
  /** The notification's data, as JSON. */
  data: string;
  /** "active", "background", "launched from closed" or "background task". */
  appState: string;
  /** What handling it did: the dose logged, snoozed, ignored, or the error. */
  result: string;
};

const KEY = 'dosely.dev.notificationDebug';
const MAX_ENTRIES = 30;

/** Where the app runs: Expo Go can't run Dosely's background task on Android. */
export function runtimeDescription(): string {
  return [
    `Expo Go: ${isRunningInExpoGo() ? 'yes' : 'no'}`,
    `executionEnvironment: ${Constants.executionEnvironment}`,
    `appOwnership: ${Constants.appOwnership ?? 'null'}`,
  ].join(' · ');
}

const listeners = new Set<() => void>();
let writes: Promise<void> = Promise.resolve();

export async function readNotificationDebug(): Promise<NotificationDebugEntry[]> {
  try {
    const value: unknown = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    return Array.isArray(value) ? (value as NotificationDebugEntry[]) : [];
  } catch {
    return [];
  }
}

/** Calls back whenever an entry is added or the list is cleared (in this run of the app). */
export function onNotificationDebugChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function inTurn(write: () => Promise<void>): void {
  writes = writes
    .then(write)
    .catch(() => {})
    .then(() => listeners.forEach((l) => l()));
}

/**
 * Logs a response the moment it arrives, before any handling: the entry above is only
 * written once handling ends, which can wait on the network (Taken reads Firestore).
 */
export function logNotificationReceived(
  response: Notifications.NotificationResponse,
  appState: string,
  source: string
): void {
  if (!__DEV__) return;
  const { request } = response.notification;
  console.log(
    '[Notification debug] received',
    JSON.stringify({
      actionIdentifier: response.actionIdentifier,
      notificationId: request.identifier,
      data: request.content.data ?? null,
      appState,
      source,
    })
  );
}

export function logNotificationResponse(
  response: Notifications.NotificationResponse,
  appState: string,
  result: string
): void {
  if (!__DEV__) return;
  const { request } = response.notification;
  let data: string;
  try {
    data = JSON.stringify(request.content.data ?? null);
  } catch {
    data = String(request.content.data);
  }
  const entry: NotificationDebugEntry = {
    at: Date.now(),
    actionIdentifier: response.actionIdentifier,
    notificationId: request.identifier,
    categoryIdentifier: request.content.categoryIdentifier ?? null,
    data,
    appState,
    result,
  };
  console.log('[Notification debug]', JSON.stringify(entry));
  inTurn(async () => {
    const list = await readNotificationDebug();
    await AsyncStorage.setItem(KEY, JSON.stringify([entry, ...list].slice(0, MAX_ENTRIES)));
  });
}

export function clearNotificationDebug(): void {
  inTurn(() => AsyncStorage.removeItem(KEY));
}
