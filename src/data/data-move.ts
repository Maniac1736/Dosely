import {
  collection,
  doc,
  getDocsFromServer,
  limit,
  query,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore';

import { logStep } from './move-log';

/**
 * Moves one user's own data (ownerUid == uid) between two places, keeping every document id
 * so the links between them (prescriptionId, photoId, medicineId and dose log ids) stay right:
 *
 * - a family: families/{familyId}/{prescriptions, prescriptionPhotos, medicines, doseLogs}
 * - "held": users/{uid}/{heldPrescriptions, …}, where it waits privately after Leave family
 *   until the user creates or joins another family.
 *
 * Everything is copied first and only then deleted, so a failure part-way leaves the data
 * complete in the old place (and partly copied in the new one). Running the move again
 * finishes it: copies overwrite themselves because the ids are the same.
 */
export type DataPlace = { familyId: string } | 'held';

export const MOVED_KINDS = ['prescriptions', 'prescriptionPhotos', 'medicines', 'doseLogs'] as const;
export type MovedKind = (typeof MOVED_KINDS)[number];

const HELD_COLLECTIONS: Record<MovedKind, string> = {
  prescriptions: 'heldPrescriptions',
  prescriptionPhotos: 'heldPrescriptionPhotos',
  medicines: 'heldMedicines',
  doseLogs: 'heldDoseLogs',
};

export type RawDoc = { id: string; data: DocumentData };
export type MyData = Record<MovedKind, RawDoc[]>;
export type PlannedWrite = { kind: MovedKind; id: string; data: DocumentData };

// Firestore limits for one batched write, with room to spare:
/** At most 500 writes. */
const MAX_WRITES = 400;
/** At most 10 MiB per request. Photos are up to ~1 MB of text each. */
const MAX_BYTES = 7_000_000;
/**
 * Security rules may look up at most 20 documents per batch. Writing into a family always
 * looks up the family and the user's profile; each prescription, photo or medicine a
 * document points to is one more.
 */
const MAX_LOOKUPS = 14;

function collectionFor(db: Firestore, uid: string, place: DataPlace, kind: MovedKind) {
  return place === 'held'
    ? collection(db, 'users', uid, HELD_COLLECTIONS[kind])
    : collection(db, 'families', place.familyId, kind);
}

/** Reads all of the user's own documents in a place, from the server (fails when offline). */
export async function readMyData(db: Firestore, uid: string, place: DataPlace): Promise<MyData> {
  const read = async (kind: MovedKind) => {
    const ref = collectionFor(db, uid, place, kind);
    const snap = await logStep(`read my ${kind} (ownerUid == ${uid})`, [ref.path], () =>
      getDocsFromServer(query(ref, where('ownerUid', '==', uid)))
    );
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  };
  const [prescriptions, prescriptionPhotos, medicines, doseLogs] = await Promise.all(
    MOVED_KINDS.map(read)
  );
  return { prescriptions, prescriptionPhotos, medicines, doseLogs };
}

/** True if the user left a family and their data is waiting to move into the next one. */
export async function hasHeldData(db: Firestore, uid: string): Promise<boolean> {
  const found = await Promise.all(
    MOVED_KINDS.map((kind) => {
      const ref = collectionFor(db, uid, 'held', kind);
      return logStep(`check held ${kind}`, [ref.path], () =>
        getDocsFromServer(query(ref, limit(1)))
      );
    })
  );
  return found.some((snap) => !snap.empty);
}

export function countDocs(data: MyData): number {
  return MOVED_KINDS.reduce((sum, kind) => sum + data[kind].length, 0);
}

/**
 * Decides what to copy and splits it into batches the rules accept, in order: prescriptions
 * with their photos (each pair in one batch, as the rules check them against each other),
 * then medicines, then dose logs (the rules look up each log's medicine as already saved).
 *
 * Links that point at something missing are tidied so the copy passes the rules: a
 * prescription keeps its photoId only if that photo is moving with it, a medicine keeps its
 * prescriptionId only if that prescription is moving, and a dose log moves only if its
 * medicine moves and still has that time (older logs for a changed time are never shown).
 */
export function planMove(data: MyData): PlannedWrite[][] {
  const photosById = new Map(data.prescriptionPhotos.map((p) => [p.id, p]));
  const prescriptionIds = new Set(data.prescriptions.map((p) => p.id));

  type Unit = { writes: PlannedWrite[]; lookups: string[] };
  const prescriptionUnits: Unit[] = data.prescriptions.map((prescription) => {
    const photoId = typeof prescription.data.photoId === 'string' ? prescription.data.photoId : '';
    const photo = photoId ? photosById.get(photoId) : undefined;
    const photoFits = photo !== undefined && photo.data.prescriptionId === prescription.id;
    const writes: PlannedWrite[] = [
      {
        kind: 'prescriptions',
        id: prescription.id,
        data: photoId && !photoFits ? { ...prescription.data, photoId: '' } : prescription.data,
      },
    ];
    if (photoFits) writes.push({ kind: 'prescriptionPhotos', id: photo.id, data: photo.data });
    return {
      writes,
      lookups: photoFits ? [`prescriptions/${prescription.id}`, `photos/${photo.id}`] : [],
    };
  });

  const movedMedicines = new Map<string, string[]>();
  const medicineUnits: Unit[] = [...data.medicines]
    .sort((a, b) => String(a.data.prescriptionId ?? '').localeCompare(String(b.data.prescriptionId ?? '')))
    .map((medicine) => {
      const prescriptionId = medicine.data.prescriptionId;
      const linked = typeof prescriptionId === 'string' && prescriptionIds.has(prescriptionId);
      const times = Array.isArray(medicine.data.times) ? medicine.data.times : [];
      movedMedicines.set(medicine.id, times);
      const broken = typeof prescriptionId === 'string' && prescriptionId !== '' && !linked;
      return {
        writes: [
          {
            kind: 'medicines',
            id: medicine.id,
            data: broken ? { ...medicine.data, prescriptionId: '' } : medicine.data,
          },
        ],
        lookups: linked ? [`prescriptions/${prescriptionId}`] : [],
      };
    });

  const logUnits: Unit[] = data.doseLogs
    .filter((log) => {
      const { medicineId, date, time } = log.data;
      const times = typeof medicineId === 'string' ? movedMedicines.get(medicineId) : undefined;
      return (
        times !== undefined && times.includes(time) && log.id === `${medicineId}_${date}_${time}`
      );
    })
    .sort((a, b) => String(a.data.medicineId).localeCompare(String(b.data.medicineId)))
    .map((log) => ({
      writes: [{ kind: 'doseLogs', id: log.id, data: log.data }],
      lookups: [`medicines/${log.data.medicineId}`],
    }));

  return [prescriptionUnits, medicineUnits, logUnits].flatMap(chunk);
}

/** Packs units into batches without going over the write, size or rules lookup limits. */
function chunk(units: { writes: PlannedWrite[]; lookups: string[] }[]): PlannedWrite[][] {
  const batches: PlannedWrite[][] = [];
  let writes: PlannedWrite[] = [];
  let bytes = 0;
  let lookups = new Set<string>();

  for (const unit of units) {
    const unitBytes = unit.writes.reduce((sum, w) => sum + JSON.stringify(w.data).length, 0);
    const newLookups = unit.lookups.filter((key) => !lookups.has(key));
    const full =
      writes.length + unit.writes.length > MAX_WRITES ||
      bytes + unitBytes > MAX_BYTES ||
      lookups.size + newLookups.length > MAX_LOOKUPS;
    if (full && writes.length > 0) {
      batches.push(writes);
      writes = [];
      bytes = 0;
      lookups = new Set();
    }
    writes.push(...unit.writes);
    bytes += unitBytes;
    unit.lookups.forEach((key) => lookups.add(key));
  }
  if (writes.length > 0) batches.push(writes);
  return batches;
}

/** Called as the move goes, e.g. to show "Moving your data… 40 of 120". */
export type MoveProgress = (step: { done: number; total: number }) => void;

/**
 * Copies the user's data from one place to the other, then deletes it from where it was.
 * Returns how many documents were moved.
 */
export async function moveMyData(
  db: Firestore,
  uid: string,
  from: DataPlace,
  to: DataPlace,
  onProgress?: MoveProgress
): Promise<number> {
  const data = await readMyData(db, uid, from);
  const batches = planMove(data);
  const copies = batches.reduce((sum, b) => sum + b.length, 0);
  const deletes = countDocs(data);
  const total = copies + deletes;
  let done = 0;
  onProgress?.({ done, total });

  for (const [index, writes] of batches.entries()) {
    const batch = writeBatch(db);
    const paths: string[] = [];
    for (const w of writes) {
      const ref = doc(collectionFor(db, uid, to, w.kind), w.id);
      batch.set(ref, w.data);
      paths.push(`set ${ref.path}`);
    }
    await logStep(`copy batch ${index + 1} of ${batches.length}`, paths, () => batch.commit());
    done += writes.length;
    onProgress?.({ done, total });
  }

  // Only once everything is copied. Logs and medicines first, so nothing is left pointing at
  // a prescription that has gone.
  const refs = (['doseLogs', 'medicines', 'prescriptionPhotos', 'prescriptions'] as const).flatMap(
    (kind) => data[kind].map((d) => doc(collectionFor(db, uid, from, kind), d.id))
  );
  for (let i = 0; i < refs.length; i += MAX_WRITES) {
    const batch = writeBatch(db);
    const part = refs.slice(i, i + MAX_WRITES);
    part.forEach((ref) => batch.delete(ref));
    await logStep(
      `delete old docs ${i + 1}–${i + part.length} of ${refs.length}`,
      part.map((ref) => `delete ${ref.path}`),
      () => batch.commit()
    );
    done += part.length;
    onProgress?.({ done, total });
  }
  return copies;
}
