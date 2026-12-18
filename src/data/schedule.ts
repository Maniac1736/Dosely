import { addDays, toLocalIsoDate, toLocalIsoDateTime } from './format';
import type { Dose, DoseLogEntry, Medicine } from './types';

/** "HH:MM" on a 24-hour clock. */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
/** "YYYY-MM-DD". */
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The id of the dose log for one dose. One log per dose, so tapping twice never duplicates. */
export function doseLogId(medicineId: string, date: string, time: string): string {
  return `${medicineId}_${date}_${time}`;
}

/** Last day of the course, or null if it is ongoing. */
export function courseEndDate(medicine: Medicine): string | null {
  return medicine.durationDays === null
    ? null
    : addDays(medicine.startDate, medicine.durationDays - 1);
}

/** True if the medicine is taken on this ISO date. */
export function isActiveOn(medicine: Medicine, date: string): boolean {
  const end = courseEndDate(medicine);
  return date >= medicine.startDate && (end === null || date <= end);
}

/** Logs looked up by dose id. */
export type LogIndex = Map<string, DoseLogEntry>;

export function indexLogs(logs: DoseLogEntry[]): LogIndex {
  return new Map(logs.map((log) => [doseLogId(log.medicineId, log.date, log.time), log]));
}

function toDose(medicine: Medicine, date: string, time: string, logs: LogIndex): Dose {
  const id = doseLogId(medicine.id, date, time);
  const log = logs.get(id);
  // Ignore a log written by someone other than the medicine's owner.
  const valid = log && log.ownerUid === medicine.ownerUid ? log : undefined;
  const dose: Dose = {
    id,
    medicine,
    date,
    time,
    scheduledAt: `${date}T${time}:00`,
    status: valid?.status ?? 'pending',
  };
  if (valid?.status === 'taken' && valid.confirmedAt !== null) {
    dose.takenAt = toLocalIsoDateTime(new Date(valid.confirmedAt));
  }
  if (valid?.status === 'skipped' && valid.skipReason) {
    dose.skipReason = valid.skipReason;
    dose.skipNote = valid.skipNote;
  }
  return dose;
}

/** Every dose due on one day for these medicines, earliest first. */
export function dosesOn(medicines: Medicine[], logs: LogIndex, date: string): Dose[] {
  return medicines
    .filter((m) => isActiveOn(m, date))
    .flatMap((m) => m.times.map((time) => toDose(m, date, time, logs)))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
}

/** One person's doses on one day: only medicines they own count. */
export function memberDosesOn(
  medicines: Medicine[],
  logs: LogIndex,
  ownerUid: string,
  date: string
): Dose[] {
  return dosesOn(
    medicines.filter((m) => m.ownerUid === ownerUid),
    logs,
    date
  );
}

/** Every dose of a course from its first day up to and including `untilDate`. */
export function courseDoses(medicine: Medicine, logs: LogIndex, untilDate: string): Dose[] {
  const end = courseEndDate(medicine);
  const last = end !== null && end < untilDate ? end : untilDate;
  const doses: Dose[] = [];
  for (let date = medicine.startDate; date <= last; date = addDays(date, 1)) {
    for (const time of medicine.times) doses.push(toDose(medicine, date, time, logs));
  }
  return doses;
}

/** Today's ISO date for a time in ms. */
export function isoDateOf(now: number): string {
  return toLocalIsoDate(new Date(now));
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Reads a typed time as "HH:MM", or null if it is not a time. Accepts "9", "9:30",
 * "0930", "21:00", "9 pm" and "9:30am".
 */
export function parseTimeInput(text: string): string | null {
  const match = text
    .trim()
    .toLowerCase()
    .replace(/[\s.]/g, '')
    .match(/^(\d{1,2})(?::?(\d{2}))?(am|pm|a|p)?$/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const half = match[3];
  if (minutes > 59) return null;
  if (half) {
    if (hours < 1 || hours > 12) return null;
    if (half.startsWith('p') && hours !== 12) hours += 12;
    if (half.startsWith('a') && hours === 12) hours = 0;
  } else if (hours > 23) {
    return null;
  }
  return `${pad(hours)}:${pad(minutes)}`;
}

/** True for a real calendar date written as "YYYY-MM-DD" (so not "2026-02-30"). */
export function isValidIsoDate(text: string): boolean {
  return DATE_PATTERN.test(text) && addDays(text, 0) === text;
}
