import { Timestamp, type DocumentSnapshot, type QueryDocumentSnapshot } from 'firebase/firestore';

import { DEFAULT_GRACE_MINUTES, isGraceMinutes } from './dose-status';
import { DATE_PATTERN, TIME_PATTERN } from './schedule';
import { isSkipReason } from './skip-reasons';
import type {
  DoseLogEntry,
  Family,
  FlaggedMedicineNote,
  Medicine,
  Outcome,
  Prescription,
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
  return value instanceof Timestamp ? value.toMillis() : null;
}

// Server times not yet confirmed (just written on this phone) are read as an estimate.
const ESTIMATE = { serverTimestamps: 'estimate' } as const;

/** families/{id}/medicines/{id}, or null if it is missing something it needs. */
export function toMedicine(snap: QueryDocumentSnapshot): Medicine | null {
  const data = snap.data(ESTIMATE);
  const name = str(data.name).trim();
  const startDate = str(data.startDate);
  const times = [...new Set(strings(data.times).filter((t) => TIME_PATTERN.test(t)))].sort();
  const days = data.durationDays;
  if (!name || !DATE_PATTERN.test(startDate) || times.length === 0) return null;
  return {
    id: snap.id,
    ownerUid: str(data.ownerUid),
    prescriptionId: str(data.prescriptionId),
    name,
    strength: str(data.strength),
    times,
    anyTime: data.anyTime === true,
    withFood: WITH_FOOD.find((w) => w === data.withFood) ?? 'any',
    startDate,
    durationDays: typeof days === 'number' && Number.isInteger(days) && days > 0 ? days : null,
    everyDays:
      typeof data.everyDays === 'number' && Number.isInteger(data.everyDays) && data.everyDays >= 1
        ? data.everyDays
        : 1,
    weekdays: Array.isArray(data.weekdays)
      ? [...new Set(data.weekdays.filter((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6) as number[])].sort()
      : [],
    problem: str(data.problem).trim(),
    notes: str(data.notes),
    createdAt: millis(data.createdAt),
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
    createdAt: millis(data.createdAt),
    outcome: OUTCOMES.find((o) => o === data.outcome) ?? null,
    outcomeNote: str(data.outcomeNote).trim(),
    reactionMedicine: str(data.reactionMedicine).trim(),
    outcomeAt: millis(data.outcomeAt),
  };
}
