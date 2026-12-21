import type { TFunction } from '@/i18n';

import type { TimeOfDay } from './format';

/**
 * The part of the day it is now, in local time. It sets the header art, the greeting and
 * which Morning / Afternoon / Night tile is highlighted. (Which compartment a dose belongs
 * to is `timeOfDay` in format.ts: that is about the dose's time, not the clock.)
 */
export type PartOfDay = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export const PARTS_OF_DAY: PartOfDay[] = ['Morning', 'Afternoon', 'Evening', 'Night'];

export const MORNING_START_HOUR = 5;

/** Morning 05:00–11:59, Afternoon 12:00–16:59, Evening 17:00–19:59, Night 20:00–04:59. */
export function getTimeOfDay(date: Date): PartOfDay {
  const hour = date.getHours();
  if (hour >= MORNING_START_HOUR && hour < 12) return 'Morning';
  if (hour >= 12 && hour < 17) return 'Afternoon';
  if (hour >= 17 && hour < 20) return 'Evening';
  return 'Night';
}

/** "Good morning", "Good afternoon", "Good evening" or "Good night". */
export function greetingFor(t: TFunction, part: PartOfDay): string {
  return t(`greeting.${part}`);
}

/** The tile that is "now": there is no Evening tile, so the evening is the Night tile. */
export function tileFor(part: PartOfDay): TimeOfDay {
  return part === 'Evening' ? 'Night' : part;
}
