import { formatTime } from './format';
import { skipReasonText } from './skip-reasons';
import type { Dose } from './types';

/**
 * The grace period: a dose still not taken this many minutes after its scheduled time
 * counts as missed, and turns its owner's name red. Each person picks theirs in Settings
 * (saved on users/{uid} as graceMinutes), and it applies to their own doses.
 */
export const GRACE_OPTIONS = [15, 30, 60] as const;
export type GraceMinutes = (typeof GRACE_OPTIONS)[number];
export const DEFAULT_GRACE_MINUTES: GraceMinutes = 30;

export function isGraceMinutes(value: unknown): value is GraceMinutes {
  return GRACE_OPTIONS.some((option) => option === value);
}

/** What a single dose card shows. */
export type DoseDisplayStatus = 'taken' | 'skipped' | 'missed' | 'pending';

/**
 * Status of one member's day, shown as name colour plus a symbol:
 * - missed (red, "!"): some dose is past its deadline and not taken
 * - done (green, "✓"): every dose past its deadline is taken, and at least one dose is settled
 * - none (grey, "–"): nothing is due yet and nothing has been taken
 */
export type MemberDoseStatus = 'missed' | 'done' | 'none';

function deadline(dose: Dose, graceMinutes: number): number {
  // scheduledAt has no time zone, so it is read as local time.
  return new Date(dose.scheduledAt).getTime() + graceMinutes * 60_000;
}

export function isPastDeadline(dose: Dose, now: number, graceMinutes: number): boolean {
  return now >= deadline(dose, graceMinutes);
}

export function doseDisplayStatus(
  dose: Dose,
  now: number,
  graceMinutes: number
): DoseDisplayStatus {
  if (dose.status === 'taken') return 'taken';
  if (dose.status === 'skipped') return 'skipped';
  return isPastDeadline(dose, now, graceMinutes) ? 'missed' : 'pending';
}

/**
 * A skipped dose counts as "not taken", so it also turns the name red once its deadline
 * passes. A dose taken early counts as done straight away.
 */
export function memberDoseStatus(
  doses: Dose[],
  now: number,
  graceMinutes: number
): MemberDoseStatus {
  const due = doses.filter((d) => isPastDeadline(d, now, graceMinutes));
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
  overdue: Dose[];
};

/** `graceMinutes` is the member's own grace period (UserProfile.graceMinutes). */
export function summarizeMemberDay(
  doses: Dose[],
  now: number,
  graceMinutes: number
): MemberDaySummary {
  return {
    status: memberDoseStatus(doses, now, graceMinutes),
    taken: doses.filter((d) => d.status === 'taken').length,
    total: doses.length,
    overdue: doses
      .filter((d) => d.status !== 'taken' && isPastDeadline(d, now, graceMinutes))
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
    const name = first.medicine.name;
    const what =
      first.status !== 'skipped'
        ? 'missed'
        : first.skipReason
          ? `skipped (${skipReasonText(first.skipReason, first.skipNote)})`
          : 'skipped';
    const more = rest.length > 0 ? ` (+${rest.length} more)` : '';
    const at = first.medicine.anyTime ? '(any time)' : formatTime(first.scheduledAt);
    return `${name} ${at} ${what}${more}`;
  }
  if (summary.total === 0) return 'No medicines today';
  return `${summary.taken} of ${summary.total} taken today`;
}

/**
 * How regularly a course was taken: doses taken out of doses that were due (scheduled
 * time has passed) or already taken. Future doses are not counted against it.
 */
export function courseProgress(
  doses: Dose[],
  now: number
): { taken: number; due: number } {
  const counted = doses.filter(
    (d) => d.status === 'taken' || new Date(d.scheduledAt).getTime() <= now
  );
  return { taken: counted.filter((d) => d.status === 'taken').length, due: counted.length };
}
