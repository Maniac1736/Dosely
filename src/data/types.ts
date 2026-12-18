/** A person in the family whose medicines are tracked. */
export type Member = {
  id: string;
  name: string;
  /** How this person relates to the account owner, e.g. "Mother", "Self". */
  relation: string;
  /** Known allergies, e.g. "Penicillin". Empty if none. */
  allergies: string[];
};

/** How an episode ended. Shown as a badge. */
export type EpisodeOutcome = 'recovered' | 'partly-better' | 'no-change' | 'reaction';

/** One illness or health problem, and the doctor visit that treated it. */
export type Episode = {
  id: string;
  memberId: string;
  /** The problem, e.g. "Fever and cough". */
  title: string;
  /** ISO date, e.g. "2026-03-04". */
  startDate: string;
  /** ISO date, or null while the episode is still ongoing. */
  endDate: string | null;
  doctor: string;
  /** How it turned out. Null while the episode is ongoing. */
  outcome: EpisodeOutcome | null;
  /** Doctor's or patient's notes. Empty if none. */
  notes: string;
  /**
   * Prescription photo references: an image URL (real uploads, later) or a
   * "bundled:<name>" key for images shipped with the app (sample data).
   */
  prescriptionPhotos: string[];
};

/** When to take a medicine relative to meals. */
export type WithFood = 'before' | 'after' | 'with' | 'any';

/** A medicine prescribed during an episode. */
export type Medicine = {
  id: string;
  episodeId: string;
  memberId: string;
  name: string;
  /** e.g. "500 mg" */
  strength: string;
  /** 24-hour times of day, e.g. ["08:00", "21:00"]. */
  times: string[];
  withFood: WithFood;
  durationDays: number;
  /** ISO date the course started, if different from the episode's start date. */
  startDate?: string;
};

export type DoseStatus = 'taken' | 'skipped' | 'pending';

/** One scheduled dose of a medicine and whether it was taken. */
export type DoseLog = {
  id: string;
  medicineId: string;
  /** ISO date-time the dose is due. */
  scheduledAt: string;
  status: DoseStatus;
  /** Local ISO date-time the dose was marked taken. Only set when status is 'taken'. */
  takenAt?: string;
};

/** A medicine that caused a problem for a member and should be avoided. */
export type FlaggedMedicine = {
  id: string;
  memberId: string;
  name: string;
  reason: string;
};

/** A flagged medicine as stored on a user's Firestore document. */
export type FlaggedMedicineNote = {
  name: string;
  reason: string;
};

/** Firestore users/{uid}. */
export type UserProfile = {
  uid: string;
  name: string;
  relation: string;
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
