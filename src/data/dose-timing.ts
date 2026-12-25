import type { TFunction } from '@/i18n';

import { addDays, timeOfDay, toLocalIsoDate } from './format';
import { MORNING_START_HOUR } from './time-of-day';
import type { Dose, DoseLogEntry } from './types';

const MINUTE_MS = 60_000;
const EARLY_CONFIRM_HOURS = 3;
const TAKEN_TOLERANCE_MINUTES = 60;

/** A dose at 5 PM or later: the evening and night doses shown on the Night tile. */
function isEveningTime(time: string): boolean {
  return timeOfDay(`0000-00-00T${time.slice(0, 5)}:00`) === 'Night';
}

/**
 * A dose can be marked once its day has started. Before 5 AM the night still belongs to
 * yesterday, so this evening's doses can't be marked yet: a tap at 2 AM is always for last
 * night, never for tonight. Any-time doses have no evening to mix up (their 23:59 is only a
 * placeholder), so today's can be marked from midnight, e.g. from a 12:30 AM reminder.
 */
export function canMarkDose(
  dose: Pick<Dose, 'date' | 'time'> & { medicine: Pick<Dose['medicine'], 'anyTime'> },
  now: number
): boolean {
  const at = new Date(now);
  const today = toLocalIsoDate(at);
  if (dose.date < today) return true;
  if (dose.date > today) return false;
  if (dose.medicine.anyTime) return true;
  return at.getHours() >= MORNING_START_HOUR || !isEveningTime(dose.time);
}

export function hasDueTime(dose: Pick<Dose, 'medicine'>): boolean {
  return !dose.medicine.anyTime && dose.medicine.schedule.type !== 'asNeeded';
}

export function needsEarlyConfirmation(dose: Dose, now: number): boolean {
  return hasDueTime(dose) && canMarkDose(dose, now) &&
    new Date(dose.scheduledAt).getTime() - now > EARLY_CONFIRM_HOURS * 60 * MINUTE_MS;
}

/** Signed whole minutes at the tap, independent of when Firestore receives the write. */
export function doseMinutesOffset(dose: Dose, takenAt: number): number {
  const elapsed = takenAt - new Date(dose.scheduledAt).getTime();
  return Math.round(elapsed / MINUTE_MS);
}

/** Keep the actual offset in the log. Round to half-hours only for display. */
export function takenTiming(t: TFunction, minutesOffset?: number) {
  const minutes = Math.abs(minutesOffset ?? 0);
  if (minutes <= TAKEN_TOLERANCE_MINUTES) {
    return { label: t('doseTiming.taken'), color: 'successText' } as const;
  }
  const hours = Math.round(minutes / 30) / 2;
  const duration =
    minutes < 60
      ? t('units.minutesShort', { count: minutes })
      : t('units.hoursShort', { hours: String(hours) });
  return (minutesOffset ?? 0) < 0
    ? ({ label: t('doseTiming.early', { duration }), color: 'textSecondary' } as const)
    : ({ label: t('doseTiming.late', { duration }), color: 'warningText' } as const);
}

/** When the button was tapped: from the saved offset if there is one, else the server time. */
function tappedAt(log: DoseLogEntry): number | null {
  if (log.minutesOffset != null) {
    return new Date(`${log.date}T${log.time.slice(0, 5)}:00`).getTime() + log.minutesOffset * MINUTE_MS;
  }
  return log.confirmedAt;
}

/**
 * A log saved by an older version of the app for LAST night's evening dose, under today's
 * date: an evening dose of day D, tapped between midnight and 5 AM on D itself. It belongs
 * to the night before, so it never counts for D (see moveMisdatedLogs, which moves it).
 * Never for an any-time medicine: its 23:59 is a placeholder, so a tap at 12:30 AM on D is
 * really for D (e.g. from a reminder set for 12:30 AM).
 */
export function isMisdatedNightLog(log: DoseLogEntry, anyTime = false): boolean {
  if (anyTime || !isEveningTime(log.time) || log.time.length !== 5) return false;
  const tap = tappedAt(log);
  if (tap === null) return false;
  const at = new Date(tap);
  return toLocalIsoDate(at) === log.date && at.getHours() < MORNING_START_HOUR;
}

/** The date a misdated night log really belongs to. */
export function previousNight(log: DoseLogEntry): string {
  return addDays(log.date, -1);
}

/** The minutes offset of a moved log, against last night's due time. */
export function offsetForPreviousNight(log: DoseLogEntry): number | undefined {
  const tap = tappedAt(log);
  if (tap === null || log.status !== 'taken') return undefined;
  const due = new Date(`${previousNight(log)}T${log.time}:00`).getTime();
  return Math.round((tap - due) / MINUTE_MS);
}
