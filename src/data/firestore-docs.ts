import type { DocumentSnapshot } from 'firebase/firestore';

import type { Family, FlaggedMedicineNote, UserProfile } from './types';

// Firestore data is not typed, so every field is checked and given a safe default.

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function flaggedNotes(value: unknown): FlaggedMedicineNote[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null)
    .map((v) => ({ name: str(v.name), reason: str(v.reason) }))
    .filter((v) => v.name !== '');
}

/** users/{uid}, or null if the document does not exist yet. */
export function toUserProfile(snap: DocumentSnapshot): UserProfile | null {
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    uid: snap.id,
    name: str(data.name),
    relation: str(data.relation),
    familyId: typeof data.familyId === 'string' && data.familyId ? data.familyId : null,
    allergies: strings(data.allergies),
    flaggedMedicines: flaggedNotes(data.flaggedMedicines),
  };
}

/** families/{familyId}, or null if it does not exist. */
export function toFamily(snap: DocumentSnapshot): Family | null {
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    id: snap.id,
    name: str(data.name),
    inviteCode: str(data.inviteCode),
    memberUids: strings(data.memberUids),
    createdBy: str(data.createdBy),
  };
}
