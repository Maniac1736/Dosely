import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';

import { db } from '@/lib/firebase';

import { daysBetween, toLocalIsoDate } from './format';
import { courseEndDate, lastDueDate } from './schedule';
import { useSession } from './session';
import type { DoseStep, Medicine } from './types';

/**
 * Deleting and stopping medicines and courses, in one place so every screen does it the
 * same way and nothing is left behind: a medicine always goes with its dose logs, and a
 * prescription with its photo, its medicines and their logs. Writes are batched, at most
 * BATCH_SIZE to a batch. Only the owner can do any of this (the Firestore rules check it
 * too). Screens never update their own copies: the live listeners in FamilyDataProvider
 * see the change and every screen follows.
 */

/** Firestore allows 500 writes in one batch; staying well under leaves room to spare. */
export const BATCH_SIZE = 400;

/** `in` queries take at most 30 values. */
const IN_LIMIT = 30;

export type Owner = { uid: string; familyId: string };

const familyDoc = (familyId: string, name: string, id: string) =>
  doc(db, 'families', familyId, name, id);

/** Deletes these documents, BATCH_SIZE at a time, in order. */
export async function deleteInBatches(refs: DocumentReference[]): Promise<void> {
  for (let i = 0; i < refs.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATCH_SIZE).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

/** The owner's dose logs of these medicines. */
async function logRefs({ uid, familyId }: Owner, medicineIds: string[]): Promise<DocumentReference[]> {
  const refs: DocumentReference[] = [];
  for (let i = 0; i < medicineIds.length; i += IN_LIMIT) {
    const snap = await getDocs(
      query(
        collection(db, 'families', familyId, 'doseLogs'),
        where('medicineId', 'in', medicineIds.slice(i, i + IN_LIMIT)),
        where('ownerUid', '==', uid)
      )
    );
    refs.push(...snap.docs.map((d) => d.ref));
  }
  return refs;
}

/** The medicines of a prescription (all the owner's, as only they can add to it). */
async function medicineIdsOf({ uid, familyId }: Owner, prescriptionId: string): Promise<string[]> {
  const snap = await getDocs(
    query(
      collection(db, 'families', familyId, 'medicines'),
      where('prescriptionId', '==', prescriptionId),
      where('ownerUid', '==', uid)
    )
  );
  return snap.docs.map((d) => d.id);
}

/** The prescription and its photo document, if it is the owner's. */
async function prescriptionRefs(owner: Owner, prescriptionId: string): Promise<DocumentReference[]> {
  const ref = familyDoc(owner.familyId, 'prescriptions', prescriptionId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return [];
  const data = snap.data();
  if (data.ownerUid !== owner.uid) throw new Error('Only the person it belongs to can delete it.');
  const photoId = typeof data.photoId === 'string' ? data.photoId : '';
  return photoId ? [ref, familyDoc(owner.familyId, 'prescriptionPhotos', photoId)] : [ref];
}

/**
 * Deletes a medicine and all its dose logs. If its prescription has no other medicine
 * left, the prescription and its photo go too, so History never shows an empty course.
 */
export async function deleteMedicine(owner: Owner, medicineId: string): Promise<void> {
  const ref = familyDoc(owner.familyId, 'medicines', medicineId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const data = snap.data();
  if (data.ownerUid !== owner.uid) throw new Error('Only the person who takes it can delete it.');
  const prescriptionId = typeof data.prescriptionId === 'string' ? data.prescriptionId : '';

  // The medicine first, so it is gone everywhere even if removing old logs fails part-way.
  const refs: DocumentReference[] = [ref, ...(await logRefs(owner, [medicineId]))];
  if (prescriptionId) {
    const others = (await medicineIdsOf(owner, prescriptionId)).filter((id) => id !== medicineId);
    if (others.length === 0) refs.push(...(await prescriptionRefs(owner, prescriptionId)));
  }
  await deleteInBatches(refs);
}

/** Deletes a prescription (a course in History), its photo, its medicines and their logs. */
export async function deletePrescription(owner: Owner, prescriptionId: string): Promise<void> {
  const prescription = await prescriptionRefs(owner, prescriptionId);
  const medicineIds = await medicineIdsOf(owner, prescriptionId);
  await deleteInBatches([
    ...medicineIds.map((id) => familyDoc(owner.familyId, 'medicines', id)),
    ...(await logRefs(owner, medicineIds)),
    ...prescription,
  ]);
}

/**
 * Deletes medicines that are not on a prescription (added before prescriptions existed,
 * grouped in History by what they were for), with their logs.
 */
export async function deleteMedicines(owner: Owner, medicineIds: string[]): Promise<void> {
  for (const id of medicineIds) await deleteMedicine(owner, id);
}

/** Dose steps cut to the first `days` days of the course. */
function stepsWithin(steps: DoseStep[], days: number): DoseStep[] {
  const kept: DoseStep[] = [];
  let left = days;
  for (const step of steps) {
    if (left <= 0) break;
    kept.push({ amount: step.amount, days: Math.min(step.days, left) });
    left -= step.days;
  }
  return kept;
}

/** True if "Stop taking" makes sense: started, and not already finished or stopped. */
export function canStop(medicine: Medicine, today: string): boolean {
  if (medicine.stoppedAt !== null || medicine.startDate > today) return false;
  const end = lastDueDate(medicine);
  return end === null || end >= today;
}

/**
 * Stops a medicine without deleting it: its course now ends today (ongoing ones too) and
 * stoppedAt is set, so it leaves Today straight away, with today's doses still to take,
 * and stays in History with its logs as "Stopped on 20 Dec".
 */
export async function stopMedicine(owner: Owner, medicine: Medicine, now = Date.now()): Promise<void> {
  if (medicine.ownerUid !== owner.uid) throw new Error('Only the person who takes it can stop it.');
  const today = toLocalIsoDate(new Date(now));
  if (medicine.startDate > today) {
    throw new Error(`${medicine.name} has not started yet. Delete it instead.`);
  }
  // Ends today: never later than it would have ended anyway.
  const end = courseEndDate(medicine);
  const lastDay = end !== null && end < today ? end : today;
  const durationDays = daysBetween(medicine.startDate, lastDay) + 1;
  const steps = stepsWithin(medicine.doseSteps, durationDays);
  const { schedule } = medicine;
  await updateDoc(familyDoc(owner.familyId, 'medicines', medicine.id), {
    durationDays,
    // The whole schedule, so a medicine saved before schedules existed gets one too.
    schedule: {
      type: schedule.type,
      interval: schedule.type === 'everyNDays' ? schedule.interval : 1,
      weekdays: schedule.type === 'weekdays' ? schedule.weekdays : [],
      startDate: medicine.startDate,
      durationDays,
    },
    ...(steps.length > 0 ? { doseSteps: steps, strength: steps[0].amount } : {}),
    stoppedAt: serverTimestamp(),
    // From an early test version; never saved together with a schedule.
    everyDays: deleteField(),
    weekdays: deleteField(),
  });
}

/**
 * The delete and stop actions for the signed-in user, ready to call from any screen.
 * Throws if they are not logged in and in a family.
 */
export function useDeletes() {
  const { status, user, family } = useSession();
  const owner = (): Owner => {
    if (status !== 'ready' || !user || !family) {
      throw new Error('You need to be logged in and in a family.');
    }
    return { uid: user.uid, familyId: family.id };
  };
  return {
    deleteMedicine: (medicineId: string) => deleteMedicine(owner(), medicineId),
    deletePrescription: (prescriptionId: string) => deletePrescription(owner(), prescriptionId),
    deleteMedicines: (medicineIds: string[]) => deleteMedicines(owner(), medicineIds),
    stopMedicine: (medicine: Medicine) => stopMedicine(owner(), medicine),
  };
}
