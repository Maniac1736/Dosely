import { useSession } from './session';
import { DEFAULT_GRACE_MINUTES } from './dose-status';
import type { FlaggedMedicineNote } from './types';

export type CurrentUser = {
  uid: string;
  name: string;
  email: string;
  allergies: string[];
  flaggedMedicines: FlaggedMedicineNote[];
  /** My grace period in minutes (see dose-status.ts). */
  graceMinutes: number;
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
    graceMinutes: profile?.graceMinutes ?? DEFAULT_GRACE_MINUTES,
  };
}
