import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';

import { useToast } from '@/components/toast';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { pickThankYou } from '@/data/medicine-messages';
import type { SkipDetails } from '@/data/skip-reasons';
import type { Dose, DoseStatus } from '@/data/types';

const LAST_THANKS = 'dosely.lastThanks';
let previous: Promise<string | null> | undefined;

// Chain selections across cards, even when two writes finish together. Only the
// generic message is saved locally. Storage failures still leave the in-memory choice.
function nextThankYou(): Promise<string> {
  previous ??= AsyncStorage.getItem(LAST_THANKS).catch(() => null);
  const next = previous.then(pickThankYou);
  previous = next;
  next.then((message) => AsyncStorage.setItem(LAST_THANKS, message)).catch(() => {});
  return next;
}

/** Shared by the urgent card, timeline and any-time doses. */
export function useDoseAction() {
  const { setDoseStatus } = useFamilyData();
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const changeStatus = async (dose: Dose, status: DoseStatus, skip?: SkipDetails | null) => {
    setError(null);
    try {
      await setDoseStatus(dose, status, skip);
    } catch (e) {
      setError(dataErrorMessage(e));
      return;
    }
    if (status === 'taken') toast(await nextThankYou());
  };

  return { changeStatus, error };
}
