import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { AppState } from 'react-native';

import { liteDb } from '@/lib/firebase';
import { auth } from '@/lib/firebase-auth';

import { doseLogFields } from './dose-log';
import { toMedicine } from './firestore-docs';
import { dosesOn } from './schedule';
import type { SkipDetails, SkipReason } from './skip-reasons';
import type { Dose, DoseLogEntry } from './types';

/**
 * Doses marked taken or skipped on this phone, saved on the device first and then sent to
 * Firestore. Every way of marking a dose goes through here (see logDoseAction in
 * data/dose-reminders): Today's buttons, the in-app reminder, and a reminder's Taken and
 * Skip, also with the app in the background or closed.
 *
 * Until the app's listener has the log, the mark stands in for it (family-data lays the
 * marks over the logs), so Today, Family and History show the dose as marked straight away,
 * whatever the listener is still waiting for. A mark that can't be sent yet (no network, or
 * the login not read yet with the app closed) waits on the phone, and goes when the app
 * opens or comes back.
 */

export type DoseMark = {
  /** The dose's id, which is also its log's id. */
  id: string;
  ownerUid: string;
  medicineId: string;
  date: string;
  time: string;
  status: 'taken' | 'skipped';
  /** When it was tapped (ms). */
  at: number;
  minutesOffset?: number;
  skipReason?: SkipReason;
  skipNote?: string;
  /**
   * From a reminder's Taken or Skip: a log already there stands (the dose was marked
   * elsewhere first), and a medicine taken any time of day logs the day's first dose not
   * marked yet (`anyTime`), worked out when it is sent.
   */
  fromReminder?: boolean;
  anyTime?: boolean;
  /** When Firestore had it (ms); unset while it is still to send. */
  sentAt?: number;
};

const KEY = 'dosely.dose.marks';
/** A mark not sent by then is dropped: the dose is long past. */
const KEEP_UNSENT_MS = 3 * 24 * 60 * 60_000;
/** A sent mark the listener never confirms (changed elsewhere since) goes by then anyway. */
const KEEP_SENT_MS = 6 * 60 * 60_000;
/** A snapshot from the server this long after the send has the log, if it still stands. */
const SETTLE_MS = 3000;
/** One send waits this long at most (no network, say), then waits for the next try. */
const SEND_TIMEOUT_MS = 20_000;

/** Keyed by id, except a reminder's any-time mark, until its dose is worked out. */
type Marks = Record<string, DoseMark>;

let cache: Marks = {};
const listeners = new Set<() => void>();

function setCache(next: Marks): void {
  cache = next;
  for (const listener of listeners) listener();
}

function recent(value: unknown): Marks {
  if (!value || typeof value !== 'object') return {};
  const now = Date.now();
  return Object.fromEntries(
    Object.entries(value as Marks).filter(
      ([, m]) =>
        m &&
        typeof m.id === 'string' &&
        typeof m.at === 'number' &&
        (m.sentAt ? m.sentAt > now - KEEP_SENT_MS : m.at > now - KEEP_UNSENT_MS)
    )
  );
}

/** Reads and writes go one at a time, so two changes never drop each other. */
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => {});
  return next;
}

async function readSaved(): Promise<Marks> {
  try {
    return recent(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}'));
  } catch {
    return cache;
  }
}

function update(change: (current: Marks) => Marks): Promise<void> {
  return inOrder(async () => {
    const next = change(await readSaved());
    setCache(next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  });
}

/** Loaded at start-up: Today waits for it, so a dose marked with the app closed never looks open. */
const loaded = inOrder(async () => setCache(await readSaved()));
export function marksReady(): Promise<void> {
  return loaded;
}

// Read again when the app comes back: a reminder's button may have been handled meanwhile.
AppState.addEventListener('change', (state) => {
  if (state === 'active') void inOrder(async () => setCache(await readSaved()));
});

/** Every mark on this phone. Synchronous. */
export function doseMarks(): DoseMark[] {
  return Object.values(cache);
}

/** Called whenever the marks change. */
export function onMarksChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const keyOf = (mark: DoseMark) => (mark.anyTime && mark.fromReminder ? `${mark.id}@${mark.at}` : mark.id);

export function saveMark(mark: DoseMark): Promise<void> {
  return update((current) => ({ ...current, [keyOf(mark)]: mark }));
}

/** Drops the marks for these doses, e.g. on Undo (the dose is open again at once). */
export function dropMarks(doseIds: string[]): Promise<void> {
  const ids = new Set(doseIds);
  if (!Object.values(cache).some((m) => ids.has(m.id))) return Promise.resolve();
  return update((current) =>
    Object.fromEntries(Object.entries(current).filter(([, m]) => !ids.has(m.id)))
  );
}

/** Forgets every mark, e.g. on log out. */
export function dropAllMarks(): Promise<void> {
  return inOrder(async () => {
    setCache({});
    await AsyncStorage.removeItem(KEY).catch(() => {});
  });
}

/** A mark from Today or the in-app reminder, once the same rules as any log allow it. */
export function markFromDose(
  uid: string,
  dose: Dose,
  status: 'taken' | 'skipped',
  skip?: SkipDetails | null,
  at = Date.now()
): DoseMark {
  // Throws for someone else's dose, or one whose day hasn't started (see data/dose-log).
  const { id, fields } = doseLogFields(uid, dose, status, skip, at);
  return { ...(fields as Omit<DoseMark, 'id' | 'at'>), id, at };
}

/**
 * The marks of this person as logs, laid over the listener's (a mark wins until the
 * listener has its log). A reminder's any-time mark not sent yet counts only if its dose
 * has no log.
 */
export function withMarks(logs: DoseLogEntry[], uid: string | null, marks: DoseMark[]): DoseLogEntry[] {
  const mine = marks.filter((m) => m.ownerUid === uid);
  if (mine.length === 0) return logs;
  const byId = new Map(logs.map((l) => [l.id, l]));
  for (const mark of mine) {
    if (mark.anyTime && mark.fromReminder && !mark.sentAt && byId.has(mark.id)) continue;
    byId.set(mark.id, {
      id: mark.id,
      ownerUid: mark.ownerUid,
      medicineId: mark.medicineId,
      date: mark.date,
      time: mark.time,
      status: mark.status,
      confirmedAt: mark.at,
      minutesOffset: mark.minutesOffset,
      skipReason: mark.skipReason ?? null,
      skipNote: mark.skipNote ?? '',
    });
  }
  return [...byId.values()];
}

/**
 * The listener has a snapshot from the server: sent marks it confirms go, and so do those
 * it no longer has a reason to keep (changed or undone elsewhere since they were sent).
 */
export function settleMarks(logs: DoseLogEntry[], at = Date.now()): void {
  const byId = new Map(logs.map((l) => [l.id, l]));
  const done = (m: DoseMark) =>
    m.sentAt !== undefined && (byId.get(m.id)?.status === m.status || at > m.sentAt + SETTLE_MS);
  if (!Object.values(cache).some(done)) return;
  void update((current) => Object.fromEntries(Object.entries(current).filter(([, m]) => !done(m))));
}

/**
 * What sending a mark did:
 * - sent: Firestore has it (`id` and `time` are the dose it was logged for)
 * - gone: nothing to log any more (already logged elsewhere, or the medicine changed);
 *   `dayIds` for an any-time medicine whose doses that day are now all marked
 * - later: it couldn't be sent now, and waits on the phone
 */
export type SendOutcome =
  | { result: 'sent'; key: string; id: string; time: string; dayDone: string[] }
  | { result: 'gone'; key: string; id: string; dayDone: string[]; why: string }
  | { result: 'later'; key: string; id: string; why: string };

const FAMILY_CACHE = new Map<string, string>();
async function familyIdOf(uid: string): Promise<string | null> {
  const known = FAMILY_CACHE.get(uid);
  if (known) return known;
  const familyId = (await getDoc(doc(liteDb, 'users', uid))).data()?.familyId;
  if (typeof familyId !== 'string' || !familyId) return null;
  FAMILY_CACHE.set(uid, familyId);
  return familyId;
}

/** Errors that sending again won't fix. */
const FINAL = new Set(['permission-denied', 'invalid-argument', 'failed-precondition', 'not-found']);

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    work,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timed out')), ms)),
  ]);
}

async function sendOne(key: string, mark: DoseMark): Promise<SendOutcome> {
  const familyId = await familyIdOf(mark.ownerUid);
  if (!familyId) return { result: 'gone', key, id: mark.id, dayDone: [], why: 'no family' };
  const logRef = (id: string) => doc(liteDb, 'families', familyId, 'doseLogs', id);
  const isLogged = async (id: string) => (await getDoc(logRef(id))).exists();

  let target = mark;
  let dayDone: string[] = [];
  if (mark.fromReminder && mark.anyTime) {
    // Its doses are alike: log the day's first one not marked yet.
    const snap = await getDoc(doc(liteDb, 'families', familyId, 'medicines', mark.medicineId));
    const medicine = snap.exists() ? toMedicine(snap as unknown as QueryDocumentSnapshot) : null;
    const day =
      medicine && medicine.ownerUid === mark.ownerUid
        ? dosesOn([medicine], new Map(), mark.date).sort((a, b) => a.time.localeCompare(b.time))
        : [];
    const logged = await Promise.all(day.map((d) => isLogged(d.id)));
    const open = day.filter((_, i) => !logged[i]);
    const all = day.map((d) => d.id);
    if (open.length === 0) {
      return { result: 'gone', key, id: mark.id, dayDone: all, why: 'every dose that day is logged' };
    }
    target = { ...mark, id: open[0].id, time: open[0].time };
    dayDone = open.length === 1 ? all : [];
  } else if (mark.fromReminder && (await isLogged(mark.id))) {
    // Marked on Today or another phone first: that log stands.
    return { result: 'gone', key, id: mark.id, dayDone: [], why: 'already logged' };
  }

  const fields: Record<string, unknown> = {
    ownerUid: target.ownerUid,
    medicineId: target.medicineId,
    date: target.date,
    time: target.time,
    status: target.status,
    ...(target.minutesOffset !== undefined ? { minutesOffset: target.minutesOffset } : {}),
    ...(target.skipReason ? { skipReason: target.skipReason, skipNote: target.skipNote ?? '' } : {}),
    confirmedAt: serverTimestamp(),
  };
  await setDoc(logRef(target.id), fields);
  // Undone while it was on its way: undo it again.
  const stillThere = Object.values(cache).some((m) => m.id === mark.id && m.at === mark.at);
  if (!stillThere) {
    await deleteDoc(logRef(target.id)).catch(() => {});
    return { result: 'gone', key, id: target.id, dayDone: [], why: 'undone meanwhile' };
  }
  return { result: 'sent', key, id: target.id, time: target.time, dayDone };
}

let sending: Promise<SendOutcome[]> = Promise.resolve([]);

/**
 * Sends this person's marks not sent yet, one run at a time (a run asked for meanwhile
 * goes after it, so a new mark is never missed). Nothing goes if someone else is logged in,
 * or nobody is yet (it waits for them). Never throws.
 */
export function sendMarks(uid: string): Promise<SendOutcome[]> {
  const run = async (): Promise<SendOutcome[]> => {
    await marksReady();
    // With the app closed, the saved login is still being read.
    await auth.authStateReady();
    const todo = Object.entries(cache).filter(([, m]) => m.ownerUid === uid && !m.sentAt);
    if (todo.length === 0) return [];
    if (auth.currentUser?.uid !== uid) {
      console.log(`[Dosely] ${todo.length} dose mark(s) wait: not logged in yet`);
      return todo.map(([key, m]) => ({ result: 'later', key, id: m.id, why: 'not logged in yet' }) as const);
    }
    const outcomes: SendOutcome[] = [];
    for (const [key, mark] of todo) {
      let outcome: SendOutcome;
      try {
        outcome = await withTimeout(sendOne(key, mark), SEND_TIMEOUT_MS);
      } catch (e) {
        const code = (e as { code?: string } | null)?.code ?? '';
        const why = e instanceof Error ? e.message : String(e);
        outcome = FINAL.has(code)
          ? { result: 'gone', key, id: mark.id, dayDone: [], why: `refused: ${code}` }
          : { result: 'later', key, id: mark.id, why };
        console.warn(`Dose ${mark.id} not sent (${outcome.result}): ${why}`);
      }
      outcomes.push(outcome);
      // One line per send in every build (adb logcat, tag ReactNativeJS), to check the
      // core feature on a real phone.
      console.log(`[Dosely] dose ${mark.status} ${outcome.id}: ${outcome.result}${'why' in outcome ? ` (${outcome.why})` : ''}`);
      if (outcome.result === 'later') continue;
      const done = outcome;
      await update((current) => {
        const rest = { ...current };
        const saved = rest[key];
        delete rest[key];
        // Undone meanwhile, or nothing to log: the mark goes. Sent: it stays (under its
        // dose's id) until the listener has the log.
        if (done.result === 'sent' && saved) {
          rest[done.id] = { ...saved, id: done.id, time: done.time, sentAt: Date.now() };
        }
        return rest;
      });
    }
    return outcomes;
  };
  const next = sending.then(run, run);
  sending = next.catch(() => []);
  return next;
}

/** Whether a mark of this person is still waiting to be sent. Synchronous. */
export function hasUnsentMarks(uid: string): boolean {
  return Object.values(cache).some((m) => m.ownerUid === uid && !m.sentAt);
}
