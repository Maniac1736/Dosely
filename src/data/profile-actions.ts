import { deleteField, doc, updateDoc } from 'firebase/firestore';

import { db } from '@/lib/firebase';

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

/** True if the list already has this text, ignoring case and extra spaces. */
export function hasSameText(list: string[], text: string): boolean {
  const key = text.trim().toLowerCase();
  return list.some((item) => item.trim().toLowerCase() === key);
}
