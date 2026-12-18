import type { FlaggedMedicineNote, Medicine, UserProfile } from './types';

/** Something on the person's profile that a medicine's name matches. */
export type HealthMatch =
  | { kind: 'allergy'; label: string }
  | { kind: 'flagged'; label: string; reason: string };

/** Words that say how much or what form, not what the medicine is. */
const FORM_WORDS = new Set([
  'mg', 'mcg', 'g', 'gm', 'ml', 'iu', 'units', 'unit', 'tab', 'tabs', 'tablet', 'tablets',
  'cap', 'caps', 'capsule', 'capsules', 'syrup', 'suspension', 'drops', 'cream', 'ointment',
  'gel', 'injection', 'inj', 'sr', 'er', 'xr', 'cr', 'ds', 'forte', 'drug', 'drugs',
]);

/**
 * The part of a name that says what it is, lower case: "Amoxicillin 500 mg" -> "amoxicillin",
 * "Augmentin-625 Duo" -> "augmentin duo". Numbers and words like "mg" or "tablet" are dropped.
 */
export function coreName(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((word) => word && /[a-z]/.test(word) && !/\d/.test(word) && !FORM_WORDS.has(word))
    .join(' ');
}

/** Shortest name part that counts as a match, so "a" or "b" never matches everything. */
const MIN_MATCH_LENGTH = 3;

/**
 * True if the two names look like the same medicine, ignoring case, strength and form,
 * also when one is part of the other ("amoxicillin" and "Amoxicillin 500").
 */
export function namesMatch(a: string, b: string): boolean {
  const x = coreName(a);
  const y = coreName(b);
  if (x.length < MIN_MATCH_LENGTH || y.length < MIN_MATCH_LENGTH) return false;
  return x.includes(y) || y.includes(x);
}

/** The person's allergies and flagged medicines that this medicine name matches. */
export function findHealthMatches(
  medicineName: string,
  allergies: string[],
  flaggedMedicines: FlaggedMedicineNote[]
): HealthMatch[] {
  const matches: HealthMatch[] = [];
  for (const allergy of allergies) {
    if (namesMatch(medicineName, allergy)) matches.push({ kind: 'allergy', label: allergy });
  }
  for (const flagged of flaggedMedicines) {
    if (namesMatch(medicineName, flagged.name)) {
      matches.push({ kind: 'flagged', label: flagged.name, reason: flagged.reason });
    }
  }
  return matches;
}

/** Matches for a saved medicine, against its owner's profile (or none if it is not loaded). */
export function medicineWarnings(medicine: Medicine, members: UserProfile[]): HealthMatch[] {
  const owner = members.find((m) => m.uid === medicine.ownerUid);
  return owner ? findHealthMatches(medicine.name, owner.allergies, owner.flaggedMedicines) : [];
}

/** "You've marked Penicillin as an allergy." and similar, one line per match. */
export function healthMatchLine(match: HealthMatch): string {
  if (match.kind === 'allergy') return `You've marked ${match.label} as an allergy.`;
  const why = match.reason ? ` (${match.reason})` : '';
  return `You've marked ${match.label} as having caused a reaction before${why}.`;
}
