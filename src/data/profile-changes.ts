import type { TFunction } from '@/i18n';

import type { FlaggedMedicineNote } from './types';

export type ProfileFields = {
  name: string;
  allergies: string[];
  flaggedMedicines: FlaggedMedicineNote[];
};

const key = (text: string) => text.trim().toLowerCase();

/**
 * What is different between the saved profile and the edited one, as short lines for the
 * "Save changes to your profile?" summary, e.g. ["Added allergy: Penicillin",
 * "Removed flagged medicine: Ibuprofen"]. Empty if nothing changed.
 */
export function profileChanges(t: TFunction, before: ProfileFields, after: ProfileFields): string[] {
  const changes: string[] = [];

  if (before.name.trim() !== after.name.trim()) changes.push(t('profileChanges.name', { name: after.name.trim() }));

  const oldAllergies = new Set(before.allergies.map(key));
  const newAllergies = new Set(after.allergies.map(key));
  for (const a of after.allergies) {
    if (!oldAllergies.has(key(a))) changes.push(t('profileChanges.addedAllergy', { name: a.trim() }));
  }
  for (const a of before.allergies) {
    if (!newAllergies.has(key(a))) changes.push(t('profileChanges.removedAllergy', { name: a.trim() }));
  }

  const oldFlagged = new Map(before.flaggedMedicines.map((f) => [key(f.name), f]));
  const newFlagged = new Map(after.flaggedMedicines.map((f) => [key(f.name), f]));
  for (const f of after.flaggedMedicines) {
    const old = oldFlagged.get(key(f.name));
    if (!old) changes.push(t('profileChanges.addedFlagged', { name: f.name.trim() }));
    else if (old.reason.trim() !== f.reason.trim()) {
      changes.push(t('profileChanges.changedReason', { name: f.name.trim() }));
    }
  }
  for (const f of before.flaggedMedicines) {
    if (!newFlagged.has(key(f.name))) changes.push(t('profileChanges.removedFlagged', { name: f.name.trim() }));
  }

  return changes;
}
