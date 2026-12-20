import { addDays, daysBetween } from './format';
import { medicineSeed } from './medicine-seed';
import { doseLogId, doseOn, isDueOn, isStopped, weekdayOf, type LogIndex } from './schedule';
import { getTimeOfDay } from './time-of-day';
import type { Dose, Medicine } from './types';

// Complete lines so translators can move the numbers or amount wherever they belong.
const messages = {
  thanks: [
    'Done! Thanks for checking in.',
    "That's it for this one.",
    'Shabash!',
    'Jaldi theek ho jao!',
    'All logged. A little win for today.',
  ],
  first: [
    "Day 1. We're here with you.",
    'Day 1. A fresh start.',
    'Day 1. One day at a time.',
  ],
  middle: [
    (day: number, total: number) => `Day ${day} of ${total}. One day at a time.`,
    (day: number, total: number) => `Day ${day} of ${total}. Nice and steady.`,
    (day: number, total: number) => `Day ${day} of ${total}. We're cheering you on.`,
  ],
  midpoint: [
    (day: number, total: number) => `Day ${day} of ${total}. You're halfway there.`,
    (day: number, total: number) => `Day ${day} of ${total}. Halfway already!`,
    (day: number, total: number) => `Day ${day} of ${total}. Right in the middle.`,
  ],
  last: [
    'Last day! What a milestone.',
    'The final day is here. Cheering you on!',
    'Last day of this course. A moment to smile.',
  ],
  steady: [
    (days: string) => `${days} in a row. Nice and steady.`,
    (days: string) => `${days} in a row. Look at that rhythm!`,
    (days: string) => `${days} in a row. Shabash!`,
  ],
  oneDay: [
    'One full day logged. Nice work.',
    'One day recorded. Shabash!',
    'One day on the books. Well done.',
  ],
  ongoing: [
    'One day at a time.',
    'A little kindness for yourself today.',
    "We're here with you today.",
  ],
  night: [
    'Last one for today. Sleep well.',
    'Last one for today. Wishing you a restful night.',
    'The last one on today’s schedule. Sweet dreams.',
  ],
  evening: [
    'Wishing you a peaceful night.',
    'Here’s to a quiet evening.',
    'A little moment for yourself tonight.',
  ],
  taper: [
    (amount: string) => `Dose changes tomorrow: ${amount}.`,
    (amount: string) => `Tomorrow’s scheduled dose changes to ${amount}.`,
    (amount: string) => `New amount on tomorrow’s schedule: ${amount}.`,
  ],
  asNeeded: [
    'Here if you need the record.',
    'A little space for your notes and times.',
    'Your log is here whenever you need it.',
  ],
  offDay: [
    'Your next day is on the calendar.',
    'A little pause in the schedule.',
    'Your next date is marked.',
  ],
};

export function pickThankYou(previous: string | null): string {
  const choices = messages.thanks.filter((line) => line !== previous);
  return choices[Math.floor(Math.random() * choices.length)];
}

// A local calendar day advances the variant even across month and year boundaries.
function dailyPick<T>(options: T[], id: string, date: string): T {
  const day = daysBetween('1970-01-01', date);
  return options[Math.abs(medicineSeed(id) + day) % options.length];
}

export function unscheduledLine(medicine: Medicine, date: string): string {
  const options = medicine.schedule.type === 'asNeeded' ? messages.asNeeded : messages.offDay;
  return dailyPick(options, medicine.id, date);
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

function courseLine(medicine: Medicine, date: string, logs: LogIndex): string {
  const { id, startDate, durationDays } = medicine;
  const day = dueDays(medicine, daysBetween(startDate, date) + 1);
  if (day === 1) return dailyPick(messages.first, id, date);
  if (durationDays === null) {
    const count = takenStreak(medicine, date, logs);
    if (count === 0) return dailyPick(messages.ongoing, id, date);
    if (count === 1) return dailyPick(messages.oneDay, id, date);
    const days = medicine.schedule.type === 'daily' ? `${count} days` : `${count} scheduled days`;
    return dailyPick(messages.steady, id, date)(days);
  }
  const total = dueDays(medicine, durationDays);
  if (day === total) return dailyPick(messages.last, id, date);
  const options = day === Math.ceil(total / 2) ? messages.midpoint : messages.middle;
  return dailyPick(options, id, date)(day, total);
}

/** Use the whole day, including other tiles, to identify the final scheduled dose. */
export function todayMedicineLines(doses: Dose[], logs: LogIndex): Map<string, string> {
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
        lines.set(dose.id, dailyPick(messages.taper, id, date)(tomorrow));
        continue;
      }
    }
    if (!medicine.anyTime && getTimeOfDay(new Date(dose.scheduledAt)) === 'Night') {
      const options = dose === last ? messages.night : messages.evening;
      lines.set(dose.id, dailyPick(options, id, date));
      continue;
    }
    const line = courses.get(id) ?? courseLine(medicine, date, logs);
    courses.set(id, line);
    lines.set(dose.id, line);
  }
  return lines;
}
