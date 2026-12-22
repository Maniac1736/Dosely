import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { doc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import * as Lite from 'firebase/firestore/lite';

import i18n from '@/i18n';
import { auth } from '@/lib/firebase-auth';
import { db, liteDb } from '@/lib/firebase';
import {
  DRANK_ACTION,
  WATER_CATEGORY,
  askForNotifications,
  dismissNotification,
  notificationsSupported,
  replaceScheduled,
  scheduleOne,
  shortReason,
  type Reminder,
} from '@/lib/notifications';

import type { TodayTarget } from './dose-reminders';

import {
  DEFAULT_WATER,
  upcomingReminders,
  waterDay,
  type WaterSettings,
} from './water';

/**
 * Water data in Firestore and the water reminders, without React, so the "Drank a glass"
 * button works from a notification while the app is closed. Private to the user:
 * users/{uid}/water/settings and one users/{uid}/water/{YYYY-MM-DD} per day.
 */

/** At most this many water reminders are scheduled ahead (less if dose reminders need room). */
const WATER_AHEAD = 36;

export const waterSettingsRef = (uid: string) => doc(db, 'users', uid, 'water', 'settings');
export const waterDayRef = (uid: string, day: string) => doc(db, 'users', uid, 'water', day);

/** Reads saved settings, filling in defaults for anything missing. */
export function toWaterSettings(data: Record<string, unknown> | undefined): WaterSettings {
  if (!data) return DEFAULT_WATER;
  const time = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : fallback;
  const int = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isInteger(v) ? v : fallback);
  return {
    enabled: data.enabled === true,
    from: time(data.from, DEFAULT_WATER.from),
    to: time(data.to, DEFAULT_WATER.to),
    intervalMin: int(data.intervalMin, DEFAULT_WATER.intervalMin),
    goalGlasses: int(data.goalGlasses, DEFAULT_WATER.goalGlasses),
  };
}

export async function saveWaterSettings(uid: string, settings: WaterSettings): Promise<void> {
  await setDoc(waterSettingsRef(uid), { ...settings, updatedAt: serverTimestamp() });
}

export async function addGlass(uid: string, day: string): Promise<void> {
  await setDoc(
    waterDayRef(uid, day),
    { glasses: increment(1), updatedAt: serverTimestamp() },
    { merge: true }
  );
}

/** Takes back the last glass of the day, never below 0. */
export async function removeGlass(uid: string, day: string, current: number): Promise<void> {
  if (current <= 0) return;
  await updateDoc(waterDayRef(uid, day), { glasses: increment(-1), updatedAt: serverTimestamp() });
}

/**
 * Replaces the water reminders with the ones still to come: each slot of the window, from
 * now on, skipping the rest of a day once its goal is reached. None when it is off.
 */
export async function scheduleWaterReminders(
  settings: WaterSettings,
  glassesByDay: Record<string, number>,
  now = new Date()
): Promise<number> {
  const reminders: Reminder[] = upcomingReminders(settings, now, glassesByDay, WATER_AHEAD).map(
    ({ at, day }) => ({
      id: `${day}-${String(at.getHours()).padStart(2, '0')}${String(at.getMinutes()).padStart(2, '0')}`,
      at,
      // Built when scheduled (also with the app closed), in the saved language.
      title: i18n.t('notifications.waterTitle'),
      body: i18n.t('notifications.waterBody', { count: settings.goalGlasses }),
      // So "Drank a glass" knows which day it counts for, even with the app closed.
      data: { from: settings.from, to: settings.to },
      categoryIdentifier: WATER_CATEGORY,
    })
  );
  return replaceScheduled('water', reminders);
}

/**
 * What happened when the reminders were set up after saving:
 * - scheduled: allowed, and `count` reminders are waiting
 * - unsupported: the web app, which has no local notifications
 * - denied: the phone doesn't let Dosely show notifications
 * - failed: something else went wrong; `message` says what
 */
export type ReminderSetup =
  | { status: 'scheduled'; count: number }
  | { status: 'unsupported' }
  | { status: 'denied' }
  | { status: 'failed'; message: string };

/**
 * After the settings are saved: asks for notification permission if needed, then
 * schedules local reminders. Never throws, so it can never undo or block a save. Only
 * local notifications; no push token is requested.
 */
export async function setUpWaterReminders(
  settings: WaterSettings,
  glassesByDay: Record<string, number>
): Promise<ReminderSetup> {
  if (!notificationsSupported) return { status: 'unsupported' };
  try {
    if (settings.enabled && !(await askForNotifications())) {
      // Clear any left from before, so nothing stale fires if permission comes back.
      await replaceScheduled('water', []);
      return { status: 'denied' };
    }
    const count = await scheduleWaterReminders(settings, glassesByDay);
    return { status: 'scheduled', count };
  } catch (e) {
    console.warn('Could not set up water reminders', e);
    return { status: 'failed', message: shortReason(e) };
  }
}

const HANDLED_KEY = 'dosely.water.handledActions';
/** Taps claimed in this run, checked before any wait, so two handlers at once can't both claim one. */
const claimed = new Set<string>();

/** Remembers handled notifications, so a tap seen twice (listener and task) counts once. */
async function firstTime(identifier: string): Promise<boolean> {
  if (claimed.has(identifier)) return false;
  claimed.add(identifier);
  const saved = JSON.parse((await AsyncStorage.getItem(HANDLED_KEY)) ?? '[]') as string[];
  if (saved.includes(identifier)) return false;
  await AsyncStorage.setItem(HANDLED_KEY, JSON.stringify([...saved, identifier].slice(-40)));
  return true;
}

/**
 * What a tap on a water reminder did: Today to open on the water card (a tap on the
 * reminder itself), and, for the notification debug list, what happened (null if it
 * wasn't a water reminder).
 */
export type WaterResponseResult = { target: TodayTarget | null; outcome: string | null };

/**
 * Handles a tap on a water reminder:
 * - "Drank a glass": adds one glass to the day it counts for and reschedules (the rest of
 *   the day goes once the goal is reached), without opening the app. Works with the app
 *   in the background or closed: it reads and writes through Firestore Lite (see
 *   lib/firebase), and each notification adds at most one glass.
 * - the reminder itself: opens Today on the water card. `background` is for the Android
 *   task, which leaves that to the app it opens.
 */
export async function handleWaterResponse(
  response: Notifications.NotificationResponse,
  background = false
): Promise<WaterResponseResult> {
  const none = (outcome: string | null): WaterResponseResult => ({ target: null, outcome });
  const { request } = response.notification;
  const data = (request.content.data ?? {}) as Record<string, unknown>;
  if (data.kind !== 'water') return none(null);
  if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
    if (background) return none('water: left to the app (it opens for this one)');
    return { target: { kind: 'water' }, outcome: 'water: opens Today at the water card' };
  }
  if (response.actionIdentifier !== DRANK_ACTION) {
    return none(`water: unknown action "${response.actionIdentifier}": ignored`);
  }
  dismissNotification(request.identifier);
  if (!(await firstTime(request.identifier))) return none('water: already handled');

  // With the app closed, the saved login is still being read.
  await auth.authStateReady();
  const uid = auth.currentUser?.uid;
  if (!uid) return none('water: not logged in, no glass added');

  const settings = toWaterSettings(
    (await Lite.getDoc(Lite.doc(liteDb, 'users', uid, 'water', 'settings'))).data()
  );
  const day = waterDay(settings, new Date());
  const dayRef = Lite.doc(liteDb, 'users', uid, 'water', day);
  await Lite.setDoc(
    dayRef,
    { glasses: Lite.increment(1), updatedAt: Lite.serverTimestamp() },
    { merge: true }
  );
  const glasses = (await Lite.getDoc(dayRef)).data()?.glasses;
  await scheduleWaterReminders(settings, { [day]: typeof glasses === 'number' ? glasses : 1 });
  return none(`water: glass added to ${day} (now ${String(glasses)})`);
}

/**
 * Development builds only (Settings → Testing): a water reminder in 10 seconds, with
 * "Drank a glass", which adds a real glass.
 */
export async function sendTestWaterReminder(settings: WaterSettings): Promise<ReminderSetup> {
  if (!notificationsSupported) return { status: 'unsupported' };
  try {
    if (!(await askForNotifications())) return { status: 'denied' };
    await scheduleOne('water', {
      id: `test-${Date.now()}`,
      at: new Date(Date.now() + 10_000),
      title: i18n.t('notifications.waterTitle'),
      body: i18n.t('notifications.waterBody', { count: settings.goalGlasses }),
      data: { from: settings.from, to: settings.to },
      categoryIdentifier: WATER_CATEGORY,
    });
    return { status: 'scheduled', count: 1 };
  } catch (e) {
    return { status: 'failed', message: shortReason(e) };
  }
}
