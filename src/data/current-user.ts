import { useSession } from './session';
import type { FlaggedMedicineNote } from './types';

export type CurrentUser = {
  uid: string;
  name: string;
  email: string;
  allergies: string[];
  flaggedMedicines: FlaggedMedicineNote[];
};

/** The logged-in user, from Firebase Auth and their users/{uid} document. */
export function useCurrentUser(): CurrentUser {
  const { user, profile } = useSession();

  // Fields fall back to empty values so screens never crash during the moment of
  // logging out, before the tabs are removed.
  return {
    uid: user?.uid ?? '',
    name: profile?.name || user?.displayName || '',
    email: user?.email ?? '',
    allergies: profile?.allergies ?? [],
    flaggedMedicines: profile?.flaggedMedicines ?? [],
  };
}
