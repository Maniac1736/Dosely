import type { ThemeColor } from '@/constants/theme';
import type { TFunction } from '@/i18n';

import { isPastDeadline } from './dose-status';
import type { Episode } from './episodes';
import { addDays, daysBetween, toLocalIsoDate } from './format';
import { dosesOn, type LogIndex } from './schedule';
import type { Outcome, Prescription } from './types';

/** In the order the buttons appear. Symbols as well as colours, so colour is never the only cue. */
export const OUTCOME_UI: Record<
  Outcome,
  { symbol: string; color: ThemeColor; background: ThemeColor }
> = {
  recovered: { symbol: '✓', color: 'successText', background: 'successSoft' },
  partly: { symbol: '◐', color: 'text', background: 'warningSoft' },
  noChange: { symbol: '–', color: 'textSecondary', background: 'backgroundSelected' },
  reaction: { symbol: '!', color: 'dangerText', background: 'dangerSoft' },
};

/** "Recovered", "Partly better", "No change" or "Had a reaction". */
export function outcomeLabel(t: TFunction, outcome: Outcome): string {
  return t(`outcomes.label.${outcome}`);
}

export const OUTCOMES = Object.keys(OUTCOME_UI) as Outcome[];

/** Longest outcome note. The rules check this too. */
export const MAX_OUTCOME_NOTE = 500;

/** Today asks about courses that ended at most this many days ago; older ones only in History. */
export const ASK_OUTCOME_WITHIN_DAYS = 14;

/**
 * True once a prescription's treatment is over and its outcome is still unknown: every
 * medicine has a set number of days and the last day has passed, or it is the last day
 * and its last dose is taken, skipped or past its grace period. Ongoing medicines (no end
 * date) never ask, and neither do medicines added without a prescription.
 */
export function outcomeDue(
  episode: Episode,
  logs: LogIndex,
  now: number,
  graceMinutes: number
): boolean {
  if (!episode.prescription || episode.prescription.outcome) return false;
  if (episode.medicines.length === 0 || episode.endDate === null) return false;
  const today = toLocalIsoDate(new Date(now));
  if (today > episode.endDate) return true;
  if (today < episode.endDate) return false;
  const lastDay = dosesOn(episode.medicines, logs, episode.endDate);
  const last = lastDay[lastDay.length - 1];
  return (
    last === undefined ||
    lastDay.every((d) => d.status !== 'pending') ||
    isPastDeadline(last, now, graceMinutes)
  );
}

/** True if Today should show the "How did it go?" card: due, and the course ended recently. */
export function askOutcomeOnToday(
  episode: Episode,
  logs: LogIndex,
  now: number,
  graceMinutes: number
): boolean {
  if (!outcomeDue(episode, logs, now, graceMinutes) || episode.endDate === null) return false;
  const today = toLocalIsoDate(new Date(now));
  return addDays(episode.endDate, ASK_OUTCOME_WITHIN_DAYS) >= today;
}

/**
 * "Recovered in 4 days" (counting from the start, when the answer came soon after the
 * course ended, so the number means something), "Recovered", "Had a reaction to X", etc.
 */
export function outcomeSummary(t: TFunction, prescription: Prescription, episode: Episode): string {
  const { outcome } = prescription;
  if (!outcome) return '';
  const label = outcomeLabel(t, outcome);
  if (outcome === 'reaction') {
    return prescription.reactionMedicine
      ? t('outcomes.reactionTo', { medicine: prescription.reactionMedicine })
      : label;
  }
  if (outcome === 'recovered' && prescription.outcomeAt !== null && episode.endDate !== null) {
    const answered = toLocalIsoDate(new Date(prescription.outcomeAt));
    if (answered <= addDays(episode.endDate, 3)) {
      const days = daysBetween(episode.startDate, answered) + 1;
      return t('outcomes.recoveredIn', { count: days });
    }
  }
  return label;
}
