import { formatTime, timeOfDay, toLocalIsoDate, toLocalIsoDateTime } from './format';
import { MORNING_START_HOUR } from './time-of-day';
import type { Dose } from './types';

const MINUTE_MS = 60_000;
const EARLY_CONFIRM_HOURS = 3;
const TAKEN_TOLERANCE_MINUTES = 60;

export function canMarkDose(dose: Dose, now: number): boolean {
  return dose.date <= toLocalIsoDate(new Date(now));
}

export function hasDueTime(dose: Dose): boolean {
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
export function takenTiming(minutesOffset?: number) {
  const minutes = Math.abs(minutesOffset ?? 0);
  if (minutes <= TAKEN_TOLERANCE_MINUTES) {
    return { label: 'Taken', color: 'successText' } as const;
  }
  const duration = minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 30) / 2} h`;
  return (minutesOffset ?? 0) < 0
    ? { label: `Taken ${duration} early`, color: 'textSecondary' } as const
    : { label: `Taken ${duration} late`, color: 'warningText' } as const;
}

/** An old after-midnight tap could have meant either evening. Never move or erase it. */
export function legacyOvernightTime(dose: Dose, confirmedAt: number): string | undefined {
  const logged = new Date(confirmedAt);
  if (
    logged.getHours() < MORNING_START_HOUR &&
    toLocalIsoDate(logged) === dose.date &&
    timeOfDay(dose.scheduledAt) === 'Night'
  ) {
    return formatTime(toLocalIsoDateTime(logged));
  }
}

export function takenStatus(dose: Dose, now: number) {
  if (dose.legacyOvernightTime && now < new Date(dose.scheduledAt).getTime()) {
    return {
      label: `Logged at ${dose.legacyOvernightTime}. Check the date.`,
      color: 'textSecondary',
      review: true,
    } as const;
  }
  return { ...takenTiming(dose.minutesOffset), review: false };
}
