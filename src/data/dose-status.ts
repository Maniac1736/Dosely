import { formatTime } from './format';
import { getMedicine } from './queries';
import type { DoseLog } from './sample-data';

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

/** Everything the Family screens show about one member's day. */
export type MemberDaySummary = {
  status: MemberDoseStatus;
  taken: number;
  total: number;
  /** Doses past their deadline and not taken, earliest first. */
  overdue: DoseLog[];
};

export function summarizeMemberDay(doses: DoseLog[], now: number): MemberDaySummary {
  return {
    status: memberDoseStatus(doses, now),
    taken: doses.filter((d) => d.status === 'taken').length,
    total: doses.length,
    overdue: doses
      .filter((d) => d.status !== 'taken' && isPastDeadline(d, now))
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
  };
}

/**
 * One short line for a member: "Paracetamol 9:00 AM missed" (or "skipped", plus
 * "+1 more") when something is overdue, otherwise "2 of 3 taken today".
 */
export function memberDayLine(summary: MemberDaySummary): string {
  const [first, ...rest] = summary.overdue;
  if (first) {
    const name = getMedicine(first.medicineId)?.name ?? 'A dose';
    const what = first.status === 'skipped' ? 'skipped' : 'missed';
    const more = rest.length > 0 ? ` (+${rest.length} more)` : '';
    return `${name} ${formatTime(first.scheduledAt)} ${what}${more}`;
  }
  if (summary.total === 0) return 'No medicines today';
  return `${summary.taken} of ${summary.total} taken today`;
}

/**
 * How regularly a course was taken: doses taken out of doses that were due (scheduled
 * time has passed) or already taken. Future doses are not counted against it.
 */
export function courseProgress(
  doses: Pick<DoseLog, 'scheduledAt' | 'status'>[],
  now: number
): { taken: number; due: number } {
  const counted = doses.filter(
    (d) => d.status === 'taken' || new Date(d.scheduledAt).getTime() <= now
  );
  return { taken: counted.filter((d) => d.status === 'taken').length, due: counted.length };
}
