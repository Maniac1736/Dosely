import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { db } from '@/lib/firebase';

import { dataErrorMessage } from './firebase-errors';
import { toDoseLogEntry, toMedicine, toNickname } from './firestore-docs';
import { doseLogId, indexLogs, type LogIndex } from './schedule';
import { useSession } from './session';
import type { Dose, DoseLogEntry, DoseStatus, Medicine, MedicineInput } from './types';

type FamilyData = {
  /** False until medicines, dose logs and nicknames have all loaded once. */
  loaded: boolean;
  /** Set if something could not be loaded. */
  error: string | null;
  /** Every medicine in the family, for everyone. Updates live. */
  medicines: Medicine[];
  /** Every dose log in the family, by dose id. Updates live. */
  logs: LogIndex;
  /** The current user's private nicknames for other members, by their uid. */
  nicknames: Record<string, string>;
  /** Adds a medicine for the current user, or changes one of theirs. Returns its id. */
  saveMedicine: (input: MedicineInput, id?: string) => Promise<string>;
  /** Deletes one of the current user's medicines and its dose logs. */
  deleteMedicine: (id: string) => Promise<void>;
  /** Taken / Skip writes a dose log; back to pending (Undo) deletes it. Owner only. */
  setDoseStatus: (dose: Dose, status: DoseStatus) => Promise<void>;
  /** Saves a private nickname for a member. An empty nickname removes it. */
  setNickname: (memberUid: string, nickname: string) => Promise<void>;
};

/** A live Firestore value, tagged with what it was loaded for so stale values are ignored. */
type Loaded<T> = { key: string; value: T; error: string | null };

/** Firestore allows up to 500 writes in one batch. */
const BATCH_LIMIT = 450;

const FamilyDataContext = createContext<FamilyData | null>(null);

/**
 * Keeps the family's medicines and dose logs, and the user's own nicknames, up to date
 * with onSnapshot. Listens only once the user is logged in and in a family.
 */
export function FamilyDataProvider({ children }: PropsWithChildren) {
  const { status, user, family } = useSession();
  const uid = user?.uid ?? null;
  const familyId = status === 'ready' ? (family?.id ?? null) : null;

  const [medicinesSnap, setMedicinesSnap] = useState<Loaded<Medicine[]> | null>(null);
  const [logsSnap, setLogsSnap] = useState<Loaded<DoseLogEntry[]> | null>(null);
  useEffect(() => {
    if (!familyId) return;
    const stopMedicines = onSnapshot(
      collection(db, 'families', familyId, 'medicines'),
      (snap) =>
        setMedicinesSnap({
          key: familyId,
          value: snap.docs.map(toMedicine).filter((m) => m !== null),
          error: null,
        }),
      (err) => setMedicinesSnap({ key: familyId, value: [], error: dataErrorMessage(err) })
    );
    const stopLogs = onSnapshot(
      collection(db, 'families', familyId, 'doseLogs'),
      (snap) =>
        setLogsSnap({
          key: familyId,
          value: snap.docs.map(toDoseLogEntry).filter((l) => l !== null),
          error: null,
        }),
      (err) => setLogsSnap({ key: familyId, value: [], error: dataErrorMessage(err) })
    );
    return () => {
      stopMedicines();
      stopLogs();
    };
  }, [familyId]);

  const nicknameKey = familyId && uid ? uid : null;
  const [nicknamesSnap, setNicknamesSnap] = useState<Loaded<Record<string, string>> | null>(null);
  useEffect(() => {
    if (!nicknameKey) return;
    return onSnapshot(
      collection(db, 'users', nicknameKey, 'nicknames'),
      (snap) =>
        setNicknamesSnap({
          key: nicknameKey,
          value: Object.fromEntries(snap.docs.map(toNickname).filter((n) => n !== null)),
          error: null,
        }),
      (err) => setNicknamesSnap({ key: nicknameKey, value: {}, error: dataErrorMessage(err) })
    );
  }, [nicknameKey]);

  const medicinesNow = familyId !== null && medicinesSnap?.key === familyId ? medicinesSnap : null;
  const logsNow = familyId !== null && logsSnap?.key === familyId ? logsSnap : null;
  const nicknamesNow =
    nicknameKey !== null && nicknamesSnap?.key === nicknameKey ? nicknamesSnap : null;

  const medicines = medicinesNow?.value ?? [];
  const logs = indexLogs(logsNow?.value ?? []);

  const requireFamily = () => {
    if (!uid || !familyId) throw new Error('You need to be logged in and in a family.');
    return { uid, familyId };
  };

  const saveMedicine = async (input: MedicineInput, id?: string) => {
    const { uid, familyId } = requireFamily();
    const medicines = collection(db, 'families', familyId, 'medicines');
    if (id) {
      // ownerUid and createdAt never change.
      await updateDoc(doc(medicines, id), { ...input });
      return id;
    }
    const ref = doc(medicines);
    await setDoc(ref, { ...input, ownerUid: uid, createdAt: serverTimestamp() });
    return ref.id;
  };

  const deleteMedicine = async (id: string) => {
    const { uid, familyId } = requireFamily();
    // The medicine first, so it disappears even if removing old logs fails part-way.
    const refs: DocumentReference[] = [doc(db, 'families', familyId, 'medicines', id)];
    for (const log of logs.values()) {
      if (log.medicineId === id && log.ownerUid === uid) {
        refs.push(doc(db, 'families', familyId, 'doseLogs', log.id));
      }
    }
    for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db);
      refs.slice(i, i + BATCH_LIMIT).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
  };

  const setDoseStatus = async (dose: Dose, status: DoseStatus) => {
    const { uid, familyId } = requireFamily();
    // The rules enforce this too; checking here gives a clear message.
    if (dose.medicine.ownerUid !== uid) {
      throw new Error('Only the person who takes this medicine can mark it.');
    }
    const ref = doc(
      db,
      'families',
      familyId,
      'doseLogs',
      doseLogId(dose.medicine.id, dose.date, dose.time)
    );
    if (status === 'pending') {
      await deleteDoc(ref);
      return;
    }
    await setDoc(ref, {
      ownerUid: uid,
      medicineId: dose.medicine.id,
      date: dose.date,
      time: dose.time,
      status,
      confirmedAt: serverTimestamp(),
    });
  };

  const setNickname = async (memberUid: string, nickname: string) => {
    const { uid } = requireFamily();
    const ref = doc(db, 'users', uid, 'nicknames', memberUid);
    const trimmed = nickname.trim();
    if (trimmed) await setDoc(ref, { nickname: trimmed });
    else await deleteDoc(ref);
  };

  const value: FamilyData = {
    loaded: medicinesNow !== null && logsNow !== null && nicknamesNow !== null,
    error: medicinesNow?.error ?? logsNow?.error ?? nicknamesNow?.error ?? null,
    medicines,
    logs,
    nicknames: nicknamesNow?.value ?? {},
    saveMedicine,
    deleteMedicine,
    setDoseStatus,
    setNickname,
  };

  return <FamilyDataContext value={value}>{children}</FamilyDataContext>;
}

export function useFamilyData(): FamilyData {
  const data = use(FamilyDataContext);
  if (!data) {
    throw new Error('useFamilyData must be used inside <FamilyDataProvider>');
  }
  return data;
}
