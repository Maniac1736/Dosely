/**
 * Temporary bridge while medicines and dose logs are still sample data.
 *
 * Real family members borrow a sample member's medicines by the order they joined:
 * the creator gets "me", the next person "mom", then "dad", then "brother". The order
 * comes from families/{id}.memberUids, so every phone shows the same doses for the
 * same person. Members after the fourth have no medicines yet.
 *
 * Remove this when medicines move to Firestore.
 */
const SAMPLE_SLOTS = ['me', 'mom', 'dad', 'brother'] as const;

export function sampleMemberIdFor(uid: string, memberUids: string[]): string | null {
  const index = memberUids.indexOf(uid);
  return index >= 0 ? (SAMPLE_SLOTS[index] ?? null) : null;
}
