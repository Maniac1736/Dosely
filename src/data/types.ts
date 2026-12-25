import type { LanguageCode } from '@/i18n/languages';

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
  /**
   * The language chosen in the app, so it follows the user to a new phone. Null on
   * profiles made before languages existed (until the app writes it).
   */
  language: LanguageCode | null;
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

/**
 * How often a medicine is taken:
 * - daily: every day
 * - everyNDays: every `interval` days, counting from the start date (2 = alternate days)
 * - weekdays: on the days in `weekdays` (0 Sunday to 6 Saturday), one or more; a weekly
 *   medicine is this with one day
 * - asNeeded: only when needed; no fixed times, never missed
 *
 * Medicines saved by an earlier version with type "weekly" are read as "weekdays" with
 * their one day, and saved that way next time.
 */
export type ScheduleType = 'daily' | 'everyNDays' | 'weekdays' | 'asNeeded';

/** What the medicine looks like, for its icon: tablet, capsule, softgel, liquid and so on. */
export type MedicineForm =
  | 'tablet'
  | 'capsule'
  | 'softgel'
  | 'liquid'
  | 'drops'
  | 'inhaler'
  | 'cream'
  | 'injection';

export const MEDICINE_FORMS: MedicineForm[] = [
  'tablet',
  'capsule',
  'softgel',
  'liquid',
  'drops',
  'inhaler',
  'cream',
  'injection',
];

/**
 * Stored on the medicine as `schedule`, together with a copy of its startDate and
 * durationDays (see medicineFields in family-data).
 */
export type Schedule = {
  type: ScheduleType;
  /** Days between doses for everyNDays (2 to 30); 1 otherwise. */
  interval: number;
  /** Days of the week for weekdays (one or more); empty otherwise. */
  weekdays: number[];
};

/** One step of a changing dose: this amount for this many days. */
export type DoseStep = {
  days: number;
  /** As the doctor wrote it, e.g. "2 tablets" or "half a tablet". */
  amount: string;
};

/** Firestore families/{familyId}/medicines/{id}. Only its owner can change it. */
export type Medicine = {
  id: string;
  ownerUid: string;
  /** The prescription it was added with. Empty for medicines added before prescriptions. */
  prescriptionId: string;
  name: string;
  /**
   * The single dose, e.g. "500 mg" or "5 ml". Empty if not given. With dose steps, the
   * first step's amount (so older versions of the app still show something sensible).
   */
  strength: string;
  /** A malformed historical form uses the generic pills icon. */
  form: MedicineForm | null;
  /** Absent on older records, false for forms explicitly supplied by a person or the reader. */
  formGuessed?: boolean;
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
  /**
   * For a medicine taken any time of day: "HH:MM" to be reminded on each day it is due, or
   * null for no reminder. Always null otherwise (set times have their own reminders).
   */
  remindAt: string | null;
  /**
   * "HH:MM" for a second reminder in the evening if the dose is still not marked, later
   * than remindAt; null for none. Only with remindAt.
   */
  remindAgainAt: string | null;
  withFood: WithFood;
  /** ISO date the course starts, e.g. "2026-12-18". */
  startDate: string;
  /**
   * Length of the course in days, or null if it is ongoing. With dose steps, the sum of
   * their days.
   */
  durationDays: number | null;
  /** How often it is taken. Medicines saved before schedules existed count as daily. */
  schedule: Schedule;
  /**
   * A dose that changes over the course (tapering), in order, e.g. 3 days of 2 tablets then
   * 5 days of 1 tablet. Empty for a normal single dose (see `strength`).
   */
  doseSteps: DoseStep[];
  /** What it is for, e.g. "Fever". Medicines are grouped into History episodes by this. */
  problem: string;
  notes: string;
  /** Milliseconds since 1970. Null only for a moment, before the server sets it. */
  createdAt: number | null;
  /**
   * When "Stop taking" was tapped, in ms; null if it was never stopped. A stopped course
   * ends that day: it leaves Today (with that day's doses still to take) and stays in
   * History as "Stopped".
   */
  stoppedAt: number | null;
};

/** The fields a user fills in on the medicine form. */
export type MedicineInput = Omit<
  Medicine,
  'id' | 'ownerUid' | 'createdAt' | 'prescriptionId' | 'stoppedAt'
>;

/** A new medicine with its document id already assigned for the preview. */
export type NewMedicine = MedicineInput & Pick<Medicine, 'id'>;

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
  /**
   * "HH:MM", one of the medicine's times. For "only when needed" medicines, the moment
   * "Took one now" was tapped, to the second: "HH:MM:SS" (older logs have "HH:MM").
   */
  time: string;
  status: 'taken' | 'skipped';
  /** Milliseconds since 1970 when the owner tapped the button. */
  confirmedAt: number | null;
  /** Taken at a set time. Negative means early, positive means late. */
  minutesOffset?: number;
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
  /**
   * How much to take that day, e.g. "500 mg", or the step's amount for a changing dose.
   * Empty if no amount was given.
   */
  amount: string;
  status: DoseStatus;
  minutesOffset?: number;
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
  /**
   * How its medicines were entered: read from the photo by the AI server ("ai", and then
   * checked by the person) or typed in ("manual"). Older prescriptions count as manual.
   */
  source: PrescriptionSource;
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

export type PrescriptionSource = 'ai' | 'manual';

/** Answer to "How did your Fever treatment go?". */
export type Outcome = 'recovered' | 'partly' | 'noChange' | 'reaction';

/** The fields a user fills in on the prescription details step, and how they were entered. */
export type PrescriptionInput = Pick<Prescription, 'problem' | 'doctor' | 'date' | 'source'>;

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
