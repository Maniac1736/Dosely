import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

/**
 * Doses snoozed on this phone, and until when (ms). Saved on the device, so rescheduling
 * never drops one and a snooze from a notification's button (with the app closed) is seen
 * when the app opens. Also kept in memory, so a dose's status can be worked out without
 * waiting: a snoozed dose counts as still to take until its snooze time plus the grace
 * period (see data/dose-status), not missed while its reminder is still to come back.
 */

const SNOOZES_KEY = 'dosely.doseSnoozes';
/** A day later a snooze no longer matters. */
const KEEP_MS = 24 * 60 * 60_000;

let cache: Record<string, number> = {};
const listeners = new Set<() => void>();

function sameSnoozes(a: Record<string, number>, b: Record<string, number>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
}

function setCache(next: Record<string, number>): void {
  if (sameSnoozes(cache, next)) return;
  cache = next;
  for (const listener of listeners) listener();
}

function recent(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {};
  const since = Date.now() - KEEP_MS;
  return Object.fromEntries(
    Object.entries(value).filter((e): e is [string, number] => typeof e[1] === 'number' && e[1] > since)
  );
}

/** The saved snoozes (and the in-memory copy brought up to date with them). */
export async function readSnoozes(): Promise<Record<string, number>> {
  try {
    const saved = recent(JSON.parse((await AsyncStorage.getItem(SNOOZES_KEY)) ?? '{}'));
    setCache(saved);
    return saved;
  } catch {
    return cache;
  }
}

export async function saveSnooze(doseId: string, at: number): Promise<void> {
  const next = { ...(await readSnoozes()), [doseId]: at };
  setCache(next);
  await AsyncStorage.setItem(SNOOZES_KEY, JSON.stringify(next));
}

/** Forgets every snooze, e.g. on log out. */
export async function forgetSnoozes(): Promise<void> {
  setCache({});
  await AsyncStorage.removeItem(SNOOZES_KEY).catch(() => {});
}

/** Until when (ms) this dose is snoozed on this phone, if it is. Synchronous. */
export function snoozedUntil(doseId: string): number | undefined {
  return cache[doseId];
}

/** Called whenever the snoozes change (see useNow, which then ticks). */
export function onSnoozesChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Loaded at start-up (Today waits for it), and again when the app comes back (a
// notification's Snooze may have been tapped meanwhile).
const loaded = readSnoozes().then(() => {});
export function snoozesReady(): Promise<void> {
  return loaded;
}
AppState.addEventListener('change', (state) => {
  if (state === 'active') void readSnoozes();
});
