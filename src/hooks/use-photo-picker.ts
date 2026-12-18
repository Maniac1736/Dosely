import { useState } from 'react';

import { dataErrorMessage } from '@/data/firebase-errors';
import { pickPrescriptionPhoto, type PhotoSource } from '@/data/prescription-photo';
import type { PrescriptionPhoto } from '@/data/types';

/** Takes or chooses a photo and compresses it, with a busy flag and a friendly error. */
export function usePhotoPicker() {
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** The compressed photo, or null if cancelled or it failed (see `error`). */
  const pick = async (source: PhotoSource): Promise<PrescriptionPhoto | null> => {
    setError(null);
    setPreparing(true);
    try {
      return await pickPrescriptionPhoto(source);
    } catch (e) {
      setError(dataErrorMessage(e));
      return null;
    } finally {
      setPreparing(false);
    }
  };

  return { pick, preparing, error };
}
