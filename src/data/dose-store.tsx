import { createContext, use, useState, type PropsWithChildren } from 'react';

import { buildTodaysDoses } from './sample-data';
import type { DoseLog, DoseStatus } from './types';

type DoseStore = {
  doses: DoseLog[];
  setDoseStatus: (doseId: string, status: DoseStatus) => void;
};

const DoseContext = createContext<DoseStore | null>(null);

/** Holds today's dose logs in memory. Will be replaced by Firebase later. */
export function DoseProvider({ children }: PropsWithChildren) {
  const [doses, setDoses] = useState<DoseLog[]>(buildTodaysDoses);

  const setDoseStatus = (doseId: string, status: DoseStatus) => {
    setDoses((prev) => prev.map((d) => (d.id === doseId ? { ...d, status } : d)));
  };

  return <DoseContext value={{ doses, setDoseStatus }}>{children}</DoseContext>;
}

export function useDoses(): DoseStore {
  const store = use(DoseContext);
  if (!store) {
    throw new Error('useDoses must be used inside <DoseProvider>');
  }
  return store;
}
