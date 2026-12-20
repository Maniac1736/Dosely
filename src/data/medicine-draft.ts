import { toLocalIsoDate } from './format';
import { anyTimeSlots, isValidIsoDate } from './schedule';
import type { Medicine, MedicineInput, WithFood } from './types';

/** How the amount is measured: mg for tablets, ml for syrups, drops, or typed in full. */
export type AmountUnit = 'mg' | 'ml' | 'drops' | 'other';

/** Which days it is taken: every day, every other day, chosen days of the week, or every N days. */
export type RepeatChoice = 'daily' | 'alternate' | 'weekdays' | 'every';

/**
 * A medicine being typed into a form. Plain data, so it can also be filled in by code:
 * for example a later step that reads the prescription photo can pass its guesses to
 * newMedicineDraft() and the person only checks them.
 */
export type MedicineDraft = {
  /** Stable key for lists of drafts. */
  key: string;
  name: string;
  /** The number, e.g. "500" or "2.5". With unit "other", the whole text, e.g. "1 tablet". */
  amount: string;
  unit: AmountUnit;
  /** set: at the times below. any: any time of day, `anyCount` times a day. */
  timing: 'set' | 'any';
  /** "HH:MM", earliest first. Only used with timing "set". */
  times: string[];
  /** How many times a day, 1 to 3, with timing "any". */
  anyCount: number;
  withFood: WithFood;
  startDate: string;
  repeat: RepeatChoice;
  /** For "weekdays": 0 Sunday to 6 Saturday. */
  weekdays: number[];
  /** For "every": the number of days typed, e.g. "3". */
  everyText: string;
  length: 'days' | 'ongoing';
  daysText: string;
  problem: string;
  notes: string;
};

export const MAX_TIMES = 6;
const MAX_DAYS = 3650;
/** The longest gap for "every N days". */
export const MAX_EVERY_DAYS = 30;

let nextKey = 1;

export function newMedicineDraft(fields: Partial<Omit<MedicineDraft, 'key'>> = {}): MedicineDraft {
  return {
    name: '',
    amount: '',
    unit: 'mg',
    timing: 'set',
    anyCount: 1,
    withFood: 'after',
    startDate: toLocalIsoDate(new Date()),
    repeat: 'daily',
    weekdays: [],
    everyText: '3',
    length: 'days',
    daysText: '5',
    problem: '',
    notes: '',
    ...fields,
    times: [...new Set(fields.times ?? [])].sort(),
    key: `draft-${nextKey++}`,
  };
}

/** "500 mg" -> 500 and mg. Anything that is not a number and a known unit stays as typed. */
export function splitStrength(strength: string): Pick<MedicineDraft, 'amount' | 'unit'> {
  const text = strength.trim();
  if (!text) return { amount: '', unit: 'mg' };
  const match = text.match(/^(\d+(?:[.,]\d+)?)\s*(mg|ml|drops?)$/i);
  if (!match) return { amount: text, unit: 'other' };
  const unit = match[2].toLowerCase();
  return { amount: match[1], unit: unit.startsWith('drop') ? 'drops' : (unit as 'mg' | 'ml') };
}

export function draftFromMedicine(medicine: Medicine): MedicineDraft {
  return newMedicineDraft({
    name: medicine.name,
    ...splitStrength(medicine.strength),
    ...(medicine.anyTime
      ? { timing: 'any' as const, times: [], anyCount: Math.min(3, Math.max(1, medicine.times.length)) }
      : { timing: 'set' as const, times: medicine.times }),
    withFood: medicine.withFood,
    startDate: medicine.startDate,
    ...repeatFromMedicine(medicine),
    length: medicine.durationDays === null ? 'ongoing' : 'days',
    daysText: medicine.durationDays ? String(medicine.durationDays) : '5',
    problem: medicine.problem,
    notes: medicine.notes,
  });
}

function repeatFromMedicine(
  medicine: Medicine
): Pick<MedicineDraft, 'repeat' | 'weekdays' | 'everyText'> {
  if (medicine.weekdays.length > 0) {
    return { repeat: 'weekdays', weekdays: medicine.weekdays, everyText: '3' };
  }
  if (medicine.everyDays === 2) return { repeat: 'alternate', weekdays: [], everyText: '3' };
  if (medicine.everyDays > 2) {
    return { repeat: 'every', weekdays: [], everyText: String(medicine.everyDays) };
  }
  return { repeat: 'daily', weekdays: [], everyText: '3' };
}

/** The repeat pattern a draft stands for, or null while "every N days" has no valid N. */
export function draftRepeat(draft: MedicineDraft): Pick<Medicine, 'everyDays' | 'weekdays'> | null {
  switch (draft.repeat) {
    case 'daily':
      return { everyDays: 1, weekdays: [] };
    case 'alternate':
      return { everyDays: 2, weekdays: [] };
    case 'weekdays':
      return { everyDays: 1, weekdays: [...new Set(draft.weekdays)].sort() };
    case 'every': {
      const n = Number(draft.everyText.trim());
      return Number.isInteger(n) && n >= 2 && n <= MAX_EVERY_DAYS
        ? { everyDays: n, weekdays: [] }
        : null;
    }
  }
}

/** The medicine to save, or a message saying what to fix. */
export function validateMedicineDraft(draft: MedicineDraft): MedicineInput | string {
  const name = draft.name.trim();
  if (!name) return 'Please enter the medicine name.';
  const amount = draft.amount.trim();
  if (amount && draft.unit !== 'other' && !/^\d+([.,]\d+)?$/.test(amount)) {
    return `Please enter how much ${name} as a number, like 500 or 2.5. Or choose Other to type it in words.`;
  }
  const anyTime = draft.timing === 'any';
  if (!anyTime && draft.times.length === 0) {
    return `Please add at least one time to take ${name}, or choose Any time of day.`;
  }
  if (!isValidIsoDate(draft.startDate.trim())) {
    return `Please enter the start date for ${name} as year-month-day, like 2026-12-18.`;
  }
  const repeat = draftRepeat(draft);
  if (!repeat) {
    return `Please enter how often to take ${name} as a number of days from 2 to ${MAX_EVERY_DAYS}, like 3.`;
  }
  if (draft.repeat === 'weekdays' && repeat.weekdays.length === 0) {
    return `Please choose at least one day of the week for ${name}.`;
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
    strength: !amount ? '' : draft.unit === 'other' ? amount : `${amount} ${draft.unit}`,
    times: anyTime ? anyTimeSlots(Math.min(3, Math.max(1, draft.anyCount))) : draft.times,
    anyTime,
    withFood: draft.withFood,
    startDate: draft.startDate.trim(),
    durationDays,
    ...repeat,
    problem: draft.problem.trim(),
    notes: draft.notes.trim(),
  };
}
