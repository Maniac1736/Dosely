import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { doc, getDoc } from 'firebase/firestore/lite';

import { auth } from '@/lib/firebase-auth';
import { liteDb } from '@/lib/firebase';
import {
  DOSE_CATEGORY,
  DOSE_LATE_CATEGORY,
  SKIP_ACTION,
  SNOOZE_ACTION,
  TAKEN_ACTION,
  askForNotifications,
  cancelScheduled,
  dismissNotification,
  dismissReminders,
  notificationsSupported,
  replaceScheduled,
  scheduleOne,
  shortReason,
  type Reminder,
} from '@/lib/notifications';

import { dropAllMarks, saveMark, sendMarks, type DoseMark, type SendOutcome } from './dose-marks';
import { hasDueTime } from './dose-timing';
import i18n, { type TFunction } from '@/i18n';

import { addDays, formatTime, withFoodLabel, withFoodPhrase } from './format';
import { readReminderPrefs, type ReminderPrefs } from './preferences';
import {
  QUICK_FOLLOW_UP_MINUTES,
  QUICK_SNOOZE_MINUTES,
  quickTimingsOn,
  quickTimingsReady,
} from './quick-timings';
import { ANY_TIME_SLOTS, memberDosesOn, stepProgress, type LogIndex } from './schedule';
import { forgetSnoozes, readSnoozes, saveSnooze } from './snoozes';
import type { Dose, Medicine } from './types';

/**
 * Dose reminders, without React, so the Taken and Snooze buttons work from a notification
 * while the app is in the background (and closed, in a development or store build on
 * Android; see lib/notification-task).
 *
 * Only the current user's own medicines get reminders, and never "only when needed" ones.
 * Which doses are due, and how much, comes from the same isDueOn / doseOn logic as Today
 * (through memberDosesOn).
 *
 * For each dose still to take, from yesterday (a late-night follow-up can fall after
 * midnight) to WINDOW_DAYS ahead:
 * - the reminder when it is due: "Time for Paracetamol 650 mg", "After food"
 * - a follow-up FOLLOW_UP_MINUTES later, if that is on: "Did you take Paracetamol? It was
 *   due at 9:00 PM."
 * - after Snooze, the reminder again SNOOZE_MINUTES later (once), and the follow-up moves
 *   to at least SNOOZE_MINUTES after that.
 * A dose marked taken or skipped, from anywhere, drops all three (see the provider).
 *
 * A medicine taken any time of day gets reminders only if its form says so (remindTimes):
 * one at each of those times on each day it is due, with the same Taken / Snooze / Skip as
 * any dose, and no follow-up. The first says "Remember your Vitamin D3 today"; later ones
 * "Haven't had your Vitamin D3 yet today?" for once a day, or "Time for Vitamin D3" for more.
 * They keep coming while any of the day's doses is still to take: Taken or Skip on one logs
 * the day's first dose not marked yet, and the rest of the day's reminders stop once every
 * dose is marked. Without remindTimes there are none; the dose still shows on Today, and
 * only counts as missed once the day is over.
 */

/** Days ahead to schedule, today included. Topped up when the app opens or comes back. */
export const WINDOW_DAYS = 3;
export const FOLLOW_UP_MINUTES = 30;
export const SNOOZE_MINUTES = 15;

/** Minutes to the follow-up and to a snoozed reminder: shorter with dev "Quick test timings". */
export function followUpMinutes(): number {
  return quickTimingsOn() ? QUICK_FOLLOW_UP_MINUTES : FOLLOW_UP_MINUTES;
}
export function snoozeMinutes(): number {
  return quickTimingsOn() ? QUICK_SNOOZE_MINUTES : SNOOZE_MINUTES;
}

const MINUTE = 60_000;

/** What every dose reminder carries, so a button knows its dose with the app closed. */
export type DoseReminderData = {
  doseId: string;
  medicineId: string;
  date: string;
  time: string;
  /** Whose dose it is: a button does nothing if someone else is logged in by then. */
  uid: string;
  name: string;
  /** When the dose is due, in ms, as a string (notification data is strings). */
  dueAt: string;
  /** "9:00 PM". */
  dueLabel: string;
  /** "1" for a medicine taken any time of day: its own reminder times, no follow-up. */
  anyTime?: string;
};

/** The reminder for a dose when it is due. Its id is the dose's (see baseId). */
export type DueReminder = Reminder & { data: DoseReminderData };

/**
 * The ids of a dose's reminders: when due, its follow-up and its snoozed copy, and for a
 * medicine taken any time of day one more for each later reminder time. Dose ids have ":"
 * in the time; ids don't need it.
 */
const baseId = (doseId: string) => doseId.replace(/:/g, '');
const lateId = (doseId: string) => `${baseId(doseId)}~late`;
const snoozeId = (doseId: string) => `${baseId(doseId)}~snooze`;
/** The any-time reminder at the `index`th reminder time; the first is the dose's own id. */
const timeId = (doseId: string, index: number) =>
  index === 0 ? baseId(doseId) : `${baseId(doseId)}~r${index}`;
const allIds = (doseId: string) => [
  baseId(doseId),
  lateId(doseId),
  snoozeId(doseId),
  ...ANY_TIME_SLOTS.slice(1).map((_, i) => timeId(doseId, i + 1)),
];

/** "Time for Paracetamol 650 mg". A changing dose's amount goes in the body instead. */
export function doseReminderTitle(t: TFunction, dose: Pick<Dose, 'medicine'>): string {
  // The name and amount stay as typed (or as read from the prescription).
  const { name, strength, doseSteps } = dose.medicine;
  const medicine = [name, doseSteps.length === 0 ? strength : ''].filter(Boolean).join(' ');
  return t('reminders.dueTitle', { medicine });
}

/**
 * "After food", or for a changing dose that day's amount, "1 tablet, after food", plus
 * "(dose changes today)" on the day it changes. Falls back to "Due at 9:00 PM".
 */
export function doseReminderBody(t: TFunction, dose: Dose): string {
  const { medicine } = dose;
  const changes = Boolean(stepProgress(t, medicine, dose.date)?.change);
  const amount = medicine.doseSteps.length > 0 ? dose.amount : '';
  const main = amount
    ? medicine.withFood === 'any'
      ? amount
      : t('reminders.amountFood', { amount, food: withFoodPhrase(t, medicine.withFood) })
    : medicine.withFood === 'any'
      ? medicine.anyTime
        ? t('timeline.anyTimeToday')
        : t('reminders.dueAt', { time: formatTime(t, dose.scheduledAt) })
      : withFoodLabel(t, medicine.withFood);
  return changes ? t('reminders.changesToday', { text: main }) : main;
}

/**
 * The in-app reminder's line: what the notification says, then when it is due, e.g.
 * "1 tablet, after food, due 9:00 PM" or "After food, due 9:00 PM".
 */
export function doseReminderLine(t: TFunction, dose: Dose): string {
  const { medicine } = dose;
  const amount = medicine.doseSteps.length > 0 ? dose.amount : '';
  const time = formatTime(t, dose.scheduledAt);
  const food = medicine.withFood === 'any' ? '' : withFoodPhrase(t, medicine.withFood);
  if (amount && food) return t('reminders.lineAmountFood', { amount, food, time });
  if (amount) return t('reminders.lineAmount', { amount, time });
  if (food) return t('reminders.lineFood', { food: withFoodLabel(t, medicine.withFood), time });
  return t('reminders.lineDue', { time });
}

/**
 * The reminders for every dose of mine still to take with a set time, and for each day's
 * first dose still to take of a medicine taken any time of day that has a reminder time,
 * from yesterday to WINDOW_DAYS ahead. Past ones are dropped when scheduling.
 */
export function dueDoseReminders(
  t: TFunction,
  medicines: Medicine[],
  logs: LogIndex,
  uid: string,
  today: string
): DueReminder[] {
  const reminders: DueReminder[] = [];
  for (let i = -1; i < WINDOW_DAYS; i++) {
    const date = addDays(today, i);
    const anyTime = new Map<string, Dose>();
    for (const dose of memberDosesOn(medicines, logs, uid, date)) {
      if (dose.status !== 'pending') continue;
      if (hasDueTime(dose)) {
        reminders.push(dueReminder(t, dose, uid));
      } else if (dose.medicine.anyTime && dose.medicine.remindTimes.length > 0) {
        const first = anyTime.get(dose.medicine.id);
        if (!first || dose.time < first.time) anyTime.set(dose.medicine.id, dose);
      }
    }
    for (const dose of anyTime.values()) reminders.push(...anyTimeReminders(t, dose, uid));
  }
  return reminders;
}

/**
 * My doses from yesterday to WINDOW_DAYS ahead that are marked (taken or skipped): the only
 * ones whose notifications are taken off the screen when rescheduling.
 */
export function answeredDoseIds(medicines: Medicine[], logs: LogIndex, uid: string, today: string): string[] {
  const ids: string[] = [];
  for (let i = -1; i < WINDOW_DAYS; i++) {
    for (const dose of memberDosesOn(medicines, logs, uid, addDays(today, i))) {
      if (dose.status !== 'pending') ids.push(dose.id);
    }
  }
  return ids;
}

/**
 * The day's reminders for a medicine taken any time of day, one at each of its reminder
 * times. They all carry the day's first dose still to take.
 */
function anyTimeReminders(t: TFunction, dose: Dose, uid: string): DueReminder[] {
  const { medicine } = dose;
  const once = medicine.times.length <= 1;
  return medicine.remindTimes.map((time, index) => {
    const title =
      index === 0
        ? t('reminders.anyTimeTitle', { medicine: medicine.name })
        : once
          ? t('reminders.anyTimeAgainTitle', { medicine: medicine.name })
          : doseReminderTitle(t, dose);
    return anyTimeReminder(t, dose, uid, time, timeId(dose.id, index), title);
  });
}

function anyTimeReminder(
  t: TFunction,
  dose: Dose,
  uid: string,
  time: string,
  id: string,
  title: string
): DueReminder {
  const { medicine } = dose;
  const remindAt = `${dose.date}T${time}:00`;
  const at = new Date(remindAt);
  return {
    id,
    at,
    title,
    body: doseReminderBody(t, dose),
    categoryIdentifier: DOSE_CATEGORY,
    data: {
      doseId: dose.id,
      medicineId: medicine.id,
      date: dose.date,
      time: dose.time,
      uid,
      name: medicine.name,
      dueAt: String(at.getTime()),
      dueLabel: formatTime(t, remindAt),
      anyTime: '1',
    },
  };
}

function dueReminder(t: TFunction, dose: Dose, uid: string): DueReminder {
  const at = new Date(dose.scheduledAt);
  return {
    id: baseId(dose.id),
    at,
    title: doseReminderTitle(t, dose),
    body: doseReminderBody(t, dose),
    categoryIdentifier: DOSE_CATEGORY,
    data: {
      doseId: dose.id,
      medicineId: dose.medicine.id,
      date: dose.date,
      time: dose.time,
      uid,
      name: dose.medicine.name,
      dueAt: String(at.getTime()),
      dueLabel: formatTime(t, dose.scheduledAt),
    },
  };
}

/** The follow-up: 30 minutes after the dose, and at least 15 after a snoozed reminder. */
function followUpAt(data: DoseReminderData, snoozedTo?: number): Date {
  const late = Number(data.dueAt) + followUpMinutes() * MINUTE;
  return new Date(snoozedTo ? Math.max(late, snoozedTo + snoozeMinutes() * MINUTE) : late);
}

function followUp(data: DoseReminderData, snoozedTo?: number): Reminder {
  // Built when it is scheduled (also with the app closed), so i18n has the saved language.
  return {
    id: lateId(data.doseId),
    at: followUpAt(data, snoozedTo),
    title: i18n.t('reminders.followUpTitle', { medicine: data.name }),
    body: i18n.t('reminders.followUpBody', { time: data.dueLabel }),
    categoryIdentifier: DOSE_LATE_CATEGORY,
    data: { ...data, type: 'followUp' },
  };
}

function snoozed(reminder: Pick<Reminder, 'title' | 'body'>, data: DoseReminderData, at: number): Reminder {
  return {
    id: snoozeId(data.doseId),
    at: new Date(at),
    title: reminder.title,
    body: reminder.body,
    categoryIdentifier: DOSE_LATE_CATEGORY,
    data: { ...data, type: 'snooze' },
  };
}

/**
 * A dose's reminder with its snoozed copy and follow-up, as the settings say. Any time of
 * day has its own later reminder times instead of the follow-up, and only its first
 * reminder (the dose's own id) carries the snoozed copy, so there is one.
 */
function withExtras(reminder: DueReminder, followUpOn: boolean, snoozedTo?: number): Reminder[] {
  const list: Reminder[] = [{ ...reminder, data: { ...reminder.data, type: 'due' } }];
  const first = reminder.id === baseId(reminder.data.doseId);
  if (snoozedTo && first) list.push(snoozed(reminder, reminder.data, snoozedTo));
  if (!reminder.data.anyTime && followUpOn) list.push(followUp(reminder.data, snoozedTo));
  return list;
}

// Snoozes are remembered on the device, so rescheduling never drops one (see data/snoozes).

/** Doses snoozed on this phone, and until when (ms), e.g. for the in-app reminder. */
export function snoozedDoses(): Promise<Record<string, number>> {
  return readSnoozes();
}

/** Every change goes through here one at a time, so two never cancel each other's reminders. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => {});
  return next;
}

/**
 * Replaces the dose reminders with these (and their snoozes and follow-ups), or with none
 * when reminders are off. Also takes the notifications of answered doses (marked here, on
 * Today or by someone else's phone) off the screen, and only those: every other reminder on
 * the screen stays until its own dose is answered. Returns how many are scheduled.
 */
export function scheduleDoseReminders(
  due: DueReminder[],
  prefs: Pick<ReminderPrefs, 'enabled' | 'followUp'>,
  answered: string[] = []
): Promise<number> {
  return inTurn(async () => {
    if (!notificationsSupported) return 0;
    await quickTimingsReady;
    const list = prefs.enabled ? due : [];
    const snoozes = await readSnoozes();
    const all = list
      .flatMap((r) => withExtras(r, prefs.followUp, snoozes[r.data.doseId]))
      .sort((a, b) => a.at.getTime() - b.at.getTime());
    const count = await replaceScheduled('dose', all);
    await dismissAnswered(new Set(answered));
    return count;
  });
}

/** Cancels every dose reminder and forgets snoozes, e.g. on log out. */
export function cancelDoseReminders(): Promise<number> {
  return inTurn(async () => {
    if (!notificationsSupported) return 0;
    await forgetSnoozes();
    await dropAllMarks();
    await replaceScheduled('dose', []);
    await dismissAnswered('all');
    return 0;
  });
}

/** Takes the dose reminders of these answered doses off the screen ('all' on log out). */
async function dismissAnswered(answered: Set<string> | 'all'): Promise<void> {
  if (answered !== 'all' && answered.size === 0) return;
  const shown = await Notifications.getPresentedNotificationsAsync().catch(() => []);
  for (const n of shown) {
    const data = (n.request.content.data ?? {}) as Record<string, unknown>;
    if (data.kind !== 'dose') continue;
    if (answered === 'all' || (typeof data.doseId === 'string' && answered.has(data.doseId))) {
      dismissNotification(n.request.identifier);
    }
  }
}

/** Cancels and takes away all of a dose's reminders, once it is marked. */
function clearDose(doseId: string): Promise<void> {
  dismissReminders('dose', allIds(doseId));
  return cancelScheduled('dose', allIds(doseId));
}

/**
 * Snooze from the in-app reminder: the reminder again in SNOOZE_MINUTES (as a notification,
 * so it comes even if Dosely is closed by then), with the follow-up after it if that is on.
 * Unlike the notification's button, it can be snoozed again. Returns when it comes back.
 */
export function snoozeDose(dose: Dose, uid: string): Promise<number> {
  const anyTime = !hasDueTime(dose) && dose.medicine.anyTime && dose.medicine.remindTimes.length > 0;
  // Any time of day: the reminder that came last, so the copy says the same.
  const reminder = anyTime
    ? latestReminder(anyTimeReminders(i18n.t, dose, uid))
    : dueReminder(i18n.t, dose, uid);
  return snoozeReminder(reminder, reminder.data);
}

/**
 * Snooze, from the in-app reminder or a reminder's button: saved on the phone (Today then
 * says "Snoozed until 9:15 PM"), the reminder again in SNOOZE_MINUTES as a notification
 * with only Taken and Skip, and the follow-up moved after it. Any time of day keeps its
 * later reminder times where they are. Returns when it comes back.
 */
function snoozeReminder(reminder: Pick<Reminder, 'title' | 'body'>, data: DoseReminderData): Promise<number> {
  return inTurn(async () => {
    await quickTimingsReady;
    const at = Date.now() + snoozeMinutes() * MINUTE;
    await saveSnooze(data.doseId, at);
    // The reminder or follow-up already in the notification list has been seen here.
    dismissReminders('dose', allIds(data.doseId));
    await scheduleOne('dose', snoozed(reminder, data, at));
    if (data.anyTime) return at;
    await cancelScheduled('dose', [lateId(data.doseId)]);
    const prefs = await readReminderPrefs();
    if (prefs.followUp) await scheduleOne('dose', followUp(data, at));
    return at;
  });
}

/**
 * Marks a dose taken or skipped. The one way it is done: Today's buttons, the in-app
 * reminder, and a reminder's Taken and Skip (also with the app in the background or closed).
 * 1. Saved on the phone first (data/dose-marks): Today, Family and History show it at once,
 *    and it is never lost if the write can't happen now.
 * 2. Its reminders, follow-up and snoozed copy included, are cancelled and taken off the
 *    screen (an any-time medicine keeps its later reminder times while a dose that day is
 *    still to take).
 * 3. Sent to Firestore. If it can't be (no network, or the login not read yet with the app
 *    closed), it is sent again when the app opens or comes back.
 * `wait` waits for the send too (a reminder's button: Android's task must not end before
 * it); otherwise it goes on in the background and this returns once 1 and 2 are done.
 */
export async function logDoseAction(mark: DoseMark, wait = false): Promise<SendOutcome | null> {
  await saveMark(mark);
  await inTurn(() =>
    mark.anyTime ? cancelDoseIds([snoozeId(mark.id)]) : clearDose(mark.id)
  );
  const send = sendMarks(mark.ownerUid).then(async (outcomes) => {
    // An any-time medicine whose doses that day are now all marked: no more reminders.
    const dayDone = outcomes.flatMap((o) => (o.result === 'later' ? [] : o.dayDone));
    if (dayDone.length > 0) {
      await inTurn(async () => {
        for (const doseId of new Set(dayDone)) await clearDose(doseId);
      });
    }
    return outcomes.find((o) => o.key === mark.id || o.key === `${mark.id}@${mark.at}`) ?? null;
  });
  if (!wait) {
    send.catch((e) => console.warn('Could not send the dose', e));
    return null;
  }
  return send;
}

function cancelDoseIds(ids: string[]): Promise<void> {
  dismissReminders('dose', ids);
  return cancelScheduled('dose', ids);
}

const LOG_CHECK_MS = 5000;

/**
 * Whether the dose has a log in Firestore, read from the server (through Firestore Lite)
 * rather than the app's listener, which can be behind when the app has just come back (a
 * dose marked on another phone meanwhile). Gives up after LOG_CHECK_MS (offline, say) and
 * says null: unknown.
 */
export async function doseLoggedOnServer(familyId: string, doseId: string): Promise<boolean | null> {
  const read = getDoc(doc(liteDb, 'families', familyId, 'doseLogs', doseId)).then((snap) => snap.exists());
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), LOG_CHECK_MS));
  return Promise.race([read.catch(() => null), timeout]);
}

/** A dose found logged already: its reminders, follow-up included, cancelled and taken away. */
export function clearLoggedDose(doseId: string): Promise<void> {
  return inTurn(() => clearDose(doseId));
}

/**
 * - sent: a test reminder will show in 10 seconds
 * - denied: the phone doesn't let Dosely show notifications
 * - unsupported: the web app
 * - failed: something else went wrong; `message` says what
 */
export type TestResult =
  | { status: 'sent' }
  | { status: 'denied' }
  | { status: 'unsupported' }
  | { status: 'failed'; message: string };

/** "Send a test reminder": one in 10 seconds, with the same buttons as a real one. */
export async function sendTestReminder(): Promise<TestResult> {
  if (!notificationsSupported) return { status: 'unsupported' };
  try {
    if (!(await askForNotifications())) return { status: 'denied' };
    await scheduleOne('test', {
      id: String(Date.now()),
      at: new Date(Date.now() + 10_000),
      title: i18n.t('reminders.testTitle'),
      body: i18n.t('reminders.testBody'),
      categoryIdentifier: DOSE_CATEGORY,
    });
    return { status: 'sent' };
  } catch (e) {
    console.warn('Could not send a test reminder', e);
    return { status: 'failed', message: shortReason(e) };
  }
}

/**
 * Where a tap on a reminder itself takes you: Today, with that dose highlighted, or
 * scrolled to the water card for a water reminder.
 */
export type TodayTarget = { kind: 'dose'; doseId: string } | { kind: 'water' };

const HANDLED_KEY = 'dosely.dose.handledActions';

async function handledBefore(key: string): Promise<boolean> {
  const saved = JSON.parse((await AsyncStorage.getItem(HANDLED_KEY)) ?? '[]') as string[];
  return saved.includes(key);
}

/** Remembers a handled tap, so one seen again later (the last response, say) counts once. */
async function rememberHandled(key: string): Promise<void> {
  const saved = JSON.parse((await AsyncStorage.getItem(HANDLED_KEY)) ?? '[]') as string[];
  if (saved.includes(key)) return;
  await AsyncStorage.setItem(HANDLED_KEY, JSON.stringify([...saved, key].slice(-60)));
}

/**
 * Taps being handled in this run. A tap is often seen twice at once: with the app in the
 * background, Android hands it to the listener and to the background task. Both wait for
 * the same work, so the task (which keeps the app awake while it runs) never ends before
 * the dose is logged.
 */
const running = new Map<string, Promise<DoseResponseResult>>();

/**
 * The dose a tap on a dose reminder itself opens Today on, read straight from the response
 * without waiting for anything: the start-up path uses it so Today and the in-app reminder
 * begin on the tapped dose. Null for a button, or anything but a dose reminder.
 */
export function tappedDoseTarget(response: Notifications.NotificationResponse): TodayTarget | null {
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const data = (response.notification.request.content.data ?? {}) as Record<string, unknown>;
  if (data.kind !== 'dose' || typeof data.doseId !== 'string') return null;
  return { kind: 'dose', doseId: data.doseId };
}

function toReminderData(data: Record<string, unknown>): DoseReminderData | null {
  const fields = ['doseId', 'medicineId', 'date', 'time', 'uid', 'name', 'dueAt', 'dueLabel'] as const;
  if (!fields.every((f) => typeof data[f] === 'string')) return null;
  const optional = (['anyTime'] as const).filter((f) => typeof data[f] === 'string');
  return Object.fromEntries([...fields, ...optional].map((f) => [f, data[f]])) as DoseReminderData;
}

/**
 * What a tap on a reminder did: the dose for Today to show (or null), the medicine's name
 * if Skip logged it as skipped (for "Skipped Paracetamol"), and, for the notification debug
 * list, what happened (null if it wasn't a dose or test reminder).
 */
export type DoseResponseResult = {
  target: TodayTarget | null;
  skipped: string | null;
  outcome: string | null;
};

/**
 * Handles a tap on a dose reminder:
 * - Taken: logs the dose as taken now (with how early or late), without opening the app
 * - Snooze 15 min: the reminder again in 15 minutes, once
 * - Skip: logs the dose as skipped with no reason, without opening the app (a reason can
 *   be added later from Today or History)
 * - the reminder itself: returns the dose, for Today to show
 * Anything else (water, or the test reminder) has no target. `background` is for the
 * Android task, which leaves a tap on the reminder itself to the app it opens.
 */
export async function handleDoseResponse(
  response: Notifications.NotificationResponse,
  background = false
): Promise<DoseResponseResult> {
  const none = (outcome: string | null): DoseResponseResult => ({ target: null, skipped: null, outcome });
  const { request } = response.notification;
  const raw = (request.content.data ?? {}) as Record<string, unknown>;
  // The test reminder's buttons just take it away (a tap on it opens the app as usual).
  if (raw.kind === 'test') {
    dismissNotification(request.identifier);
    return none('test reminder: dismissed only (its buttons log nothing)');
  }
  if (raw.kind !== 'dose') return none(null);
  const action = response.actionIdentifier;
  const opensApp = action === Notifications.DEFAULT_ACTION_IDENTIFIER;
  if (background && opensApp) return none('left to the app (it opens for this one)');
  if (action !== TAKEN_ACTION && action !== SNOOZE_ACTION && action !== SKIP_ACTION && !opensApp) {
    return none(`unknown action "${action}": ignored`);
  }
  const tappedAt = Date.now();
  dismissNotification(request.identifier);
  const key = `${request.identifier}/${action}`;
  const current = running.get(key);
  if (current) {
    const { outcome } = await current;
    return none(`handled with the other handler: ${outcome}`);
  }
  const work = (async () => {
    if (await handledBefore(key)) return none('already handled');
    const result = await respond(response, action, tappedAt);
    await rememberHandled(key);
    return result;
  })();
  running.set(key, work);
  return work;
}

async function respond(
  response: Notifications.NotificationResponse,
  action: string,
  tappedAt: number
): Promise<DoseResponseResult> {
  const none = (outcome: string | null): DoseResponseResult => ({ target: null, skipped: null, outcome });
  const { request } = response.notification;
  const data = toReminderData((request.content.data ?? {}) as Record<string, unknown>);
  if (!data) return none('dose data missing from the notification: ignored');
  const opensApp = action === Notifications.DEFAULT_ACTION_IDENTIFIER;

  if (opensApp) {
    return {
      target: { kind: 'dose', doseId: data.doseId },
      skipped: null,
      outcome: `opens Today on ${data.doseId}`,
    };
  }

  // With the app closed, the saved login is still being read. Nobody logged in yet: the
  // mark waits on the phone for them (see data/dose-marks). Someone else: nothing to do.
  await auth.authStateReady();
  const who = auth.currentUser?.uid;
  if (who && who !== data.uid) return none('logged in as someone else: nothing logged');

  if (action === SNOOZE_ACTION) {
    const { title, body } = request.content;
    const at = await snoozeReminder({ title: title ?? '', body: body ?? '' }, data);
    return none(`snoozed ${data.doseId} until ${new Date(at).toLocaleTimeString()}`);
  }

  const status = action === SKIP_ACTION ? 'skipped' : 'taken';
  const outcome = await logDoseAction(markFromReminder(data, status, tappedAt), true);
  const what = outcome ? `${outcome.result} ${outcome.id}${'why' in outcome ? ` (${outcome.why})` : ''}` : 'saved';
  return {
    target: null,
    skipped: status === 'skipped' && outcome?.result !== 'gone' ? data.name : null,
    outcome: `${status}: ${what}`,
  };
}

/**
 * Taken or Skip on a reminder, as a mark (a skip with no reason, which can be added later
 * from Today or History). A taken dose keeps how early or late the button was tapped.
 */
function markFromReminder(data: DoseReminderData, status: 'taken' | 'skipped', at: number): DoseMark {
  const anyTime = data.anyTime === '1';
  const due = new Date(`${data.date}T${data.time}:00`).getTime();
  return {
    id: data.doseId,
    ownerUid: data.uid,
    medicineId: data.medicineId,
    date: data.date,
    time: data.time,
    status,
    at,
    ...(status === 'taken' && !anyTime ? { minutesOffset: Math.round((at - due) / MINUTE) } : {}),
    fromReminder: true,
    ...(anyTime ? { anyTime: true } : {}),
  };
}

/** The reminder at or before now that came last, or the first if none has come yet. */
function latestReminder(list: DueReminder[]): DueReminder {
  const now = Date.now();
  return list.filter((r) => r.at.getTime() <= now).pop() ?? list[0];
}
