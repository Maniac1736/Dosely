import { addDays, daysBetween, toLocalIsoDate } from './format';
import { anyTimeSlots, courseEndDate, isValidIsoDate } from './schedule';
import type { DoseStep, Medicine, MedicineForm, MedicineInput, Schedule, WithFood } from './types';

/** How the amount is measured: mg for tablets, ml for syrups, drops, or typed in full. */
export type AmountUnit = 'mg' | 'ml' | 'drops' | 'other';

/** One step of a changing dose, as typed. */
export type StepDraft = {
  /** Stable key for the list. */
  key: string;
  daysText: string;
  amount: string;
};

/** The three big "How often" choices. Custom is every X days or days of the week. */
export type HowOften = 'daily' | 'asNeeded' | 'custom';
export type CustomKind = 'everyNDays' | 'weekdays';

/**
 * How long: a number of days (or weeks), ongoing, or for "only when needed" until a date.
 * - count: `countText` days, or weeks for a custom schedule with `countUnit` weeks
 * - ongoing: no end date
 * - until: up to and including `untilDate` (only when needed)
 */
export type LengthKind = 'count' | 'ongoing' | 'until';

/**
 * A field of a medicine read from a prescription photo that the person should check: the
 * reader was not sure of it, or could not read it at all. It gets a "Please check" label
 * until the person changes it.
 */
export type CheckField =
  | 'name'
  | 'strength'
  | 'food'
  | 'notes'
  | 'howOften'
  | 'times'
  | 'durationDays';

/**
 * A medicine being typed in, in the order of the Add prescription steps: what it is (name,
 * amount, form, food, notes), how often (with times and dose steps) and how long. Plain
 * data, so it can also be filled in by code: reading the prescription photo fills it in
 * (see ai-prefill) and the person only checks it.
 *
 * A saved or scanned form takes priority over the icon inferred from the draft.
 */
export type MedicineDraft = {
  /** Stable key for lists of drafts. */
  key: string;

  // What it is.
  name: string;
  /** The number, e.g. "500" or "2.5". With unit "other", the whole text, e.g. "1 tablet". */
  amount: string;
  unit: AmountUnit;
  form: MedicineForm | null;
  withFood: WithFood | null;
  problem: string;
  notes: string;

  // How often.
  how: HowOften | null;
  /** For Custom: which of the two, or null until one is picked. */
  custom: CustomKind | null;
  /** For every X days: 2 (alternate days) to MAX_INTERVAL. */
  interval: number;
  /** For specific days of the week: 0 Sunday to 6 Saturday. */
  weekdays: number[];
  /** At set times, or any time of day (`anyCount` times a day). */
  timing: 'set' | 'any';
  /** "HH:MM", earliest first. Only used with timing "set". */
  times: string[];
  /** How many times a day, 1 to 3, with timing "any". */
  anyCount: number;
  /** "Does the dose change over the days?" With steps, the course is their total length. */
  stepsOn: boolean;
  steps: StepDraft[];

  // How long.
  startDate: string;
  length: LengthKind;
  countText: string;
  /** Weeks only for a custom schedule; every day is counted in days. */
  countUnit: 'days' | 'weeks';
  untilDate: string;

  /** Fields to check, for a medicine read from a photo. Empty when typed in by hand. */
  check: CheckField[];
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
    form: null,
    withFood: 'after',
    problem: '',
    notes: '',
    how: 'daily',
    custom: null,
    interval: 2,
    weekdays: [],
    timing: 'set',
    anyCount: 1,
    stepsOn: false,
    steps: [newStepDraft(), newStepDraft()],
    length: 'count',
    countText: '5',
    countUnit: 'days',
    untilDate: '',
    check: [],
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
  const { schedule, durationDays } = medicine;
  const stepsOn = medicine.doseSteps.length > 0;
  const custom = schedule.type === 'everyNDays' || schedule.type === 'weekdays';
  const asNeeded = schedule.type === 'asNeeded';
  // A custom course of whole weeks is shown in weeks, e.g. 56 days as 8 weeks.
  const inWeeks = custom && durationDays !== null && durationDays % 7 === 0;
  return newMedicineDraft({
    name: medicine.name,
    ...splitStrength(stepsOn ? '' : medicine.strength),
    form: medicine.form,
    withFood: medicine.withFood,
    problem: medicine.problem,
    notes: medicine.notes,
    how: asNeeded ? 'asNeeded' : custom ? 'custom' : 'daily',
    custom: schedule.type === 'everyNDays' || schedule.type === 'weekdays' ? schedule.type : null,
    interval: schedule.type === 'everyNDays' ? schedule.interval : 2,
    weekdays: schedule.type === 'weekdays' ? schedule.weekdays : [],
    ...(medicine.anyTime
      ? {
          timing: 'any' as const,
          times: [],
          anyCount: Math.min(3, Math.max(1, medicine.times.length)),
        }
      : { timing: 'set' as const, times: medicine.times }),
    stepsOn,
    steps: stepsOn
      ? medicine.doseSteps.map((s) => newStepDraft({ daysText: String(s.days), amount: s.amount }))
      : [newStepDraft(), newStepDraft()],
    startDate: medicine.startDate,
    length: durationDays === null ? 'ongoing' : asNeeded ? 'until' : 'count',
    countText:
      durationDays === null ? '5' : String(inWeeks ? durationDays / 7 : durationDays),
    countUnit: inWeeks ? 'weeks' : 'days',
    untilDate: asNeeded ? (courseEndDate(medicine) ?? '') : '',
  });
}

/** Which "Please check" label each draft field belongs to. */
const CHECK_FIELD: Partial<Record<keyof MedicineDraft, CheckField>> = {
  name: 'name',
  amount: 'strength',
  unit: 'strength',
  withFood: 'food',
  notes: 'notes',
  how: 'howOften',
  custom: 'howOften',
  interval: 'howOften',
  weekdays: 'howOften',
  timing: 'times',
  times: 'times',
  anyCount: 'times',
  length: 'durationDays',
  countText: 'durationDays',
  countUnit: 'durationDays',
  untilDate: 'durationDays',
};

/**
 * The draft with `fields` changed by the person. A field they change no longer needs a
 * "Please check" label.
 */
export function editDraft(draft: MedicineDraft, fields: Partial<MedicineDraft>): MedicineDraft {
  const touched = new Set(
    Object.keys(fields).map((key) => CHECK_FIELD[key as keyof MedicineDraft])
  );
  const check = draft.check.filter((f) => !touched.has(f));
  return { ...draft, ...fields, check };
}

/** Moves a draft to another "How often", keeping "How long" sensible for it. */
export function withHowOften(draft: MedicineDraft, how: HowOften): MedicineDraft {
  let { length, countUnit } = draft;
  // Only when needed is ongoing unless an end date is given; the others have a length.
  if (how === 'asNeeded' && length === 'count') length = 'ongoing';
  if (how !== 'asNeeded' && length === 'until') length = 'count';
  if (how === 'daily') countUnit = 'days';
  const fields: Partial<MedicineDraft> = { how };
  // Only what really changed counts as checked: "How long" stays flagged if it was.
  if (length !== draft.length) fields.length = length;
  if (countUnit !== draft.countUnit) fields.countUnit = countUnit;
  return editDraft(draft, fields);
}

/** Steps only apply to medicines with set doses, not "only when needed". */
export function usesSteps(draft: MedicineDraft): boolean {
  return draft.stepsOn && draft.how !== 'asNeeded';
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

/** The schedule a draft stands for, or null while Custom has nothing chosen. */
export function draftSchedule(draft: MedicineDraft): Schedule | null {
  if (!draft.how) return null;
  if (draft.how === 'daily' || draft.how === 'asNeeded') {
    return { type: draft.how, interval: 1, weekdays: [] };
  }
  if (draft.custom === 'everyNDays') {
    const n = Math.round(draft.interval);
    return n >= 2 && n <= MAX_INTERVAL ? { type: 'everyNDays', interval: n, weekdays: [] } : null;
  }
  if (draft.custom === 'weekdays') {
    return { type: 'weekdays', interval: 1, weekdays: [...new Set(draft.weekdays)].sort() };
  }
  return null;
}

/** The single amount as it is saved, e.g. "500 mg", "5 ml" or "1 tablet". */
export function draftStrength(draft: MedicineDraft): string {
  const amount = draft.amount.trim();
  if (!amount) return '';
  return draft.unit === 'other' ? amount : `${amount} ${draft.unit}`;
}

/** Infer the icon only, never a dose or instruction. Specific names take priority over ml. */
export function draftForm(draft: MedicineDraft): MedicineForm {
  if (draft.form) return draft.form;
  const text = [draft.name, draft.amount, draft.unit].join(' ');
  if (/\b(inhalers?|rotacaps?)\b/i.test(text)) return 'inhaler';
  if (/\b(inj|injections?)\b/i.test(text)) return 'injection';
  if (/\b(cream|gel|ointment)\b/i.test(text)) return 'cream';
  if (/\bdrops?\b/i.test(text)) return 'drops';
  if (/\bsoftgels?\b/i.test(text)) return 'softgel';
  if (/\b(cap|caps|capsules?)\b/i.test(text)) return 'capsule';
  if (/\b(syrup|liquid|suspension)\b|(?:\b|\d)ml\b/i.test(text)) return 'liquid';
  return 'tablet';
}

/** "Paracetamol 650 mg", or "Medicine 2" while it has no name. */
export function draftTitle(draft: MedicineDraft, number: number): string {
  const name = draft.name.trim();
  if (!name) return `Medicine ${number}`;
  return [name, usesSteps(draft) ? '' : draftStrength(draft)].filter(Boolean).join(' ');
}

/** Step 2: what it is. A message saying what to fix, or null. */
export function checkBasics(draft: MedicineDraft): string | null {
  const name = draft.name.trim();
  if (!name) return 'Please enter the medicine name.';
  const amount = draft.amount.trim();
  if (amount && draft.unit !== 'other' && !/^\d+([.,]\d+)?$/.test(amount)) {
    return `Please enter how much ${name} as a number, like 500 or 2.5. Or choose Other to type it in words.`;
  }
  if (!draft.withFood) return `Please choose when to take ${name}: before, after or with food, or any time.`;
  return null;
}

/** Step 3: how often, its times and dose steps. A message saying what to fix, or null. */
export function checkHowOften(draft: MedicineDraft): string | null {
  const name = draft.name.trim() || 'this medicine';
  if (!draft.how) return `Please choose how often to take ${name}.`;
  if (draft.how === 'custom') {
    if (!draft.custom) return `Please choose Every X days or Specific days of the week for ${name}.`;
    const schedule = draftSchedule(draft);
    if (!schedule) return `Please choose every 2 to ${MAX_INTERVAL} days for ${name}.`;
    if (schedule.type === 'weekdays' && schedule.weekdays.length === 0) {
      return `Please choose at least one day of the week for ${name}.`;
    }
  }
  if (draft.how !== 'asNeeded' && draft.timing === 'set' && draft.times.length === 0) {
    return `Please add at least one time to take ${name}, or choose Any time of day.`;
  }
  if (usesSteps(draft)) {
    if (draft.steps.length === 0) {
      return `Please add at least one step for ${name}, or turn off "Does the dose change?".`;
    }
    if (draft.steps.length > MAX_STEPS) return `${name} can have up to ${MAX_STEPS} steps.`;
    const steps = draftSteps(draft);
    if (!steps) {
      return `Please enter the number of days for each step of ${name} as a whole number, like 3.`;
    }
    const missing = steps.findIndex((s) => !s.amount);
    if (missing >= 0) return `Please enter the amount for step ${missing + 1} of ${name}, like 1 tablet.`;
    const total = steps.reduce((sum, s) => sum + s.days, 0);
    if (total > MAX_DAYS) return `The steps for ${name} add up to more than ${MAX_DAYS} days.`;
  }
  return null;
}

/**
 * The course length in days: from the steps, the number of days or weeks (weeks × 7), or
 * up to the "until" date; null for ongoing. A message saying what to fix if it is not valid.
 */
export function draftDuration(draft: MedicineDraft): number | null | string {
  const name = draft.name.trim() || 'this medicine';
  const startDate = draft.startDate.trim();
  if (!isValidIsoDate(startDate)) {
    return `Please enter the start date for ${name} as year-month-day, like 2026-12-18.`;
  }
  if (usesSteps(draft)) {
    const steps = draftSteps(draft);
    return steps ? steps.reduce((sum, s) => sum + s.days, 0) : 'Please finish the dose steps first.';
  }
  if (draft.length === 'ongoing') return null;
  if (draft.length === 'until' && draft.how === 'asNeeded') {
    const until = draft.untilDate.trim();
    if (!isValidIsoDate(until)) {
      return `Please enter the "until" date for ${name} as year-month-day, like 2027-01-31. Or choose Ongoing.`;
    }
    const days = daysBetween(startDate, until) + 1;
    if (days < 1) return `The "until" date for ${name} is before its start date.`;
    if (days > MAX_DAYS) return `The "until" date for ${name} is more than 10 years away.`;
    return days;
  }
  const weeks = draft.how === 'custom' && draft.countUnit === 'weeks';
  const count = Number(draft.countText.trim());
  const max = weeks ? Math.floor(MAX_DAYS / 7) : MAX_DAYS;
  if (!Number.isInteger(count) || count < 1 || count > max) {
    return `Please enter how many ${weeks ? 'weeks' : 'days'} for ${name} as a whole number, like ${weeks ? 8 : 5}. Or choose Ongoing.`;
  }
  return weeks ? count * 7 : count;
}

/** Step 4: how long. A message saying what to fix, or null. */
export function checkHowLong(draft: MedicineDraft): string | null {
  const duration = draftDuration(draft);
  return typeof duration === 'string' ? duration : null;
}

/** The last calendar day of the course as typed so far, or null if ongoing or not valid. */
export function draftEndDate(draft: MedicineDraft): string | null {
  const duration = draftDuration(draft);
  if (typeof duration !== 'number') return null;
  return addDays(draft.startDate.trim(), duration - 1);
}

/** The medicine to save, or a message saying what to fix. */
export function validateMedicineDraft(draft: MedicineDraft): MedicineInput | string {
  const problem = checkBasics(draft) ?? checkHowOften(draft) ?? checkHowLong(draft);
  if (problem) return problem;
  const schedule = draftSchedule(draft);
  const durationDays = draftDuration(draft);
  const { withFood } = draft;
  if (!schedule || typeof durationDays === 'string' || !withFood) {
    return 'Please check the medicine again.';
  }

  const doseSteps = usesSteps(draft) ? (draftSteps(draft) ?? []) : [];
  const asNeeded = schedule.type === 'asNeeded';
  const anyTime = !asNeeded && draft.timing === 'any';

  return {
    name: draft.name.trim(),
    strength: doseSteps.length > 0 ? doseSteps[0].amount : draftStrength(draft),
    form: draftForm(draft),
    times: asNeeded
      ? []
      : anyTime
        ? anyTimeSlots(Math.min(3, Math.max(1, draft.anyCount)))
        : draft.times,
    anyTime,
    withFood,
    startDate: draft.startDate.trim(),
    durationDays,
    schedule,
    doseSteps,
    problem: draft.problem.trim(),
    notes: draft.notes.trim(),
  };
}
