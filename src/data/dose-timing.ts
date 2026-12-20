import { toLocalIsoDate } from './format';
import type { Dose } from './types';

const MINUTE_MS = 60_000;
const EARLY_CONFIRM_HOURS = 3;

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
