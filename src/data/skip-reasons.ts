/** Why a dose was skipped. Saved on its dose log; the rules allow only these. */
export type SkipReason = 'forgot' | 'feltBetter' | 'sideEffect' | 'ranOut' | 'other';

/** What the Skip choices save. A skip without a reason has neither. */
export type SkipDetails = { reason: SkipReason; note: string };

/** In the order the buttons appear. */
export const SKIP_REASONS: { value: SkipReason; label: string }[] = [
  { value: 'forgot', label: 'Forgot' },
  { value: 'feltBetter', label: 'Felt better' },
  { value: 'sideEffect', label: 'Side effect' },
  { value: 'ranOut', label: 'Ran out' },
  { value: 'other', label: 'Other' },
];

/** Longest "Other" note. The rules check this too. */
export const MAX_SKIP_NOTE = 200;

export function isSkipReason(value: unknown): value is SkipReason {
  return SKIP_REASONS.some((r) => r.value === value);
}

/** "side effect", or the typed note for Other: the words after "Skipped: ". */
export function skipReasonText(reason: SkipReason, note = ''): string {
  if (reason === 'other') return note.trim() || 'other reason';
  return (SKIP_REASONS.find((r) => r.value === reason)?.label ?? '').toLowerCase();
}

/** "Skipped: side effect", or just "Skipped". */
export function skippedLabel(reason: SkipReason | null | undefined, note?: string): string {
  return reason ? `Skipped: ${skipReasonText(reason, note)}` : 'Skipped';
}
