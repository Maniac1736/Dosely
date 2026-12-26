import type { DocumentSnapshot, QueryDocumentSnapshot, Timestamp } from 'firebase/firestore';

import { isLanguageCode } from '@/i18n/languages';

import { DEFAULT_GRACE_MINUTES, isGraceMinutes } from './dose-status';
import { ANY_TIME_SLOTS, DATE_PATTERN, TIME_PATTERN } from './schedule';
import { isSkipReason } from './skip-reasons';
import { MEDICINE_FORMS } from './types';
import type {
  DoseLogEntry,
  DoseStep,
  Family,
  FlaggedMedicineNote,
  Medicine,
  Outcome,
  Prescription,
  Schedule,
  ScheduleType,
  UserProfile,
  WithFood,
} from './types';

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
    familyId: typeof data.familyId === 'string' && data.familyId ? data.familyId : null,
    allergies: strings(data.allergies),
    flaggedMedicines: flaggedNotes(data.flaggedMedicines),
    graceMinutes: isGraceMinutes(data.graceMinutes) ? data.graceMinutes : DEFAULT_GRACE_MINUTES,
    language: isLanguageCode(data.language) ? data.language : null,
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

const WITH_FOOD: WithFood[] = ['before', 'after', 'with', 'any'];
const OUTCOMES: Outcome[] = ['recovered', 'partly', 'noChange', 'reaction'];

function millis(value: unknown): number | null {
  // Not instanceof: a reminder's Taken reads through Firestore Lite (see lib/firebase),
  // whose Timestamp is a different class with the same toMillis.
  return value != null && typeof (value as Timestamp).toMillis === 'function'
    ? (value as Timestamp).toMillis()
    : null;
}

// Server times not yet confirmed (just written on this phone) are read as an estimate.
const ESTIMATE = { serverTimestamps: 'estimate' } as const;

const SCHEDULE_TYPES: ScheduleType[] = ['daily', 'everyNDays', 'weekdays', 'asNeeded'];

/** Whole numbers 0 to 6, without repeats, smallest first. */
function weekdayList(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
}

/**
 * The medicine's schedule. Medicines saved before schedules existed count as daily; ones
 * saved by an early test version with top-level everyDays or weekdays are read from those.
 * "weekly" (once a week, from an earlier version) is read as "weekdays" with its one day.
 */
function toSchedule(data: Record<string, unknown>): Schedule {
  const raw = data.schedule as Record<string, unknown> | undefined;
  if (raw && typeof raw === 'object') {
    if (raw.type === 'weekly') {
      const day = weekdayList(raw.weekdays).slice(0, 1);
      return day.length > 0
        ? { type: 'weekdays', interval: 1, weekdays: day }
        : { type: 'daily', interval: 1, weekdays: [] };
    }
    const type = SCHEDULE_TYPES.find((t) => t === raw.type) ?? 'daily';
    const interval =
      typeof raw.interval === 'number' && Number.isInteger(raw.interval) && raw.interval >= 2
        ? raw.interval
        : 2;
    const weekdays = weekdayList(raw.weekdays);
    if (type === 'everyNDays') return { type, interval, weekdays: [] };
    if (type === 'weekdays' && weekdays.length > 0) return { type, interval: 1, weekdays };
    if (type === 'asNeeded') return { type, interval: 1, weekdays: [] };
    return { type: 'daily', interval: 1, weekdays: [] };
  }
  const legacyDays = weekdayList(data.weekdays);
  if (legacyDays.length > 0) return { type: 'weekdays', interval: 1, weekdays: legacyDays };
  const every = data.everyDays;
  if (typeof every === 'number' && Number.isInteger(every) && every >= 2) {
    return { type: 'everyNDays', interval: every, weekdays: [] };
  }
  return { type: 'daily', interval: 1, weekdays: [] };
}

/** Dose steps in order, skipping any that are not a whole number of days and an amount. */
function toDoseSteps(value: unknown): DoseStep[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((step) => (step && typeof step === 'object' ? (step as Record<string, unknown>) : {}))
    .filter((step) => Number.isInteger(step.days) && (step.days as number) > 0)
    .map((step) => ({ days: step.days as number, amount: str(step.amount).trim() }))
    .filter((step) => step.amount !== '');
}

/** families/{id}/medicines/{id}, or null if it is missing something it needs. */
export function toMedicine(snap: QueryDocumentSnapshot): Medicine | null {
  const data = snap.data(ESTIMATE);
  const name = str(data.name).trim();
  const startDate = str(data.startDate);
  const times = [...new Set(strings(data.times).filter((t) => TIME_PATTERN.test(t)))].sort();
  const days = data.durationDays;
  const schedule = toSchedule(data);
  // "Only when needed" has no times; everything else needs at least one.
  if (!name || !DATE_PATTERN.test(startDate)) return null;
  if (times.length === 0 && schedule.type !== 'asNeeded') return null;
  const doseSteps = toDoseSteps(data.doseSteps);
  const stepDays = doseSteps.reduce((sum, step) => sum + step.days, 0);
  const durationDays =
    typeof days === 'number' && Number.isInteger(days) && days > 0 ? days : null;
  const anyTime = data.anyTime === true && schedule.type !== 'asNeeded';
  // Reminder times only mean something for a medicine taken any time of day. Medicines
  // saved before the list existed have remindAt and an optional later remindAgainAt.
  const remindAt = str(data.remindAt);
  const remindAgain = str(data.remindAgainAt);
  const legacy = remindAt ? [remindAt, ...(remindAgain > remindAt ? [remindAgain] : [])] : [];
  const remindTimes = anyTime
    ? [...new Set(Array.isArray(data.remindTimes) ? strings(data.remindTimes) : legacy)]
        .filter((t) => TIME_PATTERN.test(t))
        .sort()
        .slice(0, ANY_TIME_SLOTS.length)
    : [];
  return {
    id: snap.id,
    ownerUid: str(data.ownerUid),
    prescriptionId: str(data.prescriptionId),
    name,
    strength: str(data.strength),
    form: MEDICINE_FORMS.find((f) => f === data.form) ?? null,
    formGuessed: typeof data.formGuessed === 'boolean' ? data.formGuessed : data.form == null ? true : undefined,
    times: schedule.type === 'asNeeded' ? [] : times,
    anyTime,
    remindTimes,
    withFood: WITH_FOOD.find((w) => w === data.withFood) ?? 'any',
    startDate,
    // With steps, the course is exactly as long as they are.
    durationDays: doseSteps.length > 0 ? stepDays : durationDays,
    schedule,
    doseSteps,
    problem: str(data.problem).trim(),
    notes: str(data.notes),
    createdAt: millis(data.createdAt),
    stoppedAt: millis(data.stoppedAt),
  };
}

/** families/{id}/doseLogs/{id}, or null if it is not a valid log. */
export function toDoseLogEntry(snap: QueryDocumentSnapshot): DoseLogEntry | null {
  const data = snap.data(ESTIMATE);
  const status = data.status;
  if (status !== 'taken' && status !== 'skipped') return null;
  return {
    id: snap.id,
    ownerUid: str(data.ownerUid),
    medicineId: str(data.medicineId),
    date: str(data.date),
    time: str(data.time),
    status,
    confirmedAt: millis(data.confirmedAt),
    minutesOffset: status === 'taken' && Number.isInteger(data.minutesOffset)
      ? data.minutesOffset
      : undefined,
    skipReason: status === 'skipped' && isSkipReason(data.skipReason) ? data.skipReason : null,
    skipNote: status === 'skipped' ? str(data.skipNote) : '',
  };
}

/** users/{uid}/nicknames/{otherUid} as [otherUid, nickname], or null if empty. */
export function toNickname(snap: QueryDocumentSnapshot): [string, string] | null {
  const nickname = str(snap.data().nickname).trim();
  return nickname ? [snap.id, nickname] : null;
}

/** families/{id}/prescriptions/{id}, or null if its date is not valid. */
export function toPrescription(snap: QueryDocumentSnapshot): Prescription | null {
  const data = snap.data(ESTIMATE);
  const date = str(data.date);
  if (!DATE_PATTERN.test(date)) return null;
  return {
    id: snap.id,
    ownerUid: str(data.ownerUid),
    problem: str(data.problem).trim(),
    doctor: str(data.doctor).trim(),
    date,
    photoId: str(data.photoId),
    source: data.source === 'ai' ? 'ai' : 'manual',
    createdAt: millis(data.createdAt),
    outcome: OUTCOMES.find((o) => o === data.outcome) ?? null,
    outcomeNote: str(data.outcomeNote).trim(),
    reactionMedicine: str(data.reactionMedicine).trim(),
    outcomeAt: millis(data.outcomeAt),
  };
}
