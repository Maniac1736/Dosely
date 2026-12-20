import { useSyncExternalStore } from 'react';

import { getTimeOfDay, type PartOfDay } from '@/data/time-of-day';

/** Dev builds only: a part of the day to show instead of the real one, or 'auto'. */
export type TimeOfDayPreview = PartOfDay | 'auto';

let preview: TimeOfDayPreview = 'auto';
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getPreview = () => preview;

/** Settings' "Preview time of day" (dev only). Kept in memory, so a reload goes back to Auto. */
export function setTimeOfDayPreview(value: TimeOfDayPreview) {
  if (!__DEV__ || value === preview) return;
  preview = value;
  listeners.forEach((listener) => listener());
}

export function useTimeOfDayPreview(): TimeOfDayPreview {
  return useSyncExternalStore(subscribe, getPreview, getPreview);
}

/**
 * The part of the day at `now` (pass useNow(), so it changes on the minute and when the
 * app comes back to the foreground). In dev builds the Settings preview can override it.
 */
export function useTimeOfDay(now: number): PartOfDay {
  const override = useTimeOfDayPreview();
  if (__DEV__ && override !== 'auto') return override;
  return getTimeOfDay(new Date(now));
}
