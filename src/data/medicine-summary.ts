import type { TFunction } from '@/i18n';

import { formatHourMinute, formatWeekdayDay } from './format';
import { joinWords } from './join-words';
import { lastDueDate, scheduleLabel } from './schedule';
import type { MedicineInput, Schedule, WithFood } from './types';

/** "at 9:00 AM and 9:00 PM", "any time of day" or "twice a day, any time". */
function timesPhrase(t: TFunction, input: MedicineInput): string {
  if (input.anyTime) {
    const n = input.times.length;
    return n <= 1 ? t('summary.anyTimeOfDay') : t('summary.timesADayAnyTime', { count: n });
  }
  return t('summary.atTimes', {
    times: joinWords(t, input.times.map((time) => formatHourMinute(t, time))),
  });
}

/**
 * "reminder at 7:00 PM" or "reminders at 9:00 AM, 2:00 PM and 8:00 PM" for an any-time
 * medicine.
 */
function reminderPhrase(t: TFunction, input: MedicineInput): string {
  if (!input.anyTime || input.remindTimes.length === 0) return '';
  const [first, ...rest] = input.remindTimes;
  if (rest.length === 0) return t('summary.reminderAt', { time: formatHourMinute(t, first) });
  return t('summary.remindersAt', {
    times: joinWords(t, input.remindTimes.map((time) => formatHourMinute(t, time))),
  });
}

type Meal = 'breakfast' | 'lunch' | 'dinner';

/** The meal a time of day goes with, or null between meals. */
function mealAt(time: string): Meal | null {
  const hour = Number(time.slice(0, 2));
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 18) return 'dinner';
  return null;
}

/**
 * "after food", or "after breakfast" when every time is at the same meal (9:00 AM is
 * breakfast); "" when food does not matter.
 */
function foodPhrase(t: TFunction, withFood: WithFood, input: MedicineInput): string {
  if (withFood === 'any') return '';
  const meals = input.anyTime ? [] : [...new Set(input.times.map(mealAt))];
  const meal = meals.length === 1 && meals[0] ? meals[0] : 'food';
  return t(`summary.food.${withFood}.${meal}`);
}

/**
 * "for 5 days", or "for 8 weeks" for whole weeks of a schedule that is not every day
 * (lengths are saved in days, so 8 weeks is 56).
 */
function forPhrase(t: TFunction, days: number, schedule: Schedule): string {
  if (schedule.type !== 'daily' && days % 7 === 0) {
    return t('summary.forWeeks', { count: days / 7 });
  }
  return t('summary.forDays', { count: days });
}

/**
 * The medicine in one plain sentence, shown before saving so people can check it:
 * - "Every day at 9:00 AM and 9:00 PM, after food, for 5 days (until Fri, 25 Dec)."
 * - "Every 2 days at 8:00 AM, for 4 weeks (until Sun, 17 Jan)."
 * - "Every Sunday at 9:00 AM, after breakfast, for 8 weeks (until Sun, 14 Feb)."
 * - "Only when needed. Ongoing." or "Only when needed, until Sun, 14 Feb."
 * - With a changing dose: "Every day at 9:00 AM, after food: 2 tablets for 3 days, then
 *   1 tablet for 5 days, then half a tablet for 2 days (10 days, until Wed, 30 Dec)."
 */
export function medicineSummary(t: TFunction, input: MedicineInput): string {
  // "Every 2 days" here, not "Every other day": it reads better before "at 8:00 AM".
  const often =
    input.schedule.type === 'everyNDays'
      ? t('schedule.everyNDays', { count: input.schedule.interval })
      : scheduleLabel(t, input.schedule);
  // The last day a dose is due, e.g. the last Sunday, not the last day of the 4 weeks.
  const end = lastDueDate(input);
  const until = end ? formatWeekdayDay(t, end) : null;
  const comma = t('list.separator');

  if (input.schedule.type === 'asNeeded') {
    const food = foodPhrase(t, input.withFood, input);
    const how = food ? `${often}${comma}${food}` : often;
    return until ? t('summary.until', { how, until }) : t('summary.ongoing', { how });
  }

  const when = [
    t('summary.oftenAt', { often, times: timesPhrase(t, input) }),
    foodPhrase(t, input.withFood, input),
    reminderPhrase(t, input),
  ]
    .filter(Boolean)
    .join(comma);

  if (input.doseSteps.length > 0) {
    // Amounts stay as typed (or as read from the prescription).
    const steps = input.doseSteps
      .map((step) => t('summary.stepFor', { amount: step.amount, count: step.days }))
      .join(t('summary.stepThen'));
    const total = until
      ? t('summary.stepsTotalUntil', { count: input.durationDays ?? 0, until })
      : t('summary.stepsTotal', { count: input.durationDays ?? 0 });
    return t('summary.withSteps', { when, steps, total });
  }

  if (input.durationDays === null || !until) return t('summary.ongoing', { how: when });
  return t('summary.forUntil', {
    when,
    duration: forPhrase(t, input.durationDays, input.schedule),
    until,
  });
}
