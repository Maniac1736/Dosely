import { toLocalIsoDate } from './format';
import { isValidIsoDate } from './schedule';
import type { Medicine, MedicineInput, WithFood } from './types';

/**
 * A medicine being typed into a form. Plain data, so it can also be filled in by code:
 * for example a later step that reads the prescription photo can pass its guesses to
 * newMedicineDraft() and the person only checks them.
 */
export type MedicineDraft = {
  /** Stable key for lists of drafts. */
  key: string;
  name: string;
  strength: string;
  /** "HH:MM", earliest first. */
  times: string[];
  withFood: WithFood;
  startDate: string;
  length: 'days' | 'ongoing';
  daysText: string;
  problem: string;
  notes: string;
};

export const MAX_TIMES = 6;
const MAX_DAYS = 3650;

let nextKey = 1;

export function newMedicineDraft(fields: Partial<Omit<MedicineDraft, 'key'>> = {}): MedicineDraft {
  return {
    name: '',
    strength: '',
    withFood: 'after',
    startDate: toLocalIsoDate(new Date()),
    length: 'days',
    daysText: '5',
    problem: '',
    notes: '',
    ...fields,
    times: [...new Set(fields.times ?? [])].sort(),
    key: `draft-${nextKey++}`,
  };
}

export function draftFromMedicine(medicine: Medicine): MedicineDraft {
  return newMedicineDraft({
    name: medicine.name,
    strength: medicine.strength,
    times: medicine.times,
    withFood: medicine.withFood,
    startDate: medicine.startDate,
    length: medicine.durationDays === null ? 'ongoing' : 'days',
    daysText: medicine.durationDays ? String(medicine.durationDays) : '5',
    problem: medicine.problem,
    notes: medicine.notes,
  });
}

/** The medicine to save, or a message saying what to fix. */
export function validateMedicineDraft(draft: MedicineDraft): MedicineInput | string {
  const name = draft.name.trim();
  if (!name) return 'Please enter the medicine name.';
  if (draft.times.length === 0) return `Please add at least one time to take ${name}.`;
  if (!isValidIsoDate(draft.startDate.trim())) {
    return `Please enter the start date for ${name} as year-month-day, like 2026-12-18.`;
  }
  let durationDays: number | null = null;
  if (draft.length === 'days') {
    durationDays = Number(draft.daysText.trim());
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > MAX_DAYS) {
      return `Please enter the number of days for ${name} as a whole number, like 5. Or choose Ongoing.`;
    }
  }
  return {
    name,
    strength: draft.strength.trim(),
    times: draft.times,
    withFood: draft.withFood,
    startDate: draft.startDate.trim(),
    durationDays,
    problem: draft.problem.trim(),
    notes: draft.notes.trim(),
  };
}
