import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';

import { logNotificationReceived, logNotificationResponse, runtimeDescription } from '@/lib/notification-debug';
import { notificationsSupported, shortReason } from '@/lib/notifications';

import { handleDoseResponse, tappedDoseTarget, type TodayTarget } from './dose-reminders';
import { handleWaterResponse } from './water-sync';

/**
 * Every tap on a notification or one of its buttons comes through here: the water
 * reminder's "Drank a glass", a dose reminder's Taken, Snooze and Skip, and a tap on either
 * reminder itself, which opens Today on the dose or the water card. Nothing in a
 * notification carries a link (no url or dosely:// scheme): taps go only through here.
 *
 * The listener is added when the app's code first runs (see lib/notification-task, imported
 * first in the entry file, index.ts), not inside a screen or provider: those only mount once the
 * fonts and settings are loaded, and a response that arrives before then (iOS delivers
 * a button tap as soon as it starts the app for it) would have no listener. The response
 * that started the app is read then too. Each one is only counted once, however many
 * times it is seen (listener, last response, Android's background task).
 */

/**
 * - listener: while the app runs, in the foreground or background
 * - launch: the response that started the app (it was closed)
 * - task: Android's background task, with the app in the background or closed
 */
export type ResponseSource = 'listener' | 'launch' | 'task';

let targetListener: ((target: TodayTarget) => void) | null = null;
let pendingTarget: TodayTarget | null = null;

/**
 * What a tap on a reminder itself should open Today on: the dose, or the water card. One
 * that comes before the provider listens is kept and handed over when it does.
 */
export function onTodayTarget(listener: (target: TodayTarget) => void): () => void {
  targetListener = listener;
  if (pendingTarget) {
    listener(pendingTarget);
    pendingTarget = null;
  }
  return () => {
    if (targetListener === listener) targetListener = null;
  };
}

/** Taps that have opened Today already, so the start-up path and the handler open it once. */
const opened = new Set<string>();

const responseKey = (response: Notifications.NotificationResponse) =>
  `${response.notification.request.identifier}/${response.actionIdentifier}`;

function openTarget(target: TodayTarget, response: Notifications.NotificationResponse): void {
  const key = responseKey(response);
  if (opened.has(key)) return;
  opened.add(key);
  if (targetListener) targetListener(target);
  else pendingTarget = target;
}

let skippedListener: ((medicine: string) => void) | null = null;

/**
 * Called with the medicine's name when a reminder's Skip logs a dose as skipped while the
 * app is open, for the "Skipped Paracetamol" toast.
 */
export function onDoseSkipped(listener: (medicine: string) => void): () => void {
  skippedListener = listener;
  return () => {
    if (skippedListener === listener) skippedListener = null;
  };
}

function appStateFor(source: ResponseSource): string {
  if (source === 'launch') return 'launched from closed';
  if (source === 'task') return `background task (app ${AppState.currentState ?? 'closed'})`;
  return AppState.currentState ?? 'unknown';
}

/** Handles one response (water and dose), and logs what happened in development builds. */
export async function handleNotificationResponse(
  response: Notifications.NotificationResponse,
  source: ResponseSource
): Promise<void> {
  const appState = appStateFor(source);
  logNotificationReceived(response, appState, source);
  const results: string[] = [];
  try {
    const { target, outcome } = await handleWaterResponse(response, source === 'task');
    if (outcome) results.push(outcome);
    if (target) openTarget(target, response);
  } catch (e) {
    console.warn('Could not add the glass from the notification', e);
    results.push(`water error: ${shortReason(e)}`);
  }
  try {
    const { target, skipped, outcome } = await handleDoseResponse(response, source === 'task');
    if (outcome) results.push(outcome);
    if (target) openTarget(target, response);
    if (skipped && AppState.currentState === 'active') skippedListener?.(skipped);
  } catch (e) {
    console.warn('Could not handle the dose reminder', e);
    results.push(`dose error: ${shortReason(e)}`);
  }
  logNotificationResponse(response, appState, results.join('; ') || 'not a Dosely reminder: ignored');
}

let listening = false;

/** Adds the response listener and handles the response that started the app. Runs once. */
export function listenForNotificationResponses(): void {
  if (!notificationsSupported || listening) return;
  listening = true;
  if (__DEV__) console.log('[Notification debug] runtime:', runtimeDescription());
  Notifications.addNotificationResponseReceivedListener((response) => {
    void handleNotificationResponse(response, 'listener');
  });
  try {
    const last = Notifications.getLastNotificationResponse();
    if (last) {
      // A tap on a dose reminder that started the app: Today's target is that dose from the
      // very start, before the handler's checks (which wait on storage), so Today highlights
      // it and the in-app reminder starts with it rather than with the oldest dose.
      const target = tappedDoseTarget(last);
      if (target) openTarget(target, last);
      void handleNotificationResponse(last, 'launch');
      // Read once: a later start (or reload) doesn't open Today on it again.
      try {
        Notifications.clearLastNotificationResponse();
      } catch {
        // Older native module without it: the handler still counts the tap only once.
      }
    }
  } catch (e) {
    console.warn('Could not read the notification that opened the app', e);
  }
}
