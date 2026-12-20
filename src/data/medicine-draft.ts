import { toLocalIsoDate } from './format';
import { anyTimeSlots, isValidIsoDate, weekdayOf } from './schedule';
import type { DoseStep, Medicine, MedicineInput, Schedule, ScheduleType, WithFood } from './types';

/** How the amount is measured: mg for tablets, ml for syrups, drops, or typed in full. */
export type AmountUnit = 'mg' | 'ml' | 'drops' | 'other';

/** One step of a changing dose, as typed. */
export type StepDraft = {
  /** Stable key for the list. */
  key: string;
  daysText: string;
  amount: string;
};

/**
 * A medicine being typed into a form, in the form's order: name and amount, how many days,
 * how often, whether the dose changes, and at what times. Plain data, so it can also be
 * filled in by code: for example a later step that reads the prescription photo can pass
 * its guesses to newMedicineDraft() and the person only checks them.
 */
export type MedicineDraft = {
  /** Stable key for lists of drafts. */
  key: string;
  name: string;
  /** The number, e.g. "500" or "2.5". With unit "other", the whole text, e.g. "1 tablet". */
  amount: string;
  unit: AmountUnit;

  /** For how many days: a number of days, or ongoing (no end date). */
  length: 'days' | 'ongoing';
  daysText: string;
  startDate: string;

  /** How often. */
  how: ScheduleType;
  /** For "every X days": the number typed, e.g. "2". */
  intervalText: string;
  /** For "specific days of the week": 0 Sunday to 6 Saturday. */
  weekdays: number[];
  /** For "once a week": the day, 0 Sunday to 6 Saturday. */
  weeklyDay: number;

  /** "Does the dose change over the days?" With steps, the course is their total length. */
  stepsOn: boolean;
  steps: StepDraft[];

  /** At what times: set times, or any time of day (`anyCount` times a day). */
  timing: 'set' | 'any';
  /** "HH:MM", earliest first. Only used with timing "set". */
  times: string[];
  /** How many times a day, 1 to 3, with timing "any". */
  anyCount: number;

  withFood: WithFood;
  problem: string;
  notes: string;
};

export const MAX_TIMES = 6;
const MAX_DAYS = 3650;
/** The longest gap for "every X days". */
export const MAX_INTERVAL = 30;
/**
 * The most steps a changing dose can have (the Firestore rules allow up to 6), and the
 * longest a step can be.
 */
export const MAX_STEPS = 6;
const MAX_STEP_DAYS = 365;

let nextKey = 1;

export function newStepDraft(fields: Partial<Omit<StepDraft, 'key'>> = {}): StepDraft {
  return { daysText: '', amount: '', ...fields, key: `step-${nextKey++}` };
}

export function newMedicineDraft(fields: Partial<Omit<MedicineDraft, 'key'>> = {}): MedicineDraft {
  const startDate = fields.startDate ?? toLocalIsoDate(new Date());
  return {
    name: '',
    amount: '',
    unit: 'mg',
    length: 'days',
    daysText: '5',
    how: 'daily',
    intervalText: '2',
    weekdays: [],
    weeklyDay: isValidIsoDate(startDate) ? weekdayOf(startDate) : 0,
    stepsOn: false,
    steps: [newStepDraft(), newStepDraft()],
    timing: 'set',
    anyCount: 1,
    withFood: 'after',
    problem: '',
    notes: '',
    ...fields,
    startDate,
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
  const { schedule } = medicine;
  const stepsOn = medicine.doseSteps.length > 0;
  return newMedicineDraft({
    name: medicine.name,
    ...splitStrength(stepsOn ? '' : medicine.strength),
    length: medicine.durationDays === null ? 'ongoing' : 'days',
    daysText: medicine.durationDays ? String(medicine.durationDays) : '5',
    startDate: medicine.startDate,
    how: schedule.type,
    intervalText: String(schedule.type === 'everyNDays' ? schedule.interval : 2),
    weekdays: schedule.type === 'weekdays' ? schedule.weekdays : [],
    weeklyDay: schedule.type === 'weekly' ? (schedule.weekdays[0] ?? 0) : weekdayOf(medicine.startDate),
    stepsOn,
    steps: stepsOn
      ? medicine.doseSteps.map((s) => newStepDraft({ daysText: String(s.days), amount: s.amount }))
      : [newStepDraft(), newStepDraft()],
    ...(medicine.anyTime
      ? {
          timing: 'any' as const,
          times: [],
          anyCount: Math.min(3, Math.max(1, medicine.times.length)),
        }
      : { timing: 'set' as const, times: medicine.times }),
    withFood: medicine.withFood,
    problem: medicine.problem,
    notes: medicine.notes,
  });
}

/** The steps as numbers, or null while any step's days are not a whole number from 1 to 365. */
export function draftSteps(draft: MedicineDraft): DoseStep[] | null {
  const steps: DoseStep[] = [];
  for (const step of draft.steps) {
    const days = Number(step.daysText.trim());
    if (!Number.isInteger(days) || days < 1 || days > MAX_STEP_DAYS) return null;
    steps.push({ days, amount: step.amount.trim() });
  }
  return steps;
}

/** Total days of the steps typed so far (ignoring steps without a valid number of days). */
export function stepTotal(draft: MedicineDraft): number {
  return draft.steps.reduce((sum, step) => {
    const days = Number(step.daysText.trim());
    return Number.isInteger(days) && days > 0 ? sum + days : sum;
  }, 0);
}

/** The schedule a draft stands for, or null while "every X days" has no valid number. */
export function draftSchedule(draft: MedicineDraft): Schedule | null {
  switch (draft.how) {
    case 'daily':
    case 'asNeeded':
      return { type: draft.how, interval: 1, weekdays: [] };
    case 'everyNDays': {
      const n = Number(draft.intervalText.trim());
      return Number.isInteger(n) && n >= 2 && n <= MAX_INTERVAL
        ? { type: 'everyNDays', interval: n, weekdays: [] }
        : null;
    }
    case 'weekdays':
      return { type: 'weekdays', interval: 1, weekdays: [...new Set(draft.weekdays)].sort() };
    case 'weekly':
      return { type: 'weekly', interval: 1, weekdays: [draft.weeklyDay] };
  }
}

/** The single amount as it is saved, e.g. "500 mg", "5 ml" or "1 tablet". */
export function draftStrength(draft: MedicineDraft): string {
  const amount = draft.amount.trim();
  if (!amount) return '';
  return draft.unit === 'other' ? amount : `${amount} ${draft.unit}`;
}

/** The medicine to save, or a message saying what to fix. */
export function validateMedicineDraft(draft: MedicineDraft): MedicineInput | string {
  const name = draft.name.trim();
  if (!name) return 'Please enter the medicine name.';

  const startDate = draft.startDate.trim();
  if (!isValidIsoDate(startDate)) {
    return `Please enter the start date for ${name} as year-month-day, like 2026-12-18.`;
  }

  const schedule = draftSchedule(draft);
  if (!schedule) {
    return `Please enter how often to take ${name} as a number of days from 2 to ${MAX_INTERVAL}, like 2.`;
  }
  if (schedule.type === 'weekdays' && schedule.weekdays.length === 0) {
    return `Please choose at least one day of the week for ${name}.`;
  }

  let doseSteps: DoseStep[] = [];
  let strength = '';
  let durationDays: number | null = null;
  if (draft.stepsOn) {
    if (draft.steps.length === 0) return `Please add at least one step for ${name}, or turn off "Does the dose change?".`;
    if (draft.steps.length > MAX_STEPS) return `${name} can have up to ${MAX_STEPS} steps.`;
    const steps = draftSteps(draft);
    if (!steps) {
      return `Please enter the number of days for each step of ${name} as a whole number, like 3.`;
    }
    const missing = steps.findIndex((s) => !s.amount);
    if (missing >= 0) return `Please enter the amount for step ${missing + 1} of ${name}, like 1 tablet.`;
    durationDays = steps.reduce((sum, s) => sum + s.days, 0);
    if (durationDays > MAX_DAYS) return `The steps for ${name} add up to more than ${MAX_DAYS} days.`;
    doseSteps = steps;
    strength = steps[0].amount;
  } else {
    const amount = draft.amount.trim();
    if (amount && draft.unit !== 'other' && !/^\d+([.,]\d+)?$/.test(amount)) {
      return `Please enter how much ${name} as a number, like 500 or 2.5. Or choose Other to type it in words.`;
    }
    strength = draftStrength(draft);
    if (draft.length === 'days') {
      durationDays = Number(draft.daysText.trim());
      if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > MAX_DAYS) {
        return `Please enter the number of days for ${name} as a whole number, like 5. Or choose Ongoing.`;
      }
    }
  }

  const asNeeded = schedule.type === 'asNeeded';
  const anyTime = !asNeeded && draft.timing === 'any';
  if (!asNeeded && !anyTime && draft.times.length === 0) {
    return `Please add at least one time to take ${name}, or choose Any time of day.`;
  }

  return {
    name,
    strength,
    times: asNeeded ? [] : anyTime ? anyTimeSlots(Math.min(3, Math.max(1, draft.anyCount))) : draft.times,
    anyTime,
    withFood: draft.withFood,
    startDate,
    durationDays,
    schedule,
    doseSteps,
    problem: draft.problem.trim(),
    notes: draft.notes.trim(),
  };
}
