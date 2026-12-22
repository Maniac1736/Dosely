import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';

import i18n from '@/i18n';
import { db } from '@/lib/firebase';

import { canMarkDose, doseMinutesOffset, hasDueTime } from './dose-timing';
import { doseLogId } from './schedule';
import { MAX_SKIP_NOTE, type SkipDetails } from './skip-reasons';
import type { Dose, DoseStatus } from './types';

/**
 * Taken / Skip writes a dose's log (a skip can say why); back to pending (Undo) deletes
 * it. The one place a dose is marked, from the app or from a reminder's Taken button, so
 * the same rules apply: only the owner, only once the dose's day has started, and a taken
 * dose keeps how early or late it was tapped (`now`).
 */
export async function writeDoseLog(
  familyId: string,
  uid: string,
  dose: Dose,
  status: DoseStatus,
  skip?: SkipDetails | null,
  now = Date.now()
): Promise<void> {
  if (status === 'pending') {
    checkOwner(dose, uid);
    await deleteDoc(doc(db, 'families', familyId, 'doseLogs', doseLogId(dose.medicine.id, dose.date, dose.time)));
    return;
  }
  const { id, fields } = doseLogFields(uid, dose, status, skip, now);
  // Replaces any earlier log for this dose, so an old reason never stays behind.
  await setDoc(doc(db, 'families', familyId, 'doseLogs', id), { ...fields, confirmedAt: serverTimestamp() });
}

function checkOwner(dose: Dose, uid: string): void {
  // The rules enforce this too; checking here gives a clear message.
  if (dose.medicine.ownerUid !== uid) {
    throw new Error(i18n.t('errors.onlyTakerMark'));
  }
}

/**
 * A taken or skipped dose's log: its id and fields, once the same rules allow it. Without
 * `confirmedAt`, which the writer adds with its own SDK's serverTimestamp (a reminder's
 * Taken writes through Firestore Lite; see lib/firebase).
 */
export function doseLogFields(
  uid: string,
  dose: Dose,
  status: Exclude<DoseStatus, 'pending'>,
  skip?: SkipDetails | null,
  now = Date.now()
): { id: string; fields: Record<string, unknown> } {
  checkOwner(dose, uid);
  if (!canMarkDose(dose, now)) {
    throw new Error(i18n.t('errors.markOnceDayStarts'));
  }
  const reason =
    status === 'skipped' && skip
      ? { skipReason: skip.reason, skipNote: skip.note.trim().slice(0, MAX_SKIP_NOTE) }
      : {};
  return {
    id: doseLogId(dose.medicine.id, dose.date, dose.time),
    fields: {
      ownerUid: uid,
      medicineId: dose.medicine.id,
      date: dose.date,
      time: dose.time,
      status,
      ...(status === 'taken' && hasDueTime(dose) ? { minutesOffset: doseMinutesOffset(dose, now) } : {}),
      ...reason,
    },
  };
}
