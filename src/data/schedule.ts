import type { TFunction } from '@/i18n';

import { doseMinutesOffset, hasDueTime, isMisdatedNightLog } from './dose-timing';
import {
  addDays,
  daysBetween,
  formatHourMinute,
  formatShortDay,
  formatTime,
  toLocalIsoDate,
  weekdayName,
} from './format';
import { joinWords } from './join-words';
import type { Dose, DoseLogEntry, DoseStep, Medicine, Schedule } from './types';

/** "HH:MM" on a 24-hour clock. */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
/** A when-needed dose's moment, "HH:MM:SS". */
export const SECONDS_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
/** "YYYY-MM-DD". */
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The id of the dose log for one dose. One log per dose, so tapping twice never duplicates. */
export function doseLogId(medicineId: string, date: string, time: string): string {
  return `${medicineId}_${date}_${time}`;
}

/** Calendar last day of the course (start + days - 1), or null if it is ongoing. */
export function courseEndDate(medicine: Pick<Medicine, 'startDate' | 'durationDays'>): string | null {
  return medicine.durationDays === null
    ? null
    : addDays(medicine.startDate, medicine.durationDays - 1);
}

/**
 * Times saved for a medicine taken "any time of day": the last minutes of the day, one per
 * dose, so its doses stay "to take" all day and only count as missed once the day is over.
 */
export const ANY_TIME_SLOTS = ['23:54', '23:55', '23:56', '23:57', '23:58', '23:59'];

/** The placeholder times for taking it any time of day, `count` times (1 to 6). */
export function anyTimeSlots(count: number): string[] {
  const n = Math.min(ANY_TIME_SLOTS.length, Math.max(1, Math.round(count)));
  return ANY_TIME_SLOTS.slice(ANY_TIME_SLOTS.length - n);
}

/** A dose's time for people: "9:00 PM", or "Any time" for an any-time medicine. */
export function doseTimeLabel(t: TFunction, dose: Dose): string {
  return dose.medicine.anyTime ? t('schedule.anyTime') : formatTime(t, dose.scheduledAt);
}

/** "8:00 AM, 9:00 PM", "Any time of day", "Twice a day, any time", or "When needed". */
export function medicineTimesLabel(
  t: TFunction,
  medicine: Pick<Medicine, 'anyTime' | 'times' | 'schedule'>
): string {
  if (medicine.schedule.type === 'asNeeded') return t('schedule.whenNeeded');
  if (medicine.anyTime) {
    const n = medicine.times.length;
    return n <= 1 ? t('schedule.anyTimeOfDay') : t('schedule.timesADayAnyTime', { count: n });
  }
  return medicine.times.map((time) => formatHourMinute(t, time)).join(t('list.separator'));
}

/** Day of the week of an ISO date: 0 Sunday to 6 Saturday. */
export function weekdayOf(isoDate: string): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).getDay();
}

/** The fields that decide which days a dose is due. */
export type DueFields = Pick<Medicine, 'startDate' | 'durationDays' | 'schedule'>;

/**
 * True if a dose of this medicine is due on this ISO date: inside the course (from the
 * start date, for durationDays days unless it is ongoing) and on one of its schedule's days.
 * "Only when needed" medicines are never due, so they are never missed. The one place that
 * decides this: Today, Family, member detail, History and course ends all use it.
 */
export function isDueOn(medicine: DueFields, date: string): boolean {
  if (date < medicine.startDate) return false;
  const end = courseEndDate(medicine);
  if (end !== null && date > end) return false;
  const { schedule } = medicine;
  switch (schedule.type) {
    case 'daily':
      return true;
    case 'everyNDays':
      return daysBetween(medicine.startDate, date) % Math.max(1, schedule.interval) === 0;
    case 'weekdays':
      return schedule.weekdays.includes(weekdayOf(date));
    case 'asNeeded':
      return false;
  }
}

/**
 * The last day a dose is due, or null if the course is ongoing. This is when a course
 * really ends: "Mon, Wed and Fri for 10 days" may end before its tenth day. For "only when
 * needed", the last day of the course.
 */
export function lastDueDate(medicine: DueFields): string | null {
  const end = courseEndDate(medicine);
  if (end === null || medicine.schedule.type === 'asNeeded') return end;
  for (let date = end; date >= medicine.startDate; date = addDays(date, -1)) {
    if (isDueOn(medicine, date)) return date;
  }
  return end;
}

/** The first day on or after `from` that a dose is due, or null if there is none. */
export function nextDueDate(medicine: DueFields, from: string): string | null {
  if (medicine.schedule.type === 'asNeeded') return null;
  const start = from > medicine.startDate ? from : medicine.startDate;
  const end = courseEndDate(medicine);
  // Every pattern repeats within 30 days, so looking a little further is enough.
  for (let i = 0; i <= 31; i++) {
    const date = addDays(start, i);
    if (end !== null && date > end) return null;
    if (isDueOn(medicine, date)) return date;
  }
  return null;
}

/** "Next: tomorrow", "Next: Sunday" (within a week) or "Next: 3 Jan". Null if none is left. */
export function nextDueLabel(t: TFunction, medicine: DueFields, today: string): string | null {
  const next = nextDueDate(medicine, addDays(today, 1));
  if (next === null) return null;
  const gap = daysBetween(today, next);
  if (gap === 1) return t('schedule.nextTomorrow');
  if (gap < 7) return t('schedule.next', { when: weekdayName(t, weekdayOf(next), 'long') });
  return t('schedule.next', { when: formatShortDay(t, next) });
}

/** True for a schedule that is every day (daily, or all seven weekdays). */
export function isEveryDay(schedule: Schedule): boolean {
  return schedule.type === 'daily' || (schedule.type === 'weekdays' && schedule.weekdays.length === 7);
}

/** "Every day", "Every other day", "Every 3 days", "Every Mon, Wed and Fri", "Every Sunday". */
export function scheduleLabel(t: TFunction, schedule: Schedule): string {
  switch (schedule.type) {
    case 'daily':
      return t('schedule.everyDay');
    case 'everyNDays':
      return schedule.interval === 2
        ? t('schedule.everyOtherDay')
        : t('schedule.everyNDays', { count: schedule.interval });
    case 'weekdays': {
      if (schedule.weekdays.length === 7) return t('schedule.everyDay');
      if (schedule.weekdays.length === 1) {
        return t('schedule.everyWeekday', { day: weekdayName(t, schedule.weekdays[0], 'long') });
      }
      // Monday first, as people read a week.
      const names = [1, 2, 3, 4, 5, 6, 0]
        .filter((d) => schedule.weekdays.includes(d))
        .map((d) => weekdayName(t, d, 'short'));
      return t('schedule.everyWeekdays', { days: joinWords(t, names) });
    }
    case 'asNeeded':
      return t('schedule.onlyWhenNeeded');
  }
}

/**
 * The amount to show next to the name where no single day is meant (lists, History):
 * the single dose, or "2 tablets to half a tablet" for a changing dose.
 */
export function strengthLabel(
  t: TFunction,
  medicine: Pick<Medicine, 'strength' | 'doseSteps'>
): string {
  // Amounts stay as typed (or as read from the prescription).
  const steps = medicine.doseSteps;
  if (steps.length === 0) return medicine.strength;
  const first = steps[0].amount;
  const last = steps[steps.length - 1].amount;
  return first === last ? first : t('schedule.amountRange', { first, last });
}

/** Which dose step a date falls in, counting calendar days from the start. Null without steps. */
export function stepOn(
  medicine: Pick<Medicine, 'startDate' | 'doseSteps'>,
  date: string
): { index: number; dayInStep: number; step: DoseStep } | null {
  let day = daysBetween(medicine.startDate, date);
  if (day < 0) return null;
  for (const [index, step] of medicine.doseSteps.entries()) {
    if (day < step.days) return { index, dayInStep: day + 1, step };
    day -= step.days;
  }
  return null;
}

/**
 * The amount for a date inside the course, whether or not a dose is due that day: the step's
 * amount with dose steps, otherwise the single dose ("" if none was given). Null outside the
 * course.
 */
export function amountOn(
  medicine: Pick<Medicine, 'startDate' | 'durationDays' | 'doseSteps' | 'strength'>,
  date: string
): string | null {
  const end = courseEndDate(medicine);
  if (date < medicine.startDate || (end !== null && date > end)) return null;
  if (medicine.doseSteps.length === 0) return medicine.strength;
  return stepOn(medicine, date)?.step.amount ?? null;
}

/**
 * The amount to take on a date, or null if no dose is due that day. The one place that
 * decides the dose shown, so a changing (tapering) dose is right everywhere.
 */
export function doseOn(medicine: Medicine, date: string): string | null {
  return isDueOn(medicine, date) ? amountOn(medicine, date) : null;
}

/**
 * For a changing dose on a given day: "2 tablets today (day 2 of 3), then 1 tablet for 5
 * days", and on the first due day of a new step "Dose changes today: now 1 tablet" (with
 * "every other day", a step may start on a day without a dose). Null for a medicine
 * without dose steps, or outside the course.
 */
export function stepProgress(
  t: TFunction,
  medicine: DueFields & Pick<Medicine, 'doseSteps'>,
  date: string
): { line: string; change: string | null } | null {
  const at = stepOn(medicine, date);
  if (!at) return null;
  const next = medicine.doseSteps[at.index + 1];
  // Amounts stay as typed (or as read from the prescription).
  const where = t('steps.today', { amount: at.step.amount, day: at.dayInStep, total: at.step.days });
  const line = next
    ? t('steps.then', { where, amount: next.amount, count: next.days })
    : t('steps.lastStep', { where });
  // The first due day of this step: no earlier day in it had a dose.
  let firstDue = at.index > 0;
  for (let day = 1; firstDue && day < at.dayInStep; day++) {
    if (isDueOn(medicine, addDays(date, -day))) firstDue = false;
  }
  const change = firstDue ? t('steps.changesToday', { amount: at.step.amount }) : null;
  return { line, change };
}

/** The day "Stop taking" was tapped (local date), or null if it was never stopped. */
export function stoppedOn(medicine: Pick<Medicine, 'stoppedAt'>): string | null {
  return medicine.stoppedAt === null ? null : toLocalIsoDate(new Date(medicine.stoppedAt));
}

/** True once a stopped medicine's stop day has come. */
export function isStopped(medicine: Pick<Medicine, 'stoppedAt'>, today: string): boolean {
  const day = stoppedOn(medicine);
  return day !== null && day <= today;
}

/**
 * Still being taken (or not started yet): not stopped, and its course has not ended. A
 * course ends on its last due day. What Today, Profile and Family count as current.
 */
export function isActive(medicine: Medicine, today: string): boolean {
  if (isStopped(medicine, today)) return false;
  const end = lastDueDate(medicine);
  return end === null || end >= today;
}

/**
 * A dose a stopped medicine no longer has: one still to take on or after its stop day
 * (doses already taken or skipped that day stay in its history).
 */
function droppedByStop(medicine: Medicine, date: string, logs: LogIndex, time: string): boolean {
  const day = stoppedOn(medicine);
  if (day === null || date < day) return false;
  const log = logs.get(doseLogId(medicine.id, date, time));
  return !log || log.ownerUid !== medicine.ownerUid;
}

/**
 * A dose that was already due when the medicine was added, on the day it was added (e.g. the
 * 8:00 AM dose of a prescription added at 5 PM). The app could not have reminded anyone
 * about it, so it is left out instead of counting as missed. One that was marked anyway
 * stays. Earlier days of a course started in the past still show, so they can be logged.
 */
function beforeAdded(medicine: Medicine, date: string, logs: LogIndex, time: string): boolean {
  const added = medicine.createdAt;
  if (added === null || date !== toLocalIsoDate(new Date(added))) return false;
  if (new Date(`${date}T${time}:00`).getTime() >= added) return false;
  const log = logs.get(doseLogId(medicine.id, date, time));
  return !log || log.ownerUid !== medicine.ownerUid;
}

/** A dose the medicine does not have after all: see droppedByStop and beforeAdded. */
function dropped(medicine: Medicine, date: string, logs: LogIndex, time: string): boolean {
  return droppedByStop(medicine, date, logs, time) || beforeAdded(medicine, date, logs, time);
}

/** Logs looked up by dose id. */
export type LogIndex = Map<string, DoseLogEntry>;

/**
 * A log only counts for the date it belongs to: one an older version saved for last
 * night's evening dose under today's date is left out, so tonight's dose stays to take.
 */
export function indexLogs(logs: DoseLogEntry[], anyTimeIds: ReadonlySet<string> = new Set()): LogIndex {
  return new Map(
    logs
      .filter((log) => !isMisdatedNightLog(log, anyTimeIds.has(log.medicineId)))
      .map((log) => [doseLogId(log.medicineId, log.date, log.time), log])
  );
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
    // "HH:MM" for set times, "HH:MM:SS" for the moment a when-needed dose was taken.
    scheduledAt: `${date}T${time.length === 5 ? `${time}:00` : time}`,
    amount: amountOn(medicine, date) ?? medicine.strength,
    status: valid?.status ?? 'pending',
  };
  if (valid?.status === 'taken' && hasDueTime(dose)) {
    // Older logs have only the server confirmation time.
    dose.minutesOffset = valid.minutesOffset;
    if (valid.minutesOffset == null && valid.confirmedAt != null) {
      dose.minutesOffset = doseMinutesOffset(dose, valid.confirmedAt);
    }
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
    .filter((m) => isDueOn(m, date))
    .flatMap((m) =>
      m.times
        .filter((time) => !dropped(m, date, logs, time))
        .map((time) => toDose(m, date, time, logs))
    )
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

/**
 * The doses logged for a medicine, oldest first, optionally on one day only. For "only when
 * needed" medicines these are the times "Took one now" was tapped.
 */
export function loggedDoses(medicine: Medicine, logs: LogIndex, date?: string): Dose[] {
  return [...logs.values()]
    .filter(
      (log) =>
        log.medicineId === medicine.id &&
        log.ownerUid === medicine.ownerUid &&
        (date === undefined || log.date === date)
    )
    .map((log) => toDose(medicine, log.date, log.time, logs))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
}

/**
 * A dose of an "only when needed" medicine at this moment, to the second, for "Took one
 * now": every tap is a dose of its own, however many there are in a day.
 */
export function takenNowDose(medicine: Medicine, logs: LogIndex, now: number): Dose {
  const at = new Date(now);
  const time = `${pad(at.getHours())}:${pad(at.getMinutes())}:${pad(at.getSeconds())}`;
  return toDose(medicine, toLocalIsoDate(at), time, logs);
}

/**
 * Every dose of a course from its first day up to and including `untilDate`: the due ones
 * (taken, skipped or not), plus any logged on a day that is no longer due because the
 * schedule changed later, so past logs always still count. For "only when needed", just
 * the logged doses.
 */
export function courseDoses(medicine: Medicine, logs: LogIndex, untilDate: string): Dose[] {
  const logged = loggedDoses(medicine, logs).filter((d) => d.date <= untilDate);
  if (medicine.schedule.type === 'asNeeded') return logged;
  const end = courseEndDate(medicine);
  const last = end !== null && end < untilDate ? end : untilDate;
  const doses: Dose[] = [];
  for (let date = medicine.startDate; date <= last; date = addDays(date, 1)) {
    if (isDueOn(medicine, date)) {
      for (const time of medicine.times) {
        if (!dropped(medicine, date, logs, time)) doses.push(toDose(medicine, date, time, logs));
      }
    }
  }
  const ids = new Set(doses.map((d) => d.id));
  return [...doses, ...logged.filter((d) => !ids.has(d.id))].sort((a, b) =>
    a.scheduledAt.localeCompare(b.scheduledAt)
  );
}

/** Today's ISO date for a time in ms. */
export function isoDateOf(now: number): string {
  return toLocalIsoDate(new Date(now));
}

const pad = (n: number) => String(n).padStart(2, '0');

/** True for a real calendar date written as "YYYY-MM-DD" (so not "2026-02-30"). */
export function isValidIsoDate(text: string): boolean {
  return DATE_PATTERN.test(text) && addDays(text, 0) === text;
}
