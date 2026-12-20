import { doseDisplayStatus } from './dose-status';
import { formatTime, TIMES_OF_DAY, timeOfDay, type TimeOfDay } from './format';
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
export function dabbaCompartments(doses: Dose[], now: number, graceMinutes: number): Compartment[] {
  const sorted = [...doses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  return TIMES_OF_DAY.map((section) => {
    const inSection = sorted.filter((d) => timeOfDay(d.scheduledAt) === section);
    const statuses = inSection.map((d) => doseDisplayStatus(d, now, graceMinutes));
    if (inSection.length === 0) return { section, state: 'empty', word: 'None' };
    if (statuses.includes('missed')) return { section, state: 'missed', word: 'Missed' };
    if (statuses.every((s) => s === 'taken')) return { section, state: 'taken', word: 'Done' };
    const next = inSection.find((_, i) => statuses[i] === 'pending');
    if (next) return { section, state: 'pending', word: formatTime(next.scheduledAt) };
    return { section, state: 'skipped', word: 'Skipped' };
  });
}

const SECTION_PHRASE: Record<TimeOfDay, string> = {
  Morning: 'this morning',
  Afternoon: 'this afternoon',
  Night: 'tonight',
};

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
      ? `To take today: ${nextDose.medicine.name}, any time.`
      : dueNow
        ? `Due now: ${nextDose.medicine.name} (${formatTime(nextDose.scheduledAt)}).`
        : `Next: ${nextDose.medicine.name} at ${formatTime(nextDose.scheduledAt)}.`
    : null;
  const hasTaken = statuses.includes('taken');
  const hasSkipped = statuses.includes('skipped');

  if (missed.length > 0) {
    const sections = new Set(missed.map((d) => timeOfDay(d.scheduledAt)));
    const when = sections.size === 1 ? SECTION_PHRASE[[...sections][0]] : 'today';
    const count = missed.length === 1 ? '1 dose' : `${missed.length} doses`;
    return { headline: `${you ? 'You' : name} missed ${count} ${when}.`, tone: 'missed', next };
  }
  if (sorted.length === 0) {
    return {
      headline: you ? 'No medicines due today.' : `${name} has no medicines due today.`,
      tone: 'neutral',
      next,
    };
  }
  if (!nextDose) {
    if (hasSkipped) return { headline: 'Nothing left for today.', tone: 'neutral', next };
    return {
      headline: you ? "You've taken everything today." : `${name} has taken everything today.`,
      tone: 'done',
      next,
    };
  }
  if (hasTaken && !hasSkipped) {
    return {
      headline: you ? "You've taken everything so far." : `${name} has taken everything so far.`,
      tone: 'done',
      next,
    };
  }
  if (dueNow) {
    return {
      headline: you ? 'Time for your medicine.' : `Time for ${name}'s medicine.`,
      tone: 'neutral',
      next,
    };
  }
  const headline = hasTaken || hasSkipped ? 'Nothing due right now.' : 'Nothing due yet.';
  return { headline, tone: 'neutral', next };
}
