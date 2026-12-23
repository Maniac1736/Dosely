import { currentLocale, type TFunction } from '@/i18n';

import type { WithFood } from './types';

/**
 * Dates and times in the chosen language, through Intl: "Thursday, 17 December",
 * "jueves, 17 de diciembre", "8:30 pm" or "20:30", as is usual for the language.
 *
 * Every function that returns text takes `t` first, even when only the language matters:
 * that way React (and the React Compiler) builds the text again when the language changes.
 */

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

/** Bengali and Devanagari digits as 0–9, so dates match the numbers typed elsewhere. */
function latinDigits(text: string): string {
  return text
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** A cached Intl formatter for the current language (English if the phone lacks that locale). */
function formatter(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const locale = currentLocale();
  const key = `${locale}|${JSON.stringify(options)}`;
  let found = formatters.get(key);
  if (!found) {
    try {
      found = new Intl.DateTimeFormat(locale, options);
    } catch {
      found = new Intl.DateTimeFormat('en-IN', options);
    }
    formatters.set(key, found);
  }
  return found;
}

function format(date: Date, options: Intl.DateTimeFormatOptions): string {
  return latinDigits(formatter(options).format(date));
}

/** "2026-03-04" -> a Date at noon that day (noon, so a time zone change never moves the day). */
function dateOf(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

const yearOf = (isoDate: string) => Number(isoDate.slice(0, 4));

/** "2026-03-04" -> "Mar 2026" */
export function formatMonthYear(_t: TFunction, isoDate: string): string {
  return format(dateOf(isoDate), { month: 'short', year: 'numeric' });
}

/** "2026-03-04" -> "4 Mar 2026" */
export function formatDay(_t: TFunction, isoDate: string): string {
  return format(dateOf(isoDate), { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "2026-03-04" -> "4 Mar" */
function formatDayMonth(isoDate: string): string {
  return format(dateOf(isoDate), { day: 'numeric', month: 'short' });
}

/** "Today, 4 Mar 2026", "Yesterday, …" or "Wed, 4 Mar 2026", for the date picker. */
export function formatPickerDate(
  t: TFunction,
  isoDate: string,
  today = toLocalIsoDate(new Date())
): string {
  const relative =
    isoDate === today
      ? t('dates.today')
      : isoDate === addDays(today, -1)
        ? t('dates.yesterday')
        : format(dateOf(isoDate), { weekday: 'short' });
  return t('dates.relativeDate', { relative, date: formatDay(t, isoDate) });
}

/** "2026-12-30" -> "30 Dec", with the year only when it is not this year: "3 Jan 2027". */
export function formatShortDay(t: TFunction, isoDate: string): string {
  return yearOf(isoDate) === new Date().getFullYear() ? formatDayMonth(isoDate) : formatDay(t, isoDate);
}

/**
 * "2026-12-25" -> "Fri, 25 Dec", for end dates. The year is added only when the date is
 * more than about ten months from today, so "Sun, 14 Feb" stays short next year too.
 */
export function formatWeekdayDay(_t: TFunction, isoDate: string): string {
  const away = Math.abs(daysBetween(toLocalIsoDate(new Date()), isoDate));
  return format(dateOf(isoDate), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(away > 300 ? { year: 'numeric' } : {}),
  });
}

/** Today's date, e.g. "Thursday, 17 December" or "lunes, 21 de diciembre". */
export function formatToday(_t: TFunction, date = new Date()): string {
  return format(date, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** "2026-12-17T20:30:00" -> "8:30 PM" or "20:30", as is usual for the language. */
export function formatTime(_t: TFunction, isoDateTime: string): string {
  const [hours, minutes] = isoDateTime.slice(11, 16).split(':').map(Number);
  return formatClock(hours, minutes);
}

/** "20:30" -> "8:30 PM" or "20:30". */
export function formatHourMinute(_t: TFunction, time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  return formatClock(hours, minutes);
}

/** Latin am/pm as Intl may write it: "am", "a.m.", "a. m.". */
const LATIN_DAY_PERIOD = /^([ap])\.?\s?m\.?$/i;

/**
 * "8:30 PM", "৮:৩০ PM" (digits made Latin), or "20:30" where the language uses 24 hours.
 * English (India) and Hindi come from Intl as "8:30 pm", often with a narrow no-break space
 * that the app's font draws too tight; AM and PM read more clearly, and a normal no-break
 * space keeps them on the same line as the time.
 */
function formatClock(hours: number, minutes: number): string {
  const date = new Date(2000, 0, 1, hours, minutes);
  const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  const f = formatter(options);
  if (typeof f.formatToParts !== 'function') return format(date, options);
  const parts = f.formatToParts(date);
  const text = parts
    .map((part, i) => {
      if (part.type === 'dayPeriod') {
        const latin = LATIN_DAY_PERIOD.exec(part.value.trim());
        return latin ? `${latin[1].toUpperCase()}M` : part.value;
      }
      // The space between the time and AM/PM, whichever space Intl used.
      const nextToPeriod = parts[i - 1]?.type === 'dayPeriod' || parts[i + 1]?.type === 'dayPeriod';
      if (part.type === 'literal' && nextToPeriod && /^\s+$/.test(part.value)) return '\u00A0';
      return part.value;
    })
    .join('');
  return latinDigits(text);
}

/** The name of a day of the week (0 Sunday to 6 Saturday): "Monday", or "Mon" when short. */
export function weekdayName(_t: TFunction, day: number, width: 'long' | 'short' | 'narrow'): string {
  // 2023-01-01 was a Sunday.
  return format(new Date(2023, 0, 1 + day, 12), { weekday: width });
}

export type TimeOfDay = 'Morning' | 'Afternoon' | 'Night';
export const TIMES_OF_DAY: TimeOfDay[] = ['Morning', 'Afternoon', 'Night'];

/** "this morning", "this afternoon", "tonight": for "All done for …" and "From …". */
export function periodPhrase(t: TFunction, period: TimeOfDay): string {
  return t(`periods.phrase.${period}`);
}

/** "This morning", "This afternoon", "Tonight": headings. */
export function periodTitle(t: TFunction, period: TimeOfDay): string {
  return t(`periods.title.${period}`);
}

/** "Morning", "Afternoon", "Night": the tiles. */
export function periodName(t: TFunction, period: TimeOfDay): string {
  return t(`periods.name.${period}`);
}

/** Morning is before 12:00, Afternoon before 17:00, Night after that. */
export function timeOfDay(isoDateTime: string): TimeOfDay {
  const hours = Number(isoDateTime.slice(11, 13));
  if (hours < 12) return 'Morning';
  if (hours < 17) return 'Afternoon';
  return 'Night';
}

/** "Before food", "After food", "With food" or "With or without food". */
export function withFoodLabel(t: TFunction, withFood: WithFood): string {
  return withFood === 'any' ? t('withFood.eitherWay') : t(`withFood.${withFood}`);
}

/** The same, in the middle of a sentence: "1 tablet, after food". */
export function withFoodPhrase(t: TFunction, withFood: WithFood): string {
  return t(`withFood.phrase.${withFood}`);
}

/**
 * A dose's title, "Paracetamol 650 mg", with the amount kept on one line so the unit
 * never wraps away from its number.
 */
export function doseTitle(name: string, amount: string): string {
  return [name, amount.replace(/ /g, '\u00A0')].filter(Boolean).join(' ');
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

/**
 * Episode dates: "3 Mar – 8 Mar 2026", "28 Dec 2025 – 3 Jan 2026", or "Since 16 Dec 2026"
 * while ongoing.
 */
export function formatEpisodeDates(t: TFunction, startDate: string, endDate: string | null): string {
  if (endDate === null) return t('dates.since', { date: formatDay(t, startDate) });
  const from = yearOf(startDate) === yearOf(endDate) ? formatDayMonth(startDate) : formatDay(t, startDate);
  return t('dates.range', { from, to: formatDay(t, endDate) });
}

/** Short course range: "3 Mar – 7 Mar", "28 Dec 2025 – 3 Jan 2026", or "3 Mar". */
export function formatCourseRange(t: TFunction, startDate: string, endDate: string): string {
  if (startDate === endDate) return formatDayMonth(startDate);
  if (yearOf(startDate) !== yearOf(endDate)) {
    return t('dates.range', { from: formatDay(t, startDate), to: formatDay(t, endDate) });
  }
  return t('dates.range', { from: formatDayMonth(startDate), to: formatDayMonth(endDate) });
}

/** Whether the chosen language usually writes times as "20:30" (true) or "8:30 pm" (false). */
export function uses24HourClock(_t: TFunction): boolean {
  const cycle = formatter({ hour: 'numeric' }).resolvedOptions().hourCycle;
  return cycle === 'h23' || cycle === 'h24';
}
