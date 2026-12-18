import { createContext, use, useState, type PropsWithChildren } from 'react';

import { useCurrentUser } from './current-user';
import { toLocalIsoDateTime } from './format';
import { getMedicine } from './queries';
import { buildTodaysDoses } from './sample-data';
import type { DoseLog } from './sample-data';
import type { DoseStatus } from './types';

type DoseStore = {
  doses: DoseLog[];
  /** True if the current user owns this dose and may mark it taken or skipped. */
  canUpdateDose: (dose: DoseLog) => boolean;
  /** Ignored (with a warning) unless the current user owns the dose. */
  setDoseStatus: (doseId: string, status: DoseStatus) => void;
};

const DoseContext = createContext<DoseStore | null>(null);

/** Holds today's dose logs in memory. Will be replaced by Firebase later. */
export function DoseProvider({ children }: PropsWithChildren) {
  const { sampleMemberId } = useCurrentUser();
  const [doses, setDoses] = useState<DoseLog[]>(() => buildTodaysDoses());

  const canUpdateDose = (dose: DoseLog) =>
    sampleMemberId !== null && getMedicine(dose.medicineId)?.memberId === sampleMemberId;

  const setDoseStatus = (doseId: string, status: DoseStatus) => {
    const dose = doses.find((d) => d.id === doseId);
    // Enforced here too, not only by hiding buttons: only the owner can update a dose.
    if (!dose || !canUpdateDose(dose)) {
      console.warn(`Dose ${doseId} can only be updated by its owner.`);
      return;
    }
    const takenAt = status === 'taken' ? toLocalIsoDateTime(new Date()) : undefined;
    setDoses((prev) => prev.map((d) => (d.id === doseId ? { ...d, status, takenAt } : d)));
  };

  return <DoseContext value={{ doses, canUpdateDose, setDoseStatus }}>{children}</DoseContext>;
}

export function useDoses(): DoseStore {
  const store = use(DoseContext);
  if (!store) {
    throw new Error('useDoses must be used inside <DoseProvider>');
  }
  return store;
}
