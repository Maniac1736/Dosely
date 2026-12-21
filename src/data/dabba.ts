import type { TFunction } from '@/i18n';

import { doseDisplayStatus } from './dose-status';
import { formatTime, periodPhrase, TIMES_OF_DAY, timeOfDay, type TimeOfDay } from './format';
import type { Dose } from './types';

/**
 * The "dabba strip": one person's day as three compartments, Morning / Afternoon / Night,
 * like the medicine box at home. This file only reads doses; it never changes them.
 */
export type CompartmentState = 'missed' | 'taken' | 'skipped' | 'pending' | 'empty';

export type Compartment = {
  section: TimeOfDay;
  state: CompartmentState;
  /** "Done", "Missed", "Skipped", "None", or the next dose time, e.g. "9:00 PM". */
  word: string;
};

export const COMPARTMENT_SYMBOL: Record<CompartmentState, string> = {
  taken: '✓',
  missed: '!',
  skipped: '–',
  pending: '–',
  empty: '–',
};

/**
 * - missed: some dose in it is past its deadline and not taken or skipped
 * - taken: every dose in it is taken
 * - pending: something is still to come; shows its time
 * - skipped: nothing left, and at least one was skipped
 * - empty: no doses at that time of day
 */
export function dabbaCompartments(
  t: TFunction,
  doses: Dose[],
  now: number,
  graceMinutes: number
): Compartment[] {
  const sorted = [...doses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  return TIMES_OF_DAY.map((section) => {
    const inSection = sorted.filter((d) => timeOfDay(d.scheduledAt) === section);
    const statuses = inSection.map((d) => doseDisplayStatus(d, now, graceMinutes));
    if (inSection.length === 0) return { section, state: 'empty', word: t('dabba.none') };
    if (statuses.includes('missed')) return { section, state: 'missed', word: t('dabba.missed') };
    if (statuses.every((s) => s === 'taken')) return { section, state: 'taken', word: t('dabba.done') };
    const next = inSection.find((_, i) => statuses[i] === 'pending');
    if (next) return { section, state: 'pending', word: formatTime(t, next.scheduledAt) };
    return { section, state: 'skipped', word: t('dabba.skipped') };
  });
}

export type DabbaAnswer = {
  /** The one line that answers "Have I taken my medicine?". */
  headline: string;
  tone: 'missed' | 'done' | 'neutral';
  /** "Next: Atorvastatin at 9:00 PM." or "Due now: …" when a dose is still to come. */
  next: string | null;
};

/**
 * `name` is null for the current user ("You missed…"), otherwise the name to use
 * ("Mom missed…").
 */
export function dabbaAnswer(
  t: TFunction,
  doses: Dose[],
  now: number,
  graceMinutes: number,
  name: string | null
): DabbaAnswer {
  const you = name === null;
  const sorted = [...doses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const statuses = sorted.map((d) => doseDisplayStatus(d, now, graceMinutes));
  const missed = sorted.filter((_, i) => statuses[i] === 'missed');
  const nextDose = sorted.find((_, i) => statuses[i] === 'pending');
  // Past its time but still inside the grace period: due now, not missed yet.
  const dueNow = nextDose !== undefined && new Date(nextDose.scheduledAt).getTime() <= now;
  const next = nextDose
    ? nextDose.medicine.anyTime
      ? t('dabba.next.anyTime', { medicine: nextDose.medicine.name })
      : t(dueNow ? 'dabba.next.dueNow' : 'dabba.next.at', {
          medicine: nextDose.medicine.name,
          time: formatTime(t, nextDose.scheduledAt),
        })
    : null;
  const hasTaken = statuses.includes('taken');
  const hasSkipped = statuses.includes('skipped');

  if (missed.length > 0) {
    const sections = new Set(missed.map((d) => timeOfDay(d.scheduledAt)));
    const when = sections.size === 1 ? periodPhrase(t, [...sections][0]) : t('dabba.today');
    const headline = you
      ? t('dabba.youMissed', { count: missed.length, when })
      : t('dabba.theyMissed', { count: missed.length, when, name });
    return { headline, tone: 'missed', next };
  }
  if (sorted.length === 0) {
    return {
      headline: you ? t('dabba.youNoneDue') : t('dabba.theyNoneDue', { name }),
      tone: 'neutral',
      next,
    };
  }
  if (!nextDose) {
    if (hasSkipped) return { headline: t('dabba.nothingLeft'), tone: 'neutral', next };
    return {
      headline: you ? t('dabba.youAllToday') : t('dabba.theyAllToday', { name }),
      tone: 'done',
      next,
    };
  }
  if (hasTaken && !hasSkipped) {
    return {
      headline: you ? t('dabba.youAllSoFar') : t('dabba.theyAllSoFar', { name }),
      tone: 'done',
      next,
    };
  }
  if (dueNow) {
    return {
      headline: you ? t('dabba.youTime') : t('dabba.theyTime', { name }),
      tone: 'neutral',
      next,
    };
  }
  const headline = t(hasTaken || hasSkipped ? 'dabba.nothingNow' : 'dabba.nothingYet');
  return { headline, tone: 'neutral', next };
}
