/** When to take a medicine relative to meals. */
export type WithFood = 'before' | 'after' | 'with' | 'any';

export type DoseStatus = 'taken' | 'skipped' | 'pending';

/** A flagged medicine as stored on a user's Firestore document. */
export type FlaggedMedicineNote = {
  name: string;
  reason: string;
};

/** Firestore users/{uid}. */
export type UserProfile = {
  uid: string;
  name: string;
  /** Null until the user creates or joins a family. */
  familyId: string | null;
  allergies: string[];
  flaggedMedicines: FlaggedMedicineNote[];
};

/** Firestore families/{familyId}. */
export type Family = {
  id: string;
  name: string;
  inviteCode: string;
  /** In the order people joined; the creator is first. */
  memberUids: string[];
  createdBy: string;
};
