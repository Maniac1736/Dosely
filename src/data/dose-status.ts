import type { TFunction } from '@/i18n';

import { formatHourMinute, formatTime } from './format';
import { skipReasonText } from './skip-reasons';
import { snoozedUntil } from './snoozes';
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

/**
 * When the grace period runs out: after the scheduled time, or after the snooze time while
 * the dose is snoozed on this phone, so a snoozed dose isn't missed before its reminder
 * comes back.
 */
function deadline(dose: Dose, graceMinutes: number): number {
  // scheduledAt has no time zone, so it is read as local time.
  const due = new Date(dose.scheduledAt).getTime();
  return Math.max(due, snoozedUntil(dose.id) ?? 0) + graceMinutes * 60_000;
}

/**
 * "Snoozed until 9:15 PM" for a dose still to take whose snooze (on this phone) is still to
 * come back, or null.
 */
export function snoozedLabel(t: TFunction, dose: Dose, now: number): string | null {
  if (dose.status !== 'pending') return null;
  const until = snoozedUntil(dose.id);
  if (!until || until <= now) return null;
  const at = new Date(until);
  return t('status.snoozedUntil', { time: formatHourMinute(t, `${at.getHours()}:${at.getMinutes()}`) });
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
export function memberDayLine(t: TFunction, summary: MemberDaySummary): string {
  const [first, ...rest] = summary.overdue;
  if (first) {
    const what =
      first.status !== 'skipped'
        ? t('memberDay.missed')
        : first.skipReason
          ? t('memberDay.skippedBecause', {
              reason: skipReasonText(t, first.skipReason, first.skipNote),
            })
          : t('memberDay.skipped');
    const line = t('memberDay.overdue', {
      medicine: first.medicine.name,
      time: first.medicine.anyTime ? t('memberDay.anyTime') : formatTime(t, first.scheduledAt),
      what,
    });
    return rest.length > 0 ? t('memberDay.more', { line, count: rest.length }) : line;
  }
  if (summary.total === 0) return t('memberDay.none');
  return t('memberDay.taken', { taken: summary.taken, total: summary.total });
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
