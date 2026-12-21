import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import i18n from '@/i18n';
import { db } from '@/lib/firebase';

import { dataErrorMessage } from './firebase-errors';
import { useSession } from './session';

export type PhotoState =
  | { status: 'none' }
  | { status: 'loading' }
  | { status: 'ready'; base64: string }
  | { status: 'error'; message: string };

/**
 * Loads one prescription photo (only when a screen needs it, since photos are large).
 * Pass an empty id when the prescription has no photo.
 */
export function usePrescriptionPhoto(photoId: string): PhotoState {
  const { family } = useSession();
  const familyId = family?.id ?? null;
  const key = familyId && photoId ? `${familyId}/${photoId}` : null;
  const [loaded, setLoaded] = useState<{ key: string; state: PhotoState } | null>(null);

  useEffect(() => {
    if (!familyId || !photoId) return;
    const thisKey = `${familyId}/${photoId}`;
    return onSnapshot(
      doc(db, 'families', familyId, 'prescriptionPhotos', photoId),
      (snap) => {
        const base64 = snap.exists() ? snap.data().imageBase64 : null;
        setLoaded({
          key: thisKey,
          state:
            typeof base64 === 'string' && base64
              ? { status: 'ready', base64 }
              : { status: 'error', message: i18n.t('photos.notFound') },
        });
      },
      (err) =>
        setLoaded({ key: thisKey, state: { status: 'error', message: dataErrorMessage(err) } })
    );
  }, [familyId, photoId]);

  if (!key) return { status: 'none' };
  return loaded?.key === key ? loaded.state : { status: 'loading' };
}
