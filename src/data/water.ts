import { currentLocale, type TFunction } from '@/i18n';

import { addDays, formatHourMinute, toLocalIsoDate } from './format';

/**
 * The optional water reminder: a window of the day, how often to remind, and a goal in
 * glasses. Kept private to the user (users/{uid}/water, see the Firestore rules).
 */
export type WaterSettings = {
  enabled: boolean;
  /** "HH:MM", e.g. "08:00". */
  from: string;
  /** "HH:MM". Earlier than `from` (or the same) means the window runs past midnight. */
  to: string;
  /** Minutes between reminders. */
  intervalMin: number;
  goalGlasses: number;
};

export const DEFAULT_WATER: WaterSettings = {
  enabled: false,
  from: '08:00',
  to: '21:00',
  intervalMin: 60,
  goalGlasses: 8,
};

/** One glass. */
export const GLASS_ML = 250;

export const INTERVAL_CHOICES = [30, 60, 90, 120] as const;
export const MIN_INTERVAL = 15;
export const MAX_INTERVAL = 360;
export const MIN_GOAL = 1;
export const MAX_GOAL = 20;

const MINUTES_PER_DAY = 24 * 60;

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(minutes: number): string {
  const m = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** "08:00" → "8:00 AM" or "08:00", as is usual for the language. */
export function waterTimeLabel(t: TFunction, time: string): string {
  return formatHourMinute(t, time);
}

/** True if the window runs past midnight, e.g. 10:00 PM to 2:00 AM. */
export function crossesMidnight(settings: Pick<WaterSettings, 'from' | 'to'>): boolean {
  return toMinutes(settings.to) <= toMinutes(settings.from);
}

/** How long the window is, in minutes (24 hours when From and To are the same). */
function windowLength(settings: Pick<WaterSettings, 'from' | 'to'>): number {
  const length = toMinutes(settings.to) - toMinutes(settings.from);
  return length > 0 ? length : length + MINUTES_PER_DAY;
}

/**
 * The reminder times of one day, as minutes after the start of that day (past 24 hours
 * for a window that runs past midnight): From, then every interval, up to but not
 * including To. 8:00 AM to 9:00 PM every hour is 13 reminders, the last at 8:00 PM.
 */
export function slotMinutes(settings: WaterSettings): number[] {
  const start = toMinutes(settings.from);
  const length = windowLength(settings);
  const slots: number[] = [];
  for (let offset = 0; offset < length; offset += settings.intervalMin) slots.push(start + offset);
  return slots;
}

/**
 * The day a moment counts towards. Usually its date; for a window that runs past midnight,
 * the hours after midnight, until To, still count towards the day before.
 */
export function waterDay(settings: Pick<WaterSettings, 'from' | 'to'>, now: Date): string {
  const today = toLocalIsoDate(now);
  if (!crossesMidnight(settings)) return today;
  const minutes = now.getHours() * 60 + now.getMinutes();
  return minutes < toMinutes(settings.to) ? addDays(today, -1) : today;
}

/** A date and minutes after its midnight as a local Date. */
export function atMinutes(date: string, minutes: number): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 0, minutes);
}

/** "2 litres", "1.75 litres", "1 litre", "750 ml". */
export function litres(t: TFunction, glasses: number): string {
  const ml = glasses * GLASS_ML;
  if (ml < 1000) return t('water.ml', { amount: ml });
  const l = ml / 1000;
  return t('water.litres', { count: l, amount: formatNumber(Number(l.toFixed(2))) });
}

/** "1.5" or "1,5", as numbers are written in the language. */
function formatNumber(n: number): string {
  try {
    return new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 2 }).format(n);
  } catch {
    return String(n);
  }
}

/** "every 30 minutes", "every hour", "every 1.5 hours", "every 2 hours", "every 45 minutes". */
export function intervalPhrase(t: TFunction, minutes: number): string {
  if (minutes === 60) return t('water.everyHour');
  if (minutes % 30 === 0 && minutes > 60) {
    const hours = Number((minutes / 60).toFixed(1));
    return t('water.everyHours', { count: hours, hours: formatNumber(hours) });
  }
  return t('water.everyMinutes', { count: minutes });
}

/** The choice label: "30 min", "1 h", "1.5 h", "2 h". */
export function intervalLabel(t: TFunction, minutes: number): string {
  return minutes < 60
    ? t('units.minutesShort', { count: minutes })
    : t('units.hoursShort', { hours: formatNumber(Number((minutes / 60).toFixed(1))) });
}

/** "8 AM", "8:30 PM" (or "08:00" where 24 hours are usual): for short summaries. */
export function shortTimeLabel(t: TFunction, time: string): string {
  return waterTimeLabel(t, time).replace(/:00(?=\s)/, '');
}

/** "every hour, 8 AM–9 PM", e.g. for "Water reminders on: every hour, 8 AM–9 PM". */
export function waterSummary(t: TFunction, settings: WaterSettings): string {
  return t('water.summary', {
    every: intervalPhrase(t, settings.intervalMin),
    from: shortTimeLabel(t, settings.from),
    to: shortTimeLabel(t, settings.to),
  });
}

/** "You'll get 13 reminders a day, from 8:00 AM to 9:00 PM, every hour." */
export function waterPreview(t: TFunction, settings: WaterSettings): string {
  const values = {
    count: slotMinutes(settings).length,
    from: waterTimeLabel(t, settings.from),
    to: waterTimeLabel(t, settings.to),
    every: intervalPhrase(t, settings.intervalMin),
  };
  return crossesMidnight(settings) ? t('water.previewOvernight', values) : t('water.preview', values);
}

/** A problem with the settings, or null if they can be saved. */
export function checkWater(t: TFunction, settings: WaterSettings): string | null {
  if (settings.from === settings.to) return t('water.errorSameTimes');
  if (
    !Number.isInteger(settings.intervalMin) ||
    settings.intervalMin < MIN_INTERVAL ||
    settings.intervalMin > MAX_INTERVAL
  ) {
    return t('water.errorInterval', { min: MIN_INTERVAL, max: MAX_INTERVAL });
  }
  if (settings.intervalMin >= windowLength(settings)) {
    return t('water.errorTooFarApart');
  }
  if (settings.goalGlasses < MIN_GOAL || settings.goalGlasses > MAX_GOAL) {
    return t('water.errorGoal', { min: MIN_GOAL, max: MAX_GOAL });
  }
  return null;
}

/**
 * The reminders to schedule from `now` on, earliest first, as many as `limit`: each slot
 * of today and the next days, skipping the rest of a day once its goal is reached.
 */
export function upcomingReminders(
  settings: WaterSettings,
  now: Date,
  glassesByDay: Record<string, number>,
  limit: number
): { at: Date; day: string }[] {
  if (!settings.enabled || limit <= 0) return [];
  const slots = slotMinutes(settings);
  const first = waterDay(settings, now);
  const out: { at: Date; day: string }[] = [];
  for (let i = 0; i < 14 && out.length < limit; i += 1) {
    const day = addDays(first, i);
    if ((glassesByDay[day] ?? 0) >= settings.goalGlasses) continue;
    for (const minutes of slots) {
      const at = atMinutes(day, minutes);
      if (at.getTime() <= now.getTime()) continue;
      out.push({ at, day });
      if (out.length >= limit) break;
    }
  }
  return out;
}
