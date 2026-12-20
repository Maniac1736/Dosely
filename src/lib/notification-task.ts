import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { handleWaterResponse } from '@/data/water-sync';

import { notificationsSupported, setUpNotifications } from './notifications';

/**
 * Runs when a notification's button is tapped while the app is in the background or
 * closed. Expo only does this on Android. Imported first thing in the root layout, so the
 * task is defined before anything else, as expo-task-manager requires. On iOS, and while
 * the app is open, the response listener in WaterProvider handles the same taps; each one
 * is only counted once.
 *
 * Only local notifications: nothing here (or anywhere in Dosely) asks for a push token.
 *
 * Also sets up the notification handler, channels and categories at start-up, so
 * reminders show even while the app is open.
 */
export const NOTIFICATION_TASK = 'dosely-notification-action';

if (notificationsSupported) {
  setUpNotifications().catch((e) => console.warn('Could not set up notifications', e));
}

// Expo Go on Android has no background tasks (and its notification task module is tied to
// push notifications, which Expo Go no longer has), so the task is only set up in a
// development or store build.
if (Platform.OS === 'android' && !isRunningInExpoGo()) {
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(NOTIFICATION_TASK, async ({ data }) => {
    if (data && 'actionIdentifier' in data) {
      try {
        await handleWaterResponse(data);
      } catch (e) {
        console.warn('Could not add the glass from the notification', e);
      }
    }
  });
  Notifications.registerTaskAsync(NOTIFICATION_TASK).catch((e) =>
    console.warn('Could not register the notification task', e)
  );
}
