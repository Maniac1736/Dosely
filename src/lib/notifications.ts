import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
// Named, not Notifications.X: eslint-plugin-import can't follow how these enums are built.
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import i18n from '@/i18n';

/**
 * Local notifications for the whole app, in one place: dose reminders and the water
 * reminder share the same handler, channels, permission and limit.
 *
 * - Each kind owns the notifications whose identifier starts with its prefix ("water-",
 *   "dose-") and replaces them all at once (see replaceScheduled), so changing a setting
 *   never leaves old reminders behind.
 * - iOS keeps at most 64 scheduled notifications per app, so all kinds together stay under
 *   MAX_SCHEDULED. Doses take up to DOSE_SHARE and come first; water leaves room for them
 *   (at least DOSE_RESERVE).
 * - Every reminder is a local notification scheduled with the phone (a date trigger), so it
 *   arrives with Dosely closed, in the background or with the phone locked. On Android 12+
 *   it comes at the exact minute once "Alarms & reminders" is allowed for Dosely (see
 *   exactAlarmsAllowed); without it Android may hold it back a few minutes to save battery.
 * - Do Not Disturb and Focus are respected: the channels never bypass it and no reminder
 *   is time-sensitive or critical, so the phone keeps them quiet while it is on.
 */

/** "test" is Settings' test reminder: in the dose channel, but never replaced by doses. */
export type ReminderKind = 'dose' | 'water' | 'test';

/** Expo's web build has no local notifications. */
export const notificationsSupported = Platform.OS === 'ios' || Platform.OS === 'android';

/**
 * True in Expo Go ("storeClient"). A development, preview or store build is not, and runs
 * the background notification task (see lib/notification-task).
 */
export const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Below iOS's 64, with room to spare. */
export const MAX_SCHEDULED = 60;
/** Always left free for dose reminders, whatever water has scheduled. */
export const DOSE_RESERVE = 24;
/**
 * The most dose reminders scheduled at once (due, follow-up and snoozed together). They
 * come before water: if there isn't room, the latest water reminders make way.
 */
export const DOSE_SHARE = 40;

/**
 * Android channels, one per kind, so each can be muted on its own in the phone's settings.
 * Android only lets a channel's name and description change once it exists, so dose
 * reminders moved to a new channel to get vibration (OLD_DOSE_CHANNEL is removed).
 */
export const CHANNELS: Record<ReminderKind, string> = {
  dose: 'dose-reminders',
  water: 'water',
  test: 'dose-reminders',
};
const OLD_DOSE_CHANNEL = 'doses';

/**
 * Dose reminder categories (no ":" or "-" in the identifiers): a reminder when a dose is
 * due has Taken, Snooze 15 min and Skip; a snoozed one and the follow-up only Taken and
 * Skip, so a dose is snoozed at most once.
 */
export const DOSE_CATEGORY = 'dose';
export const DOSE_LATE_CATEGORY = 'dose_late';
export const TAKEN_ACTION = 'taken';
export const SNOOZE_ACTION = 'snooze';
export const SKIP_ACTION = 'skip';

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
 * Which reminders to keep off the system banner while Dosely is open, because Dosely shows
 * its own (the in-app dose reminder). Set by that popup while it can show them.
 */
let shownInApp: (data: Record<string, unknown>) => boolean = () => false;

export function showInAppWhileOpen(test: ((data: Record<string, unknown>) => boolean) | null): void {
  shownInApp = test ?? (() => false);
}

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
 * Shows reminders while the app is open too (as a banner, or as Dosely's own popup for the
 * ones showInAppWhileOpen picks), and creates the Android channels and the water category. Safe to call often: it only runs once, and it never fails. If a channel
 * can't be created (expo-notifications can throw a NullPointerException while reading a
 * new channel back, e.g. in Expo Go), Android shows the reminders in Expo's default
 * channel instead, so they still arrive.
 */
export function setUpNotifications(): Promise<void> {
  if (!notificationsSupported) return Promise.resolve();
  if (!setup) {
    Notifications.setNotificationHandler({
      // Only called while Dosely is open: closed or in the background, the phone shows it.
      handleNotification: async (notification) => {
        const data = (notification.request.content.data ?? {}) as Record<string, unknown>;
        const inApp = shownInApp(data);
        return {
          shouldShowBanner: !inApp,
          shouldShowList: !inApp,
          shouldPlaySound: !inApp,
          shouldSetBadge: false,
        };
      },
    });
    setup = (async () => {
      if (Platform.OS === 'android') {
        await tryStep('remove the old dose reminder channel', () =>
          Notifications.deleteNotificationChannelAsync(OLD_DOSE_CHANNEL)
        );
      }
      await applyNotificationTexts();
    })();
  }
  return setup;
}

/**
 * The words the phone shows for Dosely's notifications: the Android channel names and the
 * buttons (Taken, Snooze 15 min, Skip, Drank a glass), in the chosen language. Run at
 * start-up and again whenever the language changes. Android lets a channel's name and
 * description change after it is created, so the same channels are simply updated.
 *
 * One run at a time: start-up and the language effect both call it, and on iOS each
 * setNotificationCategoryAsync reads the whole set of categories and writes it back, so two
 * runs at once could drop one (and with it a reminder's buttons).
 */
export function applyNotificationTexts(): Promise<void> {
  const run = textsQueue.then(writeNotificationTexts, writeNotificationTexts);
  textsQueue = run.catch(() => {});
  return run;
}

let textsQueue: Promise<void> = Promise.resolve();

async function writeNotificationTexts(): Promise<void> {
  if (!notificationsSupported) return;
  const t = i18n.t;
  if (Platform.OS === 'android') {
    // No `sound` key: leaving it out gives the phone's default sound. ('default' is
    // read as the name of a bundled sound file, which doesn't exist.)
    await tryStep('create the dose reminder channel', () =>
      Notifications.setNotificationChannelAsync(CHANNELS.dose, {
        name: t('notifications.doseChannel'),
        description: t('notifications.doseChannelDescription'),
        importance: AndroidImportance.HIGH,
        enableVibrate: true,
        vibrationPattern: [0, 250, 250, 250],
      })
    );
    await tryStep('create the water reminder channel', () =>
      Notifications.setNotificationChannelAsync(CHANNELS.water, {
        name: t('notifications.waterChannel'),
        description: t('notifications.waterChannelDescription'),
        importance: AndroidImportance.DEFAULT,
      })
    );
  }
  await tryStep('add the "Drank a glass" button', () =>
    Notifications.setNotificationCategoryAsync(WATER_CATEGORY, [
      {
        identifier: DRANK_ACTION,
        buttonTitle: t('notifications.drankAGlass'),
        // Adds the glass without opening the app.
        options: { opensAppToForeground: false },
      },
    ])
  );
  // Taken, Snooze and Skip all work without opening the app (a skip's reason can be added
  // later on Today or in History). Skip used to open the app, which crashed Expo Go.
  const taken = {
    identifier: TAKEN_ACTION,
    buttonTitle: t('notifications.taken'),
    options: { opensAppToForeground: false },
  };
  const skip = {
    identifier: SKIP_ACTION,
    buttonTitle: t('notifications.skip'),
    options: { opensAppToForeground: false },
  };
  await tryStep('add the dose reminder buttons', () =>
    Notifications.setNotificationCategoryAsync(DOSE_CATEGORY, [
      taken,
      {
        identifier: SNOOZE_ACTION,
        buttonTitle: t('notifications.snooze', { minutes: 15 }),
        options: { opensAppToForeground: false },
      },
      skip,
    ])
  );
  await tryStep('add the follow-up buttons', () =>
    Notifications.setNotificationCategoryAsync(DOSE_LATE_CATEGORY, [taken, skip])
  );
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
 * Where the phone's notification permission stands for Dosely:
 * - allowed
 * - undecided: never asked, so the phone can still ask
 * - denied: said no (or turned off), so only the phone's settings can turn it back on
 * - unsupported: the web app
 *
 * On Android 13+ a permission never asked for comes back as status "denied" with
 * canAskAgain (notifications are off until it is granted), so there only canAskAgain counts:
 * it turns false once the phone won't ask any more. Below Android 13 there is nothing to ask
 * (canAskAgain is false whenever notifications are off).
 */
export type NotificationPermission = 'allowed' | 'undecided' | 'denied' | 'unsupported';

export async function notificationPermission(): Promise<NotificationPermission> {
  if (!notificationsSupported) return 'unsupported';
  if (await notificationsAllowed()) return 'allowed';
  const current = await Notifications.getPermissionsAsync();
  const canAsk = current.canAskAgain && (Platform.OS === 'android' || current.status !== 'denied');
  return canAsk ? 'undecided' : 'denied';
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

/**
 * True if Android lets Dosely deliver reminders at the exact minute ("Alarms & reminders").
 * Always true on iOS and below Android 12. Android 14+ turns it off for new installs.
 */
export async function exactAlarmsAllowed(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch {
    // An older Expo Go without the call: nothing to ask for.
    return true;
  }
}

/**
 * Opens Android's "Alarms & reminders" switch for Dosely and says whether it is on when
 * the person comes back. Where the app can't ask for it (Expo Go doesn't declare the
 * permission), opens Dosely's app settings instead and returns false.
 */
export async function askForExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    await openAppSettings();
    return false;
  }
}

/** Dosely's page in the phone's settings (notifications, battery, permissions). */
export function openAppSettings(): Promise<void> {
  return Linking.openSettings().catch(() => {});
}

/**
 * Android's list of apps that may run without battery optimisation, where Dosely can be set
 * to "Don't optimise". Falls back to Dosely's app settings where a phone doesn't have it.
 */
export async function openBatterySettings(): Promise<void> {
  if (Platform.OS !== 'android') return openAppSettings();
  try {
    await Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS');
  } catch {
    await openAppSettings();
  }
}

const prefix = (kind: ReminderKind) => `${kind}-`;

/**
 * Replaces all reminders of one kind with these (earliest first), keeping the total
 * under MAX_SCHEDULED (see the top of this file for how doses and water share it).
 * Returns how many were scheduled.
 */
export async function replaceScheduled(kind: ReminderKind, reminders: Reminder[]): Promise<number> {
  if (!notificationsSupported) return 0;
  await setUpNotifications();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const mine = scheduled.filter((n) => n.identifier.startsWith(prefix(kind)));
  await Promise.all(mine.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (reminders.length === 0 || !(await notificationsAllowed())) return 0;

  const others = scheduled.filter((n) => !n.identifier.startsWith(prefix(kind)));
  const now = Date.now();
  const future = reminders.filter((r) => r.at.getTime() > now);
  let upcoming: Reminder[];
  if (kind === 'water') {
    // Leaves room for the dose reminders there are, and at least DOSE_RESERVE.
    const doses = others.filter((n) => n.identifier.startsWith(prefix('dose'))).length;
    const rest = others.length - doses;
    upcoming = future.slice(0, Math.max(0, MAX_SCHEDULED - Math.max(doses, DOSE_RESERVE) - rest));
  } else {
    upcoming = future.slice(0, DOSE_SHARE);
    // Doses come first: the latest water reminders make way (water tops itself up later).
    const water = others
      .filter((n) => n.identifier.startsWith(prefix('water')))
      .sort((a, b) => triggerTime(b) - triggerTime(a));
    const freed = water.slice(0, Math.max(0, others.length + upcoming.length - MAX_SCHEDULED));
    await Promise.all(freed.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    upcoming = upcoming.slice(0, Math.max(0, MAX_SCHEDULED - (others.length - freed.length)));
  }
  for (const reminder of upcoming) await schedule(kind, reminder);
  return upcoming.length;
}

/** When a scheduled notification fires, in ms (0 if its trigger has no date). */
function triggerTime(request: Notifications.NotificationRequest): number {
  const trigger = request.trigger as { value?: number; date?: number | string } | null;
  const at = trigger?.value ?? trigger?.date;
  return typeof at === 'number' ? at : typeof at === 'string' ? new Date(at).getTime() : 0;
}

async function schedule(kind: ReminderKind, reminder: Reminder): Promise<void> {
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
      // Exact (setExactAndAllowWhileIdle) when "Alarms & reminders" is allowed. Not
      // 'alarmClock': that would keep an alarm icon in the status bar and show each dose
      // as the phone's next alarm.
      delivery: 'bestEffort',
    },
  });
}

/**
 * Schedules one reminder of a kind next to the others (e.g. a snoozed dose), replacing
 * one with the same id. Only if notifications are allowed.
 */
export async function scheduleOne(kind: ReminderKind, reminder: Reminder): Promise<void> {
  if (!notificationsSupported || reminder.at.getTime() <= Date.now()) return;
  await setUpNotifications();
  if (!(await notificationsAllowed())) return;
  await schedule(kind, reminder);
}

/** Cancels these reminders of a kind (by the ids they were scheduled with), if waiting. */
export async function cancelScheduled(kind: ReminderKind, ids: string[]): Promise<void> {
  if (!notificationsSupported) return;
  await Promise.all(
    ids.map((id) => Notifications.cancelScheduledNotificationAsync(`${prefix(kind)}${id}`).catch(() => {}))
  );
}

/** Takes reminders of a kind off the screen, by the ids they were scheduled with. */
export function dismissReminders(kind: ReminderKind, ids: string[]): void {
  for (const id of ids) dismissNotification(`${prefix(kind)}${id}`);
}

/** Takes a delivered notification off the screen, e.g. after "Drank a glass". */
export function dismissNotification(identifier: string): void {
  if (!notificationsSupported) return;
  Notifications.dismissNotificationAsync(identifier).catch(() => {});
}
