import type { WithFood } from './types';

// Formatting is done by hand (not toLocale*) so server and browser render the same text on web.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Date -> "2026-12-18" in local time. */
export function toLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Date -> "2026-12-18T09:05:00" in local time (no time zone suffix). */
export function toLocalIsoDateTime(date: Date): string {
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return `${toLocalIsoDate(date)}T${time}`;
}

/** "2026-03-04" -> "Mar 2026" */
export function formatMonthYear(isoDate: string): string {
  const [year, month] = isoDate.split('-').map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

/** "2026-03-04" -> "4 Mar 2026" */
export function formatDay(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

export function formatPickerDate(isoDate: string, today = toLocalIsoDate(new Date())): string {
  const weekday = WEEKDAYS[new Date(`${isoDate}T12:00:00`).getDay()].slice(0, 3);
  const relative = isoDate === today ? 'Today' : isoDate === addDays(today, -1) ? 'Yesterday' : weekday;
  return `${relative}, ${formatDay(isoDate)}`;
}

/** "2026-12-30" -> "30 Dec", with the year only when it is not this year: "3 Jan 2027". */
export function formatShortDay(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const short = `${day} ${MONTHS[month - 1]}`;
  return year === new Date().getFullYear() ? short : `${short} ${year}`;
}

/**
 * "2026-12-25" -> "Fri, 25 Dec", for end dates. The year is added only when the date is
 * more than about ten months from today, so "Sun, 14 Feb" stays short next year too.
 */
export function formatWeekdayDay(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const short = `${WEEKDAYS[date.getDay()].slice(0, 3)}, ${day} ${MONTHS[month - 1]}`;
  const away = Math.abs(daysBetween(toLocalIsoDate(new Date()), isoDate));
  return away > 300 ? `${short} ${year}` : short;
}

/** Today's date, e.g. "Thursday, 17 Dec" */
export function formatToday(date = new Date()): string {
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "2026-12-17T20:30:00" -> "8:30 PM" */
export function formatTime(isoDateTime: string): string {
  const [hours, minutes] = isoDateTime.slice(11, 16).split(':').map(Number);
  const suffix = hours < 12 ? 'AM' : 'PM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export type TimeOfDay = 'Morning' | 'Afternoon' | 'Night';
export const TIMES_OF_DAY: TimeOfDay[] = ['Morning', 'Afternoon', 'Night'];

/** "this morning", "this afternoon", "tonight": for "All done for …" and "From …". */
export const PERIOD_PHRASE: Record<TimeOfDay, string> = {
  Morning: 'this morning',
  Afternoon: 'this afternoon',
  Night: 'tonight',
};

/** "This morning", "This afternoon", "Tonight": headings. */
export function periodTitle(period: TimeOfDay): string {
  const phrase = PERIOD_PHRASE[period];
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

/** Morning is before 12:00, Afternoon before 17:00, Night after that. */
export function timeOfDay(isoDateTime: string): TimeOfDay {
  const hours = Number(isoDateTime.slice(11, 13));
  if (hours < 12) return 'Morning';
  if (hours < 17) return 'Afternoon';
  return 'Night';
}

export function withFoodLabel(withFood: WithFood): string {
  switch (withFood) {
    case 'before':
      return 'Before food';
    case 'after':
      return 'After food';
    case 'with':
      return 'With food';
    case 'any':
      return 'Any time';
  }
}

/** "2026-03-03" plus 4 days -> "2026-03-07". */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return toLocalIsoDate(new Date(year, month - 1, day + days));
}

/** Whole days from one ISO date to another: "2026-03-01" to "2026-03-04" is 3. */
export function daysBetween(fromIsoDate: string, toIsoDate: string): number {
  const toDate = (iso: string) => {
    const [year, month, day] = iso.split('-').map(Number);
    return new Date(year, month - 1, day);
  };
  // Rounded, so a daylight-saving change never makes it 2.96 days.
  return Math.round((toDate(toIsoDate).getTime() - toDate(fromIsoDate).getTime()) / 86_400_000);
}

function parts(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return { year, month: MONTHS[month - 1], day };
}

/**
 * Episode dates: "3 Mar – 8 Mar 2026", "28 Dec 2025 – 3 Jan 2026", or "Since 16 Dec 2026"
 * while ongoing.
 */
export function formatEpisodeDates(startDate: string, endDate: string | null): string {
  if (endDate === null) return `Since ${formatDay(startDate)}`;
  const a = parts(startDate);
  const b = parts(endDate);
  if (a.year !== b.year) return `${formatDay(startDate)} – ${formatDay(endDate)}`;
  return `${a.day} ${a.month} – ${b.day} ${b.month} ${b.year}`;
}

/** Short course range: "3–7 Mar", "30 Mar – 3 Apr", "28 Dec 2025 – 3 Jan 2026", or "3 Mar". */
export function formatCourseRange(startDate: string, endDate: string): string {
  const a = parts(startDate);
  const b = parts(endDate);
  if (startDate === endDate) return `${a.day} ${a.month}`;
  if (a.year !== b.year) return `${formatDay(startDate)} – ${formatDay(endDate)}`;
  if (a.month !== b.month) return `${a.day} ${a.month} – ${b.day} ${b.month}`;
  return `${a.day}–${b.day} ${b.month}`;
}
