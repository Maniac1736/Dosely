import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { handleDoseResponse } from '@/data/dose-reminders';
import { loadSavedLanguage } from '@/i18n';
import { handleWaterResponse } from '@/data/water-sync';

import { notificationsSupported, setUpNotifications } from './notifications';

/**
 * Runs when a notification's button is tapped while the app is in the background or
 * closed: "Drank a glass", and a dose reminder's Taken and Snooze. Expo only does this on
 * Android. Imported first thing in the root layout, so the task is defined before anything
 * else, as expo-task-manager requires. On iOS, and while the app is open, the response
 * listeners in WaterProvider and DoseRemindersProvider handle the same taps; each one is
 * only counted once. Taps that open the app (a reminder itself, or Skip) are left to them.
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
}

// Expo Go on Android has no background tasks (and its notification task module is tied to
// push notifications, which Expo Go no longer has), so the task is only set up in a
// development or store build.
if (Platform.OS === 'android' && !isRunningInExpoGo()) {
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(NOTIFICATION_TASK, async ({ data }) => {
    if (data && 'actionIdentifier' in data) {
      // With the app closed, nothing has read the saved language yet (a snoozed reminder
      // or follow-up is written now).
      await loadSavedLanguage();
      try {
        await handleWaterResponse(data);
      } catch (e) {
        console.warn('Could not add the glass from the notification', e);
      }
      try {
        await handleDoseResponse(data, true);
      } catch (e) {
        console.warn('Could not handle the dose reminder', e);
      }
    }
  });
  Notifications.registerTaskAsync(NOTIFICATION_TASK).catch((e) =>
    console.warn('Could not register the notification task', e)
  );
}
