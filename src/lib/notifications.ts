import * as Notifications from 'expo-notifications';
// Named, not Notifications.X: eslint-plugin-import can't follow how these enums are built.
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Local notifications for the whole app, in one place: dose reminders and the water
 * reminder share the same handler, channels, permission and limit.
 *
 * - Each kind owns the notifications whose identifier starts with its prefix ("water-",
 *   "dose-") and replaces them all at once (see replaceScheduled), so changing a setting
 *   never leaves old reminders behind.
 * - iOS keeps at most 64 scheduled notifications per app, so all kinds together stay under
 *   MAX_SCHEDULED, and water leaves DOSE_RESERVE free for dose reminders.
 * - Do Not Disturb and Focus are respected: the channels never bypass it and no reminder
 *   is time-sensitive or critical, so the phone keeps them quiet while it is on.
 */

export type ReminderKind = 'dose' | 'water';

/** Expo's web build has no local notifications. */
export const notificationsSupported = Platform.OS === 'ios' || Platform.OS === 'android';

/** Below iOS's 64, with room to spare. */
export const MAX_SCHEDULED = 60;
/** Always left free for dose reminders, whatever water has scheduled. */
export const DOSE_RESERVE = 24;

/** Android channels, one per kind, so each can be muted on its own in the phone's settings. */
export const CHANNELS: Record<ReminderKind, string> = { dose: 'doses', water: 'water' };

/** The water reminder's category and its "Drank a glass" button. */
export const WATER_CATEGORY = 'water';
export const DRANK_ACTION = 'drank';

export type Reminder = {
  /** Unique within its kind, e.g. "2026-12-20-0800". */
  id: string;
  at: Date;
  title: string;
  body: string;
  data?: Record<string, string>;
  categoryIdentifier?: string;
};

let setup: Promise<void> | null = null;

/**
 * A short reason for a failed notification call. Native errors come with a long Java
 * trace ("Call to function ... has been rejected. → Caused by: ..."); the first line is enough.
 */
export function shortReason(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  const first = text.split(/\n|→|Caused by/)[0].trim();
  return first.length > 140 ? `${first.slice(0, 137)}…` : first;
}

/** Runs one setup step; a failure is logged and never stops the others or the reminders. */
async function tryStep(what: string, step: () => Promise<unknown>): Promise<void> {
  try {
    await step();
  } catch (e) {
    console.warn(`Notifications: could not ${what}. ${shortReason(e)}`);
  }
}

/**
 * Shows reminders even while the app is open, and creates the Android channels and the
 * water category. Safe to call often: it only runs once, and it never fails. If a channel
 * can't be created (expo-notifications can throw a NullPointerException while reading a
 * new channel back, e.g. in Expo Go), Android shows the reminders in Expo's default
 * channel instead, so they still arrive.
 */
export function setUpNotifications(): Promise<void> {
  if (!notificationsSupported) return Promise.resolve();
  if (!setup) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    setup = (async () => {
      if (Platform.OS === 'android') {
        // No `sound` key: leaving it out gives the phone's default sound. ('default' is
        // read as the name of a bundled sound file, which doesn't exist.)
        await tryStep('create the dose reminder channel', () =>
          Notifications.setNotificationChannelAsync(CHANNELS.dose, {
            name: 'Dose reminders',
            importance: AndroidImportance.HIGH,
          })
        );
        await tryStep('create the water reminder channel', () =>
          Notifications.setNotificationChannelAsync(CHANNELS.water, {
            name: 'Water reminders',
            description: 'A gentle reminder to drink a glass of water',
            importance: AndroidImportance.DEFAULT,
          })
        );
      }
      await tryStep('add the "Drank a glass" button', () =>
        Notifications.setNotificationCategoryAsync(WATER_CATEGORY, [
          {
            identifier: DRANK_ACTION,
            buttonTitle: 'Drank a glass',
            // Adds the glass without opening the app.
            options: { opensAppToForeground: false },
          },
        ])
      );
    })();
  }
  return setup;
}

/** True if Dosely may show notifications. */
export async function notificationsAllowed(): Promise<boolean> {
  if (!notificationsSupported) return false;
  const status = await Notifications.getPermissionsAsync();
  if (Platform.OS === 'ios') {
    const ios = status.ios?.status;
    return (
      ios === IosAuthorizationStatus.AUTHORIZED ||
      ios === IosAuthorizationStatus.PROVISIONAL ||
      ios === IosAuthorizationStatus.EPHEMERAL
    );
  }
  return status.granted;
}

/**
 * Asks for permission if it hasn't been answered yet. Returns whether notifications are
 * allowed. If the person said no before, the phone won't ask again (see openSettings in
 * the water screen).
 */
export async function askForNotifications(): Promise<boolean> {
  if (!notificationsSupported) return false;
  await setUpNotifications();
  if (await notificationsAllowed()) return true;
  const current = await Notifications.getPermissionsAsync();
  if (!current.canAskAgain) return false;
  await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return notificationsAllowed();
}

const prefix = (kind: ReminderKind) => `${kind}-`;

/**
 * Replaces all reminders of one kind with these (earliest first), keeping the total
 * under MAX_SCHEDULED. Water also leaves DOSE_RESERVE free for dose reminders. Returns
 * how many were scheduled.
 */
export async function replaceScheduled(kind: ReminderKind, reminders: Reminder[]): Promise<number> {
  if (!notificationsSupported) return 0;
  await setUpNotifications();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const mine = scheduled.filter((n) => n.identifier.startsWith(prefix(kind)));
  await Promise.all(mine.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (reminders.length === 0 || !(await notificationsAllowed())) return 0;

  const others = scheduled.length - mine.length;
  const reserve = kind === 'water' ? DOSE_RESERVE : 0;
  const room = Math.max(0, MAX_SCHEDULED - reserve - others);
  const now = Date.now();
  const upcoming = reminders.filter((r) => r.at.getTime() > now).slice(0, room);
  for (const reminder of upcoming) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${prefix(kind)}${reminder.id}`,
      content: {
        title: reminder.title,
        body: reminder.body,
        data: { kind, ...reminder.data },
        sound: 'default',
        ...(reminder.categoryIdentifier ? { categoryIdentifier: reminder.categoryIdentifier } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.at,
        channelId: CHANNELS[kind],
      },
    });
  }
  return upcoming.length;
}

/** Takes a delivered notification off the screen, e.g. after "Drank a glass". */
export function dismissNotification(identifier: string): void {
  if (!notificationsSupported) return;
  Notifications.dismissNotificationAsync(identifier).catch(() => {});
}
