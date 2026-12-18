import type { DoseLog } from './types';

/**
 * A dose that is still not taken this many minutes after its scheduled time counts as
 * missed, and turns its owner's name red. Change it here only.
 */
export const MISSED_AFTER_MINUTES = 30;

/** What a single dose card shows. */
export type DoseDisplayStatus = 'taken' | 'skipped' | 'missed' | 'pending';

/**
 * Status of one member's day, shown as name colour plus a symbol:
 * - missed (red, "!"): some dose is past its deadline and not taken
 * - done (green, "✓"): every dose past its deadline is taken, and at least one dose is settled
 * - none (grey, "–"): nothing is due yet and nothing has been taken
 */
export type MemberDoseStatus = 'missed' | 'done' | 'none';

function deadline(dose: DoseLog): number {
  // scheduledAt has no time zone, so it is read as local time.
  return new Date(dose.scheduledAt).getTime() + MISSED_AFTER_MINUTES * 60_000;
}

export function isPastDeadline(dose: DoseLog, now: number): boolean {
  return now >= deadline(dose);
}

export function doseDisplayStatus(dose: DoseLog, now: number): DoseDisplayStatus {
  if (dose.status === 'taken') return 'taken';
  if (dose.status === 'skipped') return 'skipped';
  return isPastDeadline(dose, now) ? 'missed' : 'pending';
}

/**
 * A skipped dose counts as "not taken", so it also turns the name red once its deadline
 * passes. A dose taken early counts as done straight away.
 */
export function memberDoseStatus(doses: DoseLog[], now: number): MemberDoseStatus {
  const due = doses.filter((d) => isPastDeadline(d, now));
  if (due.some((d) => d.status !== 'taken')) return 'missed';
  if (due.length > 0 || doses.some((d) => d.status === 'taken')) return 'done';
  return 'none';
}
