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
  // The rules enforce this too; checking here gives a clear message.
  if (dose.medicine.ownerUid !== uid) {
    throw new Error(i18n.t('errors.onlyTakerMark'));
  }
  const ref = doc(db, 'families', familyId, 'doseLogs', doseLogId(dose.medicine.id, dose.date, dose.time));
  if (status === 'pending') {
    await deleteDoc(ref);
    return;
  }
  if (!canMarkDose(dose, now)) {
    throw new Error(i18n.t('errors.markOnceDayStarts'));
  }
  const reason =
    status === 'skipped' && skip
      ? { skipReason: skip.reason, skipNote: skip.note.trim().slice(0, MAX_SKIP_NOTE) }
      : {};
  // Replaces any earlier log for this dose, so an old reason never stays behind.
  await setDoc(ref, {
    ownerUid: uid,
    medicineId: dose.medicine.id,
    date: dose.date,
    time: dose.time,
    status,
    confirmedAt: serverTimestamp(),
    ...(status === 'taken' && hasDueTime(dose) ? { minutesOffset: doseMinutesOffset(dose, now) } : {}),
    ...reason,
  });
}
