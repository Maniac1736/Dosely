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

/** Firestore families/{familyId}/medicines/{id}. Only its owner can change it. */
export type Medicine = {
  id: string;
  ownerUid: string;
  name: string;
  /** e.g. "500 mg". Empty if not given. */
  strength: string;
  /** 24-hour "HH:MM" times, earliest first, e.g. ["09:00", "21:00"]. */
  times: string[];
  withFood: WithFood;
  /** ISO date the course starts, e.g. "2026-12-18". */
  startDate: string;
  /** Length of the course in days, or null if it is ongoing. */
  durationDays: number | null;
  /** What it is for, e.g. "Fever". Medicines are grouped into History episodes by this. */
  problem: string;
  notes: string;
  /** Milliseconds since 1970. Null only for a moment, before the server sets it. */
  createdAt: number | null;
};

/** The fields a user fills in on the medicine form. */
export type MedicineInput = Omit<Medicine, 'id' | 'ownerUid' | 'createdAt'>;

/**
 * Firestore families/{familyId}/doseLogs/{medicineId}_{date}_{time}. Written only when
 * the owner taps Taken or Skip; no log means the dose is pending (or missed, later).
 */
export type DoseLogEntry = {
  id: string;
  ownerUid: string;
  medicineId: string;
  /** ISO date, e.g. "2026-12-18". */
  date: string;
  /** "HH:MM", one of the medicine's times. */
  time: string;
  status: 'taken' | 'skipped';
  /** Milliseconds since 1970 when the owner tapped the button. */
  confirmedAt: number | null;
};

/** One scheduled dose: a medicine's time on a given day, plus its log if there is one. */
export type Dose = {
  /** Same as the id of its dose log. */
  id: string;
  medicine: Medicine;
  date: string;
  time: string;
  /** Local ISO date-time it is due, e.g. "2026-12-18T09:00:00". */
  scheduledAt: string;
  status: DoseStatus;
  /** Local ISO date-time it was marked taken. Only set when status is 'taken'. */
  takenAt?: string;
};
