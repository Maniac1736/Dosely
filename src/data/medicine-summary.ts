import { formatTime, formatWeekdayDay } from './format';
import { courseEndDate, WEEKDAY_LONG, WEEKDAY_SHORT } from './schedule';
import type { MedicineInput, Schedule, WithFood } from './types';

/** "A", "A and B", "A, B and C". */
function joinWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "Every day", "Every 2 days", "Every Sunday", "Every Mon, Wed and Fri". */
function oftenPhrase(schedule: Schedule): string {
  switch (schedule.type) {
    case 'daily':
      return 'Every day';
    case 'everyNDays':
      return `Every ${schedule.interval} days`;
    case 'weekdays': {
      if (schedule.weekdays.length === 7) return 'Every day';
      if (schedule.weekdays.length === 1) return `Every ${WEEKDAY_LONG[schedule.weekdays[0]]}`;
      // Monday first, as people read a week.
      const names = [1, 2, 3, 4, 5, 6, 0]
        .filter((d) => schedule.weekdays.includes(d))
        .map((d) => WEEKDAY_SHORT[d]);
      return `Every ${joinWords(names)}`;
    }
    case 'asNeeded':
      return 'Only when needed';
  }
}

/** "at 9:00 AM and 9:00 PM", "any time of day" or "twice a day, any time". */
function timesPhrase(input: MedicineInput): string {
  if (input.anyTime) {
    const n = input.times.length;
    return n <= 1 ? 'any time of day' : `${n === 2 ? 'twice' : `${n} times`} a day, any time`;
  }
  return `at ${joinWords(input.times.map((t) => formatTime(`0000-00-00T${t}`)))}`;
}

/** The meal a time of day goes with, or null between meals. */
function mealAt(time: string): string | null {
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
function foodPhrase(withFood: WithFood, input: MedicineInput): string {
  if (withFood === 'any') return '';
  const meals = input.anyTime ? [] : [...new Set(input.times.map(mealAt))];
  const meal = meals.length === 1 && meals[0] ? meals[0] : 'food';
  return `${withFood} ${meal}`;
}

/**
 * "for 5 days", or "for 8 weeks" for whole weeks of a schedule that is not every day
 * (lengths are saved in days, so 8 weeks is 56).
 */
function forPhrase(days: number, schedule: Schedule): string {
  if (schedule.type !== 'daily' && days % 7 === 0) {
    const weeks = days / 7;
    return `for ${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  }
  return `for ${days} ${days === 1 ? 'day' : 'days'}`;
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
export function medicineSummary(input: MedicineInput): string {
  const often = oftenPhrase(input.schedule);
  const end = courseEndDate(input);
  const until = end ? formatWeekdayDay(end) : null;

  if (input.schedule.type === 'asNeeded') {
    const food = foodPhrase(input.withFood, input);
    const how = food ? `${often}, ${food}` : often;
    return until ? `${how}, until ${until}.` : `${how}. Ongoing.`;
  }

  const when = [`${often} ${timesPhrase(input)}`, foodPhrase(input.withFood, input)]
    .filter(Boolean)
    .join(', ');

  if (input.doseSteps.length > 0) {
    const steps = input.doseSteps
      .map((step) => `${step.amount} for ${step.days} ${step.days === 1 ? 'day' : 'days'}`)
      .join(', then ');
    const total = `${input.durationDays} days${until ? `, until ${until}` : ''}`;
    return `${when}: ${steps} (${total}).`;
  }

  if (input.durationDays === null || !until) return `${when}. Ongoing.`;
  return `${when}, ${forPhrase(input.durationDays, input.schedule)} (until ${until}).`;
}
