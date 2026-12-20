import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, getDocs, query, where, type DocumentReference } from 'firebase/firestore';
import { useEffect } from 'react';

import { db } from '@/lib/firebase';

import { deleteInBatches, type Owner } from './delete';
import { useSession } from './session';

/**
 * A one-time tidy-up of things left behind by older versions of the app, which deleted a
 * medicine without its prescription or its logs: the user's prescriptions with no
 * medicines, dose logs of medicines that no longer exist, and photos of prescriptions that
 * no longer exist. Only the user's own documents, once per account and family on this
 * phone (remembered in AsyncStorage). Deleting now goes through data/delete, which never
 * leaves these behind.
 */

const doneKey = ({ uid, familyId }: Owner) => `dosely.cleanup.v1.${uid}.${familyId}`;

async function own({ uid, familyId }: Owner, name: string) {
  const snap = await getDocs(
    query(collection(db, 'families', familyId, name), where('ownerUid', '==', uid))
  );
  return snap.docs;
}

/** Finds and deletes the user's leftovers. Returns how many documents were deleted. */
export async function deleteOrphans(owner: Owner): Promise<number> {
  // Read the children before their parents, so anything added while this runs is seen
  // with its parent and never taken for a leftover.
  const photos = await own(owner, 'prescriptionPhotos');
  const logs = await own(owner, 'doseLogs');
  const prescriptions = await own(owner, 'prescriptions');
  const medicines = await own(owner, 'medicines');

  const prescriptionIds = new Set(prescriptions.map((d) => d.id));
  const medicineIds = new Set(medicines.map((d) => d.id));
  const usedPrescriptions = new Set(
    medicines.map((d) => d.data().prescriptionId).filter((id) => typeof id === 'string' && id)
  );

  const refs: DocumentReference[] = [];
  for (const p of prescriptions) {
    if (usedPrescriptions.has(p.id)) continue;
    refs.push(p.ref);
    // Its photo goes with it.
    prescriptionIds.delete(p.id);
  }
  for (const log of logs) {
    if (!medicineIds.has(log.data().medicineId)) refs.push(log.ref);
  }
  for (const photo of photos) {
    if (!prescriptionIds.has(photo.data().prescriptionId)) refs.push(photo.ref);
  }
  await deleteInBatches(refs);
  return refs.length;
}

/**
 * Runs deleteOrphans once for the signed-in user and family, in the background, when the
 * app starts. If it fails (e.g. offline) it tries again next time.
 */
export function useOneTimeCleanup() {
  const { status, user, family } = useSession();
  const uid = status === 'ready' ? (user?.uid ?? null) : null;
  const familyId = status === 'ready' ? (family?.id ?? null) : null;

  useEffect(() => {
    if (!uid || !familyId) return;
    const owner = { uid, familyId };
    let cancelled = false;
    (async () => {
      if ((await AsyncStorage.getItem(doneKey(owner))) === 'done' || cancelled) return;
      const count = await deleteOrphans(owner);
      if (count > 0) console.log(`Cleaned up ${count} leftover documents`);
      await AsyncStorage.setItem(doneKey(owner), 'done');
    })().catch((e) => console.warn('Could not clean up leftovers', e));
    return () => {
      cancelled = true;
    };
  }, [uid, familyId]);
}
