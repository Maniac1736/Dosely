import type { TFunction } from '@/i18n';

/** Why a dose was skipped. Saved on its dose log; the rules allow only these. */
export type SkipReason = 'forgot' | 'feltBetter' | 'sideEffect' | 'ranOut' | 'other';

/** What the Skip choices save. A skip without a reason has neither. */
export type SkipDetails = { reason: SkipReason; note: string };

/** In the order the buttons appear. */
export const SKIP_REASONS: SkipReason[] = ['forgot', 'feltBetter', 'sideEffect', 'ranOut', 'other'];

/** "Forgot", "Felt better", …: the button for a reason. */
export function skipReasonLabel(t: TFunction, reason: SkipReason): string {
  return t(`skipReasons.label.${reason}`);
}

/** Longest "Other" note. The rules check this too. */
export const MAX_SKIP_NOTE = 200;

export function isSkipReason(value: unknown): value is SkipReason {
  return SKIP_REASONS.some((r) => r === value);
}

/** "side effect", or the typed note for Other: the words after "Skipped: ". */
export function skipReasonText(t: TFunction, reason: SkipReason, note = ''): string {
  // The note is the person's own words, so it is shown as typed.
  if (reason === 'other') return note.trim() || t('skipReasons.phrase.other');
  return t(`skipReasons.phrase.${reason}`);
}

/** "Skipped: side effect", or just "Skipped". */
export function skippedLabel(t: TFunction, reason: SkipReason | null | undefined, note?: string): string {
  return reason
    ? t('skipReasons.skippedBecause', { reason: skipReasonText(t, reason, note) })
    : t('skipReasons.skipped');
}
