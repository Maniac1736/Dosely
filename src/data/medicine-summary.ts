import { formatShortDay, formatTime } from './format';
import { courseEndDate, scheduleLabel } from './schedule';
import type { MedicineInput, WithFood } from './types';

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "A", "A and B", "A, B and C". */
function joinWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "at 9:00 AM and 9:00 PM", "any time of day", "twice a day, any time", or "" when needed. */
function timesPhrase(input: MedicineInput): string {
  if (input.schedule.type === 'asNeeded') return '';
  if (input.anyTime) {
    const n = input.times.length;
    return n <= 1 ? 'any time of day' : `${n === 2 ? 'twice' : `${n} times`} a day, any time`;
  }
  return `at ${joinWords(input.times.map((t) => formatTime(`0000-00-00T${t}`)))}`;
}

/** "after food", or "" when food does not matter. */
function foodPhrase(withFood: WithFood): string {
  switch (withFood) {
    case 'before':
      return 'before food';
    case 'after':
      return 'after food';
    case 'with':
      return 'with food';
    case 'any':
      return '';
  }
}

/** "for 30 days (until 19 Jan)", or "ongoing (no end date)". */
function lengthPhrase(input: MedicineInput): string {
  const end = courseEndDate(input);
  if (input.durationDays === null || end === null) return 'ongoing (no end date)';
  const days = `${input.durationDays} ${input.durationDays === 1 ? 'day' : 'days'}`;
  return `for ${days} (until ${formatShortDay(end)})`;
}

/**
 * The medicine in one plain sentence, shown before saving so people can check it, e.g.
 * "Paracetamol 500 mg: every Mon, Wed and Fri at 9:00 AM, after food, for 30 days (until
 * 19 Jan)." With a changing dose: "Prednisolone: 2 tablets daily for 3 days, then 1 tablet
 * for 5 days, then half a tablet for 2 days (10 days, until 30 Dec). At 9:00 AM, after food."
 */
export function medicineSummary(input: MedicineInput): string {
  const how = input.schedule.type === 'daily' ? 'daily' : lower(scheduleLabel(input.schedule));
  const times = timesPhrase(input);
  const food = foodPhrase(input.withFood);

  if (input.doseSteps.length > 0) {
    const steps = input.doseSteps.map((step, i) => {
      const days = `${step.days} ${step.days === 1 ? 'day' : 'days'}`;
      return i === 0 ? `${step.amount} ${how} for ${days}` : `${step.amount} for ${days}`;
    });
    const end = courseEndDate(input);
    const total = `${input.durationDays} days${end ? `, until ${formatShortDay(end)}` : ''}`;
    const when = [times, food].filter(Boolean).join(', ');
    return `${input.name}: ${steps.join(', then ')} (${total}).${when ? ` ${upper(when)}.` : ''}`;
  }

  const name = input.strength ? `${input.name} ${input.strength}` : input.name;
  const often = input.schedule.type === 'daily' ? 'every day' : how;
  const first = [often, times].filter(Boolean).join(' ');
  return `${name}: ${[first, food, lengthPhrase(input)].filter(Boolean).join(', ')}.`;
}
