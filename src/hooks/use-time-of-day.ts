import { getTimeOfDay, type PartOfDay } from '@/data/time-of-day';

/**
 * The part of the day at `now` (pass useNow(), so it changes on the minute and when the
 * app comes back to the foreground).
 */
export function useTimeOfDay(now: number): PartOfDay {
  return getTimeOfDay(new Date(now));
}
