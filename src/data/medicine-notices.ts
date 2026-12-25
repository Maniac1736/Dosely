import type { TFunction } from 'i18next';

import { addDays, daysBetween, formatDay, formatHourMinute } from './format';
import { draftDuration, draftSchedule, usesSteps, type MedicineDraft } from './medicine-draft';
import { isActive } from './schedule';
import { MORNING_START_HOUR } from './time-of-day';
import type { Medicine } from './types';

/** Single amounts this large are possible but rare enough to be worth a second look. */
const LARGE_AMOUNT = { mg: 5000, ml: 100, drops: 50 } as const;
/** Two set times closer than this (in minutes) look like a typing slip. */
const CLOSE_MINUTES = 60;
/** Courses longer than this many days, or starting this far away, get a second look. */
const LONG_COURSE_DAYS = 365;
const PAST_START_DAYS = 30;
const FUTURE_START_DAYS = 60;

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const isNight = (time: string) => Number(time.slice(0, 2)) < MORNING_START_HOUR;
const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
/** Morning, Afternoon or Night, as the Today tiles split the day. */
const periodOf = (time: string) => {
  const hour = Number(time.slice(0, 2));
  return hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Night';
};

type Doses = { anyTime: boolean; asNeeded: boolean; times: string[] };

/** The first time of `other` in the same part of the day as one of `mine`, or "any" / null. */
function sharedTime(mine: Doses, other: Doses): string | 'any' | null {
  if (mine.asNeeded || other.asNeeded) return mine.asNeeded && other.asNeeded ? 'any' : null;
  if (mine.anyTime || other.anyTime) return 'any';
  const periods = new Set(mine.times.map(periodOf));
  return other.times.find((time) => periods.has(periodOf(time))) ?? null;
}

/**
 * Unusual but possible things about a medicine about to be saved, each as a short line to
 * check, e.g. "8:00 AM and 8:02 AM are only 2 minutes apart." Empty when nothing stands out.
 * Saving still goes ahead after "Save anyway". `others` are the person's other medicines
 * (already saved, or other medicines in the same prescription).
 */
export function draftNotices(
  t: TFunction,
  draft: MedicineDraft,
  others: (Medicine | MedicineDraft)[],
  today: string
): string[] {
  const notes: string[] = [];
  const name = draft.name.trim() || t('medicineCheck.thisMedicine');
  const schedule = draftSchedule(draft);
  const asNeeded = schedule?.type === 'asNeeded';
  const anyTime = !asNeeded && draft.timing === 'any';
  const times = asNeeded || anyTime ? [] : draft.times;

  // A very large single amount, e.g. 50000 mg.
  const amount = Number(draft.amount.trim().replace(',', '.'));
  const limit = draft.unit && draft.unit !== 'other' ? LARGE_AMOUNT[draft.unit] : undefined;
  if (!usesSteps(draft) && limit !== undefined && amount >= limit) {
    notes.push(t('medicineNotice.largeAmount', { amount: `${draft.amount.trim()} ${draft.unit}`, name }));
  }

  // Two times very close together.
  for (let i = 1; i < times.length; i++) {
    const gap = minutesOf(times[i]) - minutesOf(times[i - 1]);
    if (gap < CLOSE_MINUTES) {
      notes.push(
        t('medicineNotice.closeTimes', {
          first: formatHourMinute(t, times[i - 1]),
          second: formatHourMinute(t, times[i]),
          count: gap,
        })
      );
    }
  }

  // A reminder in the middle of the night.
  const night = [...times, ...(anyTime && draft.remindAt ? [draft.remindAt] : [])].filter(isNight);
  if (night.length > 0) {
    notes.push(t('medicineNotice.nightTime', { time: formatHourMinute(t, night[0]) }));
  }

  // A very long course, or one starting long ago or far ahead.
  const duration = draftDuration(t, draft);
  if (typeof duration === 'number' && duration > LONG_COURSE_DAYS) {
    notes.push(
      t('medicineNotice.longCourse', {
        name,
        count: duration,
        end: formatDay(t, addDays(draft.startDate, duration - 1)),
      })
    );
  }
  const fromToday = daysBetween(today, draft.startDate);
  if (fromToday < -PAST_START_DAYS) {
    notes.push(t('medicineNotice.pastStart', { date: formatDay(t, draft.startDate) }));
  } else if (fromToday > FUTURE_START_DAYS) {
    notes.push(t('medicineNotice.futureStart', { date: formatDay(t, draft.startDate) }));
  }

  // The same medicine in the same part of the day.
  const mine: Doses = { anyTime, asNeeded, times };
  for (const other of others) {
    if (other.id === draft.id || !sameName(other.name, draft.name)) continue;
    let doses: Doses;
    if ('ownerUid' in other) {
      if (!isActive(other, today)) continue;
      doses = { anyTime: other.anyTime, asNeeded: other.schedule.type === 'asNeeded', times: other.times };
    } else {
      const otherAsNeeded = draftSchedule(other)?.type === 'asNeeded';
      doses = {
        anyTime: !otherAsNeeded && other.timing === 'any',
        asNeeded: otherAsNeeded,
        times: other.timing === 'any' ? [] : other.times,
      };
    }
    const shared = sharedTime(mine, doses);
    if (shared === null) continue;
    notes.push(
      shared === 'any'
        ? t('medicineNotice.alreadyListed', { name: draft.name.trim() })
        : t('medicineNotice.alreadyAt', { name: draft.name.trim(), time: formatHourMinute(t, shared) })
    );
    break;
  }

  return notes;
}
