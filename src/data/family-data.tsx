import {
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  disableNetwork,
  doc,
  enableNetwork,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { createContext, use, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import i18n from '@/i18n';
import { db } from '@/lib/firebase';

import { useOneTimeCleanup } from './cleanup';
import { writeDoseLog } from './dose-log';
import {
  doseMarks,
  dropMarks,
  hasUnsentMarks,
  markFromDose,
  marksReady,
  onMarksChanged,
  sendMarks,
  settleMarks,
  withMarks,
} from './dose-marks';
import { logDoseAction } from './dose-reminders';
import { hasDueTime, isMisdatedNightLog, offsetForPreviousNight, previousNight } from './dose-timing';
import { dataErrorMessage } from './firebase-errors';
import { toDoseLogEntry, toMedicine, toNickname, toPrescription } from './firestore-docs';
import { resolveMedicineForms } from './medicine-form';
import { MAX_OUTCOME_NOTE } from './outcomes';
import { courseEndDate, doseLogId, indexLogs, isDueOn, stoppedOn, type LogIndex } from './schedule';
import type { SkipDetails } from './skip-reasons';
import { useSession } from './session';
import { snoozesReady } from './snoozes';
import type {
  Dose,
  DoseLogEntry,
  DoseStatus,
  FlaggedMedicineNote,
  Medicine,
  Outcome,
  MedicineInput,
  NewMedicine,
  Prescription,
  PrescriptionInput,
  PrescriptionPhoto,
} from './types';

type FamilyData = {
  /** False until medicines, dose logs and nicknames have all loaded once. */
  loaded: boolean;
  /** Set if something could not be loaded. */
  error: string | null;
  /** Every medicine in the family, for everyone. Updates live. */
  medicines: Medicine[];
  /** Every dose log in the family, by dose id. Updates live. */
  logs: LogIndex;
  /** Every prescription in the family (without photos). Updates live. */
  prescriptions: Prescription[];
  /** The current user's private nicknames for other members, by their uid. */
  nicknames: Record<string, string>;
  /**
   * Changes one of the current user's medicines (its prescription stays the same). A
   * stopped medicine whose course now goes past its stop day is no longer stopped.
   * (Deleting and stopping are in data/delete.)
   */
  saveMedicine: (input: MedicineInput, id: string) => Promise<void>;
  /** Saves a prescription, its photo (if any) and all its medicines in one go. Returns its id. */
  createPrescription: (
    details: PrescriptionInput,
    medicines: NewMedicine[],
    photo: PrescriptionPhoto | null
  ) => Promise<string>;
  /**
   * Changes what one of the current user's prescriptions was for, its doctor and its date.
   * Its medicines get the new "what for" too (they show it), in the same write.
   */
  savePrescriptionDetails: (
    prescriptionId: string,
    details: Pick<Prescription, 'problem' | 'doctor' | 'date'>
  ) => Promise<void>;
  /** Adds a photo to one of the current user's prescriptions that has none yet. */
  addPrescriptionPhoto: (prescriptionId: string, photo: PrescriptionPhoto) => Promise<void>;
  /**
   * Saves how one of the current user's prescriptions went. With `flag`, also adds that
   * medicine to their flagged medicines, in the same write.
   */
  saveOutcome: (
    prescriptionId: string,
    answer: { outcome: Outcome; note: string; reactionMedicine: string },
    flag: FlaggedMedicineNote | null
  ) => Promise<void>;
  /**
   * Taken / Skip writes a dose log (a skip can say why); back to pending (Undo) deletes it.
   * Owner only.
   */
  setDoseStatus: (dose: Dose, status: DoseStatus, skip?: SkipDetails | null) => Promise<void>;
  /** Saves a private nickname for a member. An empty nickname removes it. */
  setNickname: (memberUid: string, nickname: string) => Promise<void>;
};

/** A live Firestore value, tagged with what it was loaded for so stale values are ignored. */
type Loaded<T> = { key: string; value: T; error: string | null };

const FamilyDataContext = createContext<FamilyData | null>(null);

/**
 * Keeps the family's medicines and dose logs, and the user's own nicknames, up to date
 * with onSnapshot. Listens only once the user is logged in and in a family.
 */
/**
 * A medicine's fields as saved. `schedule` holds how often, with a copy of the start date
 * and course length, as { type, interval, weekdays, startDate, durationDays }. doseSteps
 * and anyTime are left out when not used (deleted on an update, in case they were set
 * before), and so are everyDays and weekdays from an early test version. So are the
 * reminder times, which only an any-time medicine has.
 */
function medicineFields(
  { schedule, doseSteps, anyTime, remindTimes, ...rest }: MedicineInput,
  update: boolean
) {
  const fields: Record<string, unknown> = {
    ...rest,
    schedule: {
      type: schedule.type,
      interval: schedule.type === 'everyNDays' ? schedule.interval : 1,
      // A medicine read as "weekly" is saved as "weekdays" with its one day.
      weekdays: schedule.type === 'weekdays' ? schedule.weekdays : [],
      startDate: rest.startDate,
      durationDays: rest.durationDays,
    },
  };
  const optional: Record<string, unknown> = {
    doseSteps: doseSteps.length > 0 ? doseSteps.map(({ days, amount }) => ({ days, amount })) : null,
    anyTime: anyTime ? true : null,
    remindTimes: anyTime && remindTimes.length > 0 ? remindTimes : null,
    // Replaced by remindTimes: taken off medicines saved before it.
    remindAt: null,
    remindAgainAt: null,
    everyDays: null,
    weekdays: null,
  };
  for (const [key, value] of Object.entries(optional)) {
    if (value !== null) fields[key] = value;
    else if (update) fields[key] = deleteField();
  }
  return fields;
}

export function FamilyDataProvider({ children }: PropsWithChildren) {
  const { status, user, family } = useSession();
  const uid = user?.uid ?? null;
  const familyId = status === 'ready' ? (family?.id ?? null) : null;
  // Once per account and family: removes leftovers from older versions (see data/cleanup).
  useOneTimeCleanup();

  const [medicinesSnap, setMedicinesSnap] = useState<Loaded<Medicine[]> | null>(null);
  const [logsSnap, setLogsSnap] = useState<Loaded<DoseLogEntry[]> | null>(null);
  const [prescriptionsSnap, setPrescriptionsSnap] = useState<Loaded<Prescription[]> | null>(null);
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
      (snap) => {
        const value = snap.docs.map(toDoseLogEntry).filter((l) => l !== null);
        // Straight from the server: marks it has now (or no longer needs) can go.
        if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) settleMarks(value);
        setLogsSnap({ key: familyId, value, error: null });
      },
      (err) => setLogsSnap({ key: familyId, value: [], error: dataErrorMessage(err) })
    );
    // Photos are in their own collection, so this never downloads images.
    const stopPrescriptions = onSnapshot(
      collection(db, 'families', familyId, 'prescriptions'),
      (snap) =>
        setPrescriptionsSnap({
          key: familyId,
          value: snap.docs.map(toPrescription).filter((p) => p !== null),
          error: null,
        }),
      (err) => setPrescriptionsSnap({ key: familyId, value: [], error: dataErrorMessage(err) })
    );
    return () => {
      stopMedicines();
      stopLogs();
      stopPrescriptions();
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

  // Doses marked on this phone (see data/dose-marks), laid over the logs until the listener
  // has them, so a dose marked from a reminder, with the app in the background or closed,
  // shows as marked the moment the app opens. Read before anything shows (with the snoozes,
  // for "Snoozed until").
  const [marks, setMarks] = useState(doseMarks);
  const [marksLoaded, setMarksLoaded] = useState(false);
  useEffect(() => {
    const stop = onMarksChanged(() => setMarks(doseMarks()));
    Promise.all([marksReady(), snoozesReady()])
      .catch(() => {})
      .then(() => {
        setMarks(doseMarks());
        setMarksLoaded(true);
      });
    return stop;
  }, []);

  // Marks still to send go when the app opens, when it comes back, and every minute while
  // one waits (no network, say).
  const unsent = uid !== null && hasUnsentMarks(uid);
  useEffect(() => {
    if (!uid || !familyId) return;
    const send = () => {
      if (hasUnsentMarks(uid)) void sendMarks(uid);
    };
    send();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') send();
    });
    const timer = unsent ? setInterval(send, 60_000) : undefined;
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [uid, familyId, unsent]);

  // Back from the background, the listeners' connection may have gone quiet without
  // noticing: connect again at once, so changes made meanwhile (on another phone, say) show.
  useEffect(() => {
    let awaySince: number | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        awaySince ??= Date.now();
        return;
      }
      const away = awaySince === null ? 0 : Date.now() - awaySince;
      awaySince = null;
      if (away < 20_000) return;
      disableNetwork(db)
        .then(() => enableNetwork(db))
        .catch((e) => console.warn('Could not reconnect to Firestore', e));
    });
    return () => subscription.remove();
  }, []);

  const medicinesNow = familyId !== null && medicinesSnap?.key === familyId ? medicinesSnap : null;
  const logsNow = familyId !== null && logsSnap?.key === familyId ? logsSnap : null;
  const prescriptionsNow =
    familyId !== null && prescriptionsSnap?.key === familyId ? prescriptionsSnap : null;
  const nicknamesNow =
    nicknameKey !== null && nicknamesSnap?.key === nicknameKey ? nicknamesSnap : null;

  const medicines = useMemo(
    () => resolveMedicineForms(medicinesNow?.value ?? [], prescriptionsNow?.value ?? []),
    [medicinesNow, prescriptionsNow]
  );
  const logs = indexLogs(
    withMarks(logsNow?.value ?? [], uid, marks),
    new Set(medicines.filter((m) => m.anyTime).map((m) => m.id))
  );

  // Older versions saved an after-midnight tap for last night's evening dose under today's
  // date, so tonight's dose looked taken. Move each of your own such logs back to the night
  // it belongs to (or drop it if that night already has one). They never count for today
  // either way (see indexLogs).
  const moving = useRef(new Set<string>());
  useEffect(() => {
    if (!uid || !familyId || !logsNow || !medicinesNow) return;
    const byId = new Map(logsNow.value.map((l) => [l.id, l]));
    for (const log of logsNow.value) {
      if (log.ownerUid !== uid || moving.current.has(log.id)) continue;
      const medicine = medicinesNow.value.find((m) => m.id === log.medicineId);
      if (!isMisdatedNightLog(log, medicine?.anyTime)) continue;
      const night = previousNight(log);
      if (!medicine || medicine.ownerUid !== uid || !isDueOn(medicine, night)) continue;
      moving.current.add(log.id);
      const logsRef = collection(db, 'families', familyId, 'doseLogs');
      const targetId = doseLogId(log.medicineId, night, log.time);
      const batch = writeBatch(db);
      if (!byId.has(targetId)) {
        const offset = offsetForPreviousNight(log);
        batch.set(doc(logsRef, targetId), {
          ownerUid: uid,
          medicineId: log.medicineId,
          date: night,
          time: log.time,
          status: log.status,
          confirmedAt: serverTimestamp(),
          ...(offset !== undefined && hasDueTime({ medicine }) ? { minutesOffset: offset } : {}),
          ...(log.status === 'skipped' && log.skipReason ? { skipReason: log.skipReason } : {}),
          ...(log.status === 'skipped' && log.skipNote ? { skipNote: log.skipNote } : {}),
        });
      }
      batch.delete(doc(logsRef, log.id));
      batch.commit().catch((e) => {
        moving.current.delete(log.id);
        console.warn('Could not move a dose log to last night', e);
      });
    }
  }, [uid, familyId, logsNow, medicinesNow]);

  const requireFamily = () => {
    if (!uid || !familyId) throw new Error(i18n.t('errors.needFamily'));
    return { uid, familyId };
  };

  const saveMedicine = async (input: MedicineInput, id: string) => {
    const { familyId } = requireFamily();
    const existing = medicines.find((m) => m.id === id);
    const stopDay = existing ? stoppedOn(existing) : null;
    const end = courseEndDate(input);
    const restarted = stopDay !== null && (end === null || end > stopDay);
    // ownerUid, prescriptionId and createdAt never change.
    await updateDoc(doc(db, 'families', familyId, 'medicines', id), {
      ...medicineFields(input, true),
      ...(restarted ? { stoppedAt: deleteField() } : {}),
    });
  };

  const photoFields = (uid: string, prescriptionId: string, photo: PrescriptionPhoto) => ({
    ownerUid: uid,
    prescriptionId,
    imageBase64: photo.base64,
    createdAt: serverTimestamp(),
  });

  const createPrescription = async (
    details: PrescriptionInput,
    medicines: NewMedicine[],
    photo: PrescriptionPhoto | null
  ) => {
    const { uid, familyId } = requireFamily();
    const family = (name: string) => collection(db, 'families', familyId, name);
    const prescriptionRef = doc(family('prescriptions'));
    const photoRef = photo ? doc(family('prescriptionPhotos')) : null;

    // One batch: the prescription, its photo and its medicines are saved together or not at all.
    const batch = writeBatch(db);
    batch.set(prescriptionRef, {
      ...details,
      ownerUid: uid,
      photoId: photoRef?.id ?? '',
      createdAt: serverTimestamp(),
    });
    if (photo && photoRef) batch.set(photoRef, photoFields(uid, prescriptionRef.id, photo));
    for (const { id, ...medicine } of medicines) {
      batch.set(doc(family('medicines'), id), {
        ...medicineFields(medicine, false),
        ownerUid: uid,
        prescriptionId: prescriptionRef.id,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return prescriptionRef.id;
  };

  const savePrescriptionDetails = async (
    prescriptionId: string,
    details: Pick<Prescription, 'problem' | 'doctor' | 'date'>
  ) => {
    const { uid, familyId } = requireFamily();
    const problem = details.problem.trim();
    const batch = writeBatch(db);
    batch.update(doc(db, 'families', familyId, 'prescriptions', prescriptionId), {
      problem,
      doctor: details.doctor.trim(),
      date: details.date,
    });
    for (const medicine of medicines) {
      if (medicine.prescriptionId !== prescriptionId || medicine.ownerUid !== uid) continue;
      if (medicine.problem === problem) continue;
      batch.update(doc(db, 'families', familyId, 'medicines', medicine.id), { problem });
    }
    await batch.commit();
  };

  const addPrescriptionPhoto = async (prescriptionId: string, photo: PrescriptionPhoto) => {
    const { uid, familyId } = requireFamily();
    const photoRef = doc(collection(db, 'families', familyId, 'prescriptionPhotos'));
    const batch = writeBatch(db);
    batch.set(photoRef, photoFields(uid, prescriptionId, photo));
    batch.update(doc(db, 'families', familyId, 'prescriptions', prescriptionId), {
      photoId: photoRef.id,
    });
    await batch.commit();
  };

  const saveOutcome = async (
    prescriptionId: string,
    answer: { outcome: Outcome; note: string; reactionMedicine: string },
    flag: FlaggedMedicineNote | null
  ) => {
    const { uid, familyId } = requireFamily();
    const batch = writeBatch(db);
    batch.update(doc(db, 'families', familyId, 'prescriptions', prescriptionId), {
      outcome: answer.outcome,
      outcomeNote: answer.note.trim().slice(0, MAX_OUTCOME_NOTE),
      reactionMedicine: answer.outcome === 'reaction' ? answer.reactionMedicine : '',
      outcomeAt: serverTimestamp(),
    });
    if (flag) {
      batch.update(doc(db, 'users', uid), {
        flaggedMedicines: arrayUnion(flag),
        // No longer used; removed from older profiles because the rules do not allow it.
        relation: deleteField(),
      });
    }
    await batch.commit();
  };

  const setDoseStatus = async (dose: Dose, status: DoseStatus, skip?: SkipDetails | null) => {
    const { uid, familyId } = requireFamily();
    if (status === 'pending') {
      // Undo: open again at once, even if a mark was still on its way.
      await dropMarks([dose.id]);
      await writeDoseLog(familyId, uid, dose, status);
      return;
    }
    // Shows at once, cancels the dose's follow-up, and is sent (again later if need be).
    await logDoseAction(markFromDose(uid, dose, status, skip));
  };

  const setNickname = async (memberUid: string, nickname: string) => {
    const { uid } = requireFamily();
    const ref = doc(db, 'users', uid, 'nicknames', memberUid);
    const trimmed = nickname.trim();
    if (trimmed) await setDoc(ref, { nickname: trimmed });
    else await deleteDoc(ref);
  };

  const value: FamilyData = {
    loaded:
      marksLoaded &&
      medicinesNow !== null &&
      logsNow !== null &&
      prescriptionsNow !== null &&
      nicknamesNow !== null,
    error:
      medicinesNow?.error ??
      logsNow?.error ??
      prescriptionsNow?.error ??
      nicknamesNow?.error ??
      null,
    medicines,
    logs,
    prescriptions: prescriptionsNow?.value ?? [],
    nicknames: nicknamesNow?.value ?? {},
    saveMedicine,
    createPrescription,
    savePrescriptionDetails,
    addPrescriptionPhoto,
    saveOutcome,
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
