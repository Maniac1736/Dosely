import type { SkipReason } from './skip-reasons';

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
  /**
   * Minutes after a dose's time before it counts as missed: 15, 30 or 60. Set in
   * Settings; 30 if never set.
   */
  graceMinutes: number;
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
  /** The prescription it was added with. Empty for medicines added before prescriptions. */
  prescriptionId: string;
  name: string;
  /** e.g. "500 mg". Empty if not given. */
  strength: string;
  /**
   * 24-hour "HH:MM" times, earliest first, e.g. ["09:00", "21:00"]. For a medicine taken
   * any time of day, placeholder times at the end of the day (see ANY_TIME_SLOTS).
   */
  times: string[];
  /**
   * True when it can be taken any time of day: its doses show "Any time" and only count as
   * missed once the day is over. Stored only when true.
   */
  anyTime: boolean;
  withFood: WithFood;
  /** ISO date the course starts, e.g. "2026-12-18". */
  startDate: string;
  /** Length of the course in days, or null if it is ongoing. */
  durationDays: number | null;
  /**
   * Taken every this many days, counting from startDate: 1 every day, 2 every other day.
   * Ignored when `weekdays` has days in it. Stored only when it is not 1.
   */
  everyDays: number;
  /**
   * Days of the week it is taken on, 0 Sunday to 6 Saturday, e.g. [1, 3, 5] for Mon, Wed,
   * Fri. Empty when it follows `everyDays` instead. Stored only when not empty.
   */
  weekdays: number[];
  /** What it is for, e.g. "Fever". Medicines are grouped into History episodes by this. */
  problem: string;
  notes: string;
  /** Milliseconds since 1970. Null only for a moment, before the server sets it. */
  createdAt: number | null;
};

/** The fields a user fills in on the medicine form. */
export type MedicineInput = Omit<Medicine, 'id' | 'ownerUid' | 'createdAt' | 'prescriptionId'>;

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
  /** Why it was skipped, if a reason was picked. Only on skipped doses. */
  skipReason: SkipReason | null;
  /** Typed text for the "Other" reason. Empty otherwise. */
  skipNote: string;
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
  /** Only set when status is 'skipped' and a reason was picked. */
  skipReason?: SkipReason;
  skipNote?: string;
};

/**
 * Firestore families/{familyId}/prescriptions/{id}. One doctor visit: what it was for,
 * the doctor, the date and an optional photo. Its medicines point to it by prescriptionId.
 */
export type Prescription = {
  id: string;
  ownerUid: string;
  /** What it is for, e.g. "Fever". */
  problem: string;
  /** Doctor's name. Empty if not given. */
  doctor: string;
  /** ISO date of the prescription. */
  date: string;
  /** The id of its families/{familyId}/prescriptionPhotos document, or empty if no photo. */
  photoId: string;
  createdAt: number | null;
  /** How the treatment went, asked when the course ends. Null until answered. */
  outcome: Outcome | null;
  /** Optional words about the outcome. */
  outcomeNote: string;
  /** For "Had a reaction": the medicine's name, or empty if not sure. */
  reactionMedicine: string;
  /** Milliseconds since 1970 when the outcome was saved. */
  outcomeAt: number | null;
};

/** Answer to "How did your Fever treatment go?". */
export type Outcome = 'recovered' | 'partly' | 'noChange' | 'reaction';

/** The fields a user fills in on the prescription details step. */
export type PrescriptionInput = Pick<Prescription, 'problem' | 'doctor' | 'date'>;

/**
 * A prescription photo, already resized and compressed, ready to show and to save.
 * Stored in its own document (families/{familyId}/prescriptionPhotos/{id}) as base64, so
 * lists of prescriptions never download images.
 */
export type PrescriptionPhoto = {
  /** Local file (or data URI on web) for showing it before it is saved. */
  uri: string;
  /** JPEG data, without the "data:image/jpeg;base64," prefix. */
  base64: string;
  width: number;
  height: number;
};
