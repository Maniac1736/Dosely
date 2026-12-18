import { sampleMemberIdFor } from './sample-slots';
import { useSession } from './session';
import type { FlaggedMedicineNote } from './types';

export type CurrentUser = {
  uid: string;
  name: string;
  email: string;
  relation: string;
  allergies: string[];
  flaggedMedicines: FlaggedMedicineNote[];
  /** Which sample member's medicines this user uses for now. See sample-slots.ts. */
  sampleMemberId: string | null;
};

/** The logged-in user, from Firebase Auth and their users/{uid} document. */
export function useCurrentUser(): CurrentUser {
  const { user, profile, family } = useSession();

  // Fields fall back to empty values so screens never crash during the moment of
  // logging out, before the tabs are removed.
  return {
    uid: user?.uid ?? '',
    name: profile?.name || user?.displayName || '',
    email: user?.email ?? '',
    relation: profile?.relation ?? '',
    allergies: profile?.allergies ?? [],
    flaggedMedicines: profile?.flaggedMedicines ?? [],
    sampleMemberId: user && family ? sampleMemberIdFor(user.uid, family.memberUids) : null,
  };
}
