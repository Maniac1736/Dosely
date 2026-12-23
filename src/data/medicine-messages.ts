import type { TFunction } from '@/i18n';

import { addDays, daysBetween } from './format';
import { medicineSeed } from './medicine-seed';
import { doseLogId, doseOn, isDueOn, isStopped, weekdayOf, type LogIndex } from './schedule';
import { getTimeOfDay } from './time-of-day';
import type { Dose, Medicine } from './types';

// The caring lines, by key (the text is in the translation files, under "care"). Complete
// lines, so translators can move the numbers or amount wherever they belong.
const messages = {
  thanks: ['care.thanks.1', 'care.thanks.2', 'care.thanks.3', 'care.thanks.4', 'care.thanks.5'],
  first: ['care.first.1', 'care.first.2', 'care.first.3'],
  middle: ['care.middle.1', 'care.middle.2', 'care.middle.3'],
  midpoint: ['care.midpoint.1', 'care.midpoint.2', 'care.midpoint.3'],
  last: ['care.last.1', 'care.last.2', 'care.last.3'],
  steady: ['care.steady.1', 'care.steady.2', 'care.steady.3'],
  oneDay: ['care.oneDay.1', 'care.oneDay.2', 'care.oneDay.3'],
  ongoing: ['care.ongoing.1', 'care.ongoing.2', 'care.ongoing.3'],
  night: ['care.night.1', 'care.night.2', 'care.night.3'],
  evening: ['care.evening.1', 'care.evening.2', 'care.evening.3'],
  taper: ['care.taper.1', 'care.taper.2', 'care.taper.3'],
  asNeeded: ['care.asNeeded.1', 'care.asNeeded.2', 'care.asNeeded.3'],
  offDay: ['care.offDay.1', 'care.offDay.2', 'care.offDay.3'],
} as const;

export function pickThankYou(t: TFunction, previous: string | null): string {
  const choices = messages.thanks.map((key) => t(key)).filter((line) => line !== previous);
  return choices[Math.floor(Math.random() * choices.length)];
}

// A local calendar day advances the variant even across month and year boundaries.
function dailyPick<T>(options: readonly T[], id: string, date: string): T {
  const day = daysBetween('1970-01-01', date);
  return options[Math.abs(medicineSeed(id) + day) % options.length];
}

export function unscheduledLine(t: TFunction, medicine: Medicine, date: string): string {
  const options = medicine.schedule.type === 'asNeeded' ? messages.asNeeded : messages.offDay;
  return t(dailyPick(options, medicine.id, date));
}

// Count whole weeks directly, even for a multi-year course.
function dueDays(medicine: Medicine, calendarDays: number): number {
  const { schedule, startDate } = medicine;
  switch (schedule.type) {
    case 'daily':
      return calendarDays;
    case 'everyNDays':
      return Math.ceil(calendarDays / schedule.interval);
    case 'weekdays': {
      const first = weekdayOf(startDate);
      const extra = schedule.weekdays.filter((d) => (d - first + 7) % 7 < calendarDays % 7);
      return Math.floor(calendarDays / 7) * schedule.weekdays.length + extra.length;
    }
    case 'asNeeded':
      return 0;
  }
}

/** Only fully taken due days count. An unfinished today can still be completed. */
function takenStreak(medicine: Medicine, today: string, logs: LogIndex): number {
  let streak = 0;
  const stride = medicine.schedule.type === 'everyNDays' ? medicine.schedule.interval : 1;
  for (let date = today; date >= medicine.startDate; date = addDays(date, -stride)) {
    if (!isDueOn(medicine, date)) continue;
    let complete = true;
    for (const time of medicine.times) {
      const log = logs.get(doseLogId(medicine.id, date, time));
      if (log?.ownerUid === medicine.ownerUid && log.status === 'taken') continue;
      if (date !== today || (log?.ownerUid === medicine.ownerUid && log.status === 'skipped')) {
        return streak;
      }
      complete = false;
    }
    if (complete) streak++;
  }
  return streak;
}

function courseLine(t: TFunction, medicine: Medicine, date: string, logs: LogIndex): string {
  const { id, startDate, durationDays } = medicine;
  const day = dueDays(medicine, daysBetween(startDate, date) + 1);
  if (day === 1) return t(dailyPick(messages.first, id, date));
  if (durationDays === null) {
    const count = takenStreak(medicine, date, logs);
    if (count === 0) return t(dailyPick(messages.ongoing, id, date));
    if (count === 1) return t(dailyPick(messages.oneDay, id, date));
    const days =
      medicine.schedule.type === 'daily'
        ? t('care.days', { count })
        : t('care.scheduledDays', { count });
    return t(dailyPick(messages.steady, id, date), { days });
  }
  const total = dueDays(medicine, durationDays);
  if (day === total) return t(dailyPick(messages.last, id, date));
  const options = day === Math.ceil(total / 2) ? messages.midpoint : messages.middle;
  return t(dailyPick(options, id, date), { day, total });
}

/** Use the whole day, including other tiles, to identify the final scheduled dose. */
export function todayMedicineLines(t: TFunction, doses: Dose[], logs: LogIndex): Map<string, string> {
  const lines = new Map<string, string>();
  const courses = new Map<string, string>();
  const last = doses.at(-1);
  for (const dose of doses) {
    const { medicine, date } = dose;
    const { id } = medicine;
    if (dose.status === 'skipped' || isStopped(medicine, date)) continue;
    if (medicine.doseSteps.length) {
      const tomorrow = doseOn(medicine, addDays(date, 1));
      if (tomorrow && tomorrow !== dose.amount) {
        // The amount stays as typed (or as read from the prescription).
        lines.set(dose.id, t(dailyPick(messages.taper, id, date), { amount: tomorrow }));
        continue;
      }
    }
    // One goodnight, on the day's last dose; the other evening doses say how the course
    // is going like the rest, instead of each wishing a good night.
    if (!medicine.anyTime && dose === last && getTimeOfDay(new Date(dose.scheduledAt)) === 'Night') {
      lines.set(dose.id, t(dailyPick(messages.night, id, date)));
      continue;
    }
    const line = courses.get(id) ?? courseLine(t, medicine, date, logs);
    courses.set(id, line);
    lines.set(dose.id, line);
  }
  return lines;
}
