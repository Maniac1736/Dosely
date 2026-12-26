import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { handleNotificationResponse, listenForNotificationResponses } from '@/data/notification-responses';
import { loadSavedLanguage } from '@/i18n';

import { inExpoGo, notificationsSupported, setUpNotifications } from './notifications';

/**
 * Runs when a notification's button is tapped while the app is in the background or
 * closed: "Drank a glass", and a dose reminder's Taken, Snooze and Skip. Expo only does this on
 * Android. Imported first thing in the entry file (index.ts), so the task is defined in
 * module scope before anything else, as expo-task-manager requires: with the app closed,
 * Android runs only the entry file, never the root layout. On iOS, and while the app runs, the response
 * listener added here (see data/notification-responses) handles the same taps; each one
 * is only counted once. A tap on the reminder itself opens the app and is left to it.
 *
 * Only local notifications: nothing here (or anywhere in Dosely) asks for a push token.
 *
 * Also sets up the notification handler, channels and categories at start-up, so
 * reminders show even while the app is open.
 */
export const NOTIFICATION_TASK = 'dosely-notification-action';

if (notificationsSupported) {
  // The buttons and channel names are in the saved language.
  loadSavedLanguage()
    .then(setUpNotifications)
    .catch((e) => console.warn('Could not set up notifications', e));
  // Before any screen mounts, so no tap goes unheard (see data/notification-responses).
  listenForNotificationResponses();
}

/**
 * The task gets the response as Android sent it, not as a listener does: a local
 * notification's data is in `content.dataString` (JSON) and `content.data` is missing, so
 * read as it was, nothing in it matched and every Taken and Snooze was dropped. This parses
 * it the way expo-notifications does for its listeners.
 */
function toResponse(payload: Notifications.NotificationResponse): Notifications.NotificationResponse {
  const request = payload.notification?.request;
  const content = request?.content as (Notifications.NotificationContent & { dataString?: unknown }) | undefined;
  if (!request || !content || content.data != null || typeof content.dataString !== 'string') return payload;
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(content.dataString) as Record<string, unknown>;
  } catch {
    // Left empty: the handlers then ignore it, and the debug list shows the data missing.
  }
  return {
    ...payload,
    notification: { ...payload.notification, request: { ...request, content: { ...content, data } } },
  };
}

// Expo Go on Android has no background tasks (and its notification task module is tied to
// push notifications, which Expo Go no longer has), so the task is only set up outside
// Expo Go: in a development, preview or store build.
if (Platform.OS === 'android' && !inExpoGo) {
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(NOTIFICATION_TASK, async ({ data }) => {
    if (data && 'actionIdentifier' in data) {
      // With the app closed, nothing has read the saved language yet (a snoozed reminder
      // or follow-up is written now).
      await loadSavedLanguage();
      await handleNotificationResponse(toResponse(data), 'task');
    }
  });
  Notifications.registerTaskAsync(NOTIFICATION_TASK).catch((e) =>
    console.warn('Could not register the notification task', e)
  );
}
