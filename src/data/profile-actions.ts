import { arrayUnion, deleteField, doc, updateDoc } from 'firebase/firestore';

import i18n, { type LanguageCode } from '@/i18n';
import { db } from '@/lib/firebase';

import type { GraceMinutes } from './dose-status';
import type { FlaggedMedicineNote } from './types';

export type ProfileEdits = {
  name: string;
  allergies: string[];
  flaggedMedicines: FlaggedMedicineNote[];
};

/** Most allergies or flagged medicines one profile can list. The rules check this too. */
export const MAX_HEALTH_ITEMS = 30;

/** Saves the user's own users/{uid}. The rules allow nobody else to change it. */
export async function saveProfile(uid: string, edits: ProfileEdits) {
  await updateDoc(doc(db, 'users', uid), {
    name: edits.name,
    allergies: edits.allergies,
    flaggedMedicines: edits.flaggedMedicines,
    // No longer used; removed from older profiles because the rules do not allow it.
    relation: deleteField(),
  });
}

/** Saves the user's chosen language on their profile, so it follows them to a new phone. */
export async function saveLanguage(uid: string, language: LanguageCode) {
  await updateDoc(doc(db, 'users', uid), { language });
}

/** Saves the user's own grace period (15, 30 or 60 minutes). */
export async function saveGraceMinutes(uid: string, graceMinutes: GraceMinutes) {
  await updateDoc(doc(db, 'users', uid), { graceMinutes });
}

/**
 * Adds one medicine to the user's own flagged medicines (e.g. after side effects).
 * `current` is their list now, to keep within MAX_HEALTH_ITEMS.
 */
export async function addFlaggedMedicine(
  uid: string,
  current: FlaggedMedicineNote[],
  note: FlaggedMedicineNote
) {
  if (current.length >= MAX_HEALTH_ITEMS) {
    throw new Error(i18n.t('healthWarning.tooManyFlagged', { max: MAX_HEALTH_ITEMS }));
  }
  await updateDoc(doc(db, 'users', uid), {
    flaggedMedicines: arrayUnion(note),
    // No longer used; removed from older profiles because the rules do not allow it.
    relation: deleteField(),
  });
}

/** True if the list already has this text, ignoring case and extra spaces. */
export function hasSameText(list: string[], text: string): boolean {
  const key = text.trim().toLowerCase();
  return list.some((item) => item.trim().toLowerCase() === key);
}
