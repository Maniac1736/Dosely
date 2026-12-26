import { getRandomValues } from 'expo-crypto';

import type { TFunction } from '@/i18n';


import { addDays, daysBetween, toLocalIsoDate } from './format';
import { guessMedicineForm } from './medicine-form';
import { anyTimeSlots, courseEndDate, isValidIsoDate, lastDueDate } from './schedule';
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
export type CheckField = 'name' | 'howOften' | 'times' | 'durationDays';

/**
 * A medicine being typed in, in the order of the Add prescription steps: what it is (name,
 * amount, form, food, notes), how often (with times and dose steps) and how long. Plain
 * data, so it can also be filled in by code: reading the prescription photo fills it in
 * (see ai-prefill) and the person only checks it.
 *
 * A saved or scanned form takes priority over the icon inferred from the draft.
 */
export type MedicineDraft = {
  /** The future Firestore document id, or the existing id when editing. */
  id: string;

  // What it is.
  name: string;
  /** The number, e.g. "500" or "2.5". With unit "other", the whole text, e.g. "1 tablet". */
  amount: string;
  unit: AmountUnit | null;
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
  /** How many times a day, 1 to MAX_TIMES, with timing "any". */
  anyCount: number;
  /** With timing "any": whether to be reminded on each day it is due. */
  remind: boolean;
  /** "HH:MM" reminder times, earliest first: at least `anyCount` of them when `remind` is on. */
  remindTimes: string[];
  /** "Does the dose change over the days?" With steps, the course is their total length. */
  stepsOn: boolean;
  steps: StepDraft[];

  // How long.
  startDate: string;
  length: LengthKind | null;
  countText: string;
  /** Weeks only for a custom schedule; every day is counted in days. */
  countUnit: 'days' | 'weeks';
  untilDate: string;

  /** Fields to check, for a medicine read from a photo. Empty when typed in by hand. */
  check: CheckField[];
};

export const MAX_TIMES = 6;

/**
 * Reminder times to start from for an any-time medicine taken `count` times a day, spread
 * over the waking day. The person can change or add to them.
 */
const SPREAD_REMINDERS: Record<number, string[]> = {
  1: ['09:00'],
  2: ['09:00', '20:00'],
  3: ['09:00', '14:00', '20:00'],
  4: ['08:00', '12:00', '16:00', '20:00'],
  5: ['08:00', '11:00', '14:00', '17:00', '20:00'],
  6: ['08:00', '10:00', '12:00', '15:00', '18:00', '21:00'],
};

/**
 * `times` topped up to at least `count` times (never more than MAX_TIMES), adding the
 * spread-out times for that count that aren't there yet, earliest first.
 */
export function fillReminderTimes(times: string[], count: number): string[] {
  const n = Math.min(MAX_TIMES, Math.max(1, count));
  const result = [...new Set(times)];
  for (const time of SPREAD_REMINDERS[n] ?? SPREAD_REMINDERS[MAX_TIMES]) {
    if (result.length >= n) break;
    if (!result.includes(time)) result.push(time);
  }
  return result.sort();
}

/**
 * How many more reminder times an any-time medicine needs: there must be at least one for
 * each time a day it is taken. 0 when it has enough, or doesn't use them.
 */
export function missingReminders(draft: MedicineDraft): number {
  if (draft.how === 'asNeeded' || draft.timing !== 'any' || !draft.remind) return 0;
  return Math.max(0, draft.anyCount - new Set(draft.remindTimes).size);
}
const MAX_DAYS = 3650;
/** The longest gap for "every X days". */
export const MAX_INTERVAL = 30;
/**
 * The most steps a changing dose can have (the Firestore rules allow up to 6), and the
 * longest a step can be.
 */
export const MAX_STEPS = 6;
const MAX_STEP_DAYS = 365;
/** "How long" to start with: 5 days for every day, 4 weeks for a custom schedule. */
const DEFAULT_DAYS = '5';
const DEFAULT_WEEKS = '4';

let nextKey = 1;

export function newStepDraft(fields: Partial<Omit<StepDraft, 'key'>> = {}): StepDraft {
  return { daysText: '', amount: '', ...fields, key: `step-${nextKey++}` };
}

// Allocate once so the preview and saved medicine use the same palette entry.
function newMedicineId(): string {
  const bytes = getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function newMedicineDraft(fields: Partial<MedicineDraft> = {}): MedicineDraft {
  const startDate = fields.startDate ?? toLocalIsoDate(new Date());
  return {
    name: '',
    amount: '',
    unit: 'mg',
    form: null,
    withFood: null,
    problem: '',
    notes: '',
    how: 'daily',
    custom: null,
    interval: 2,
    weekdays: [],
    timing: 'set',
    anyCount: 1,
    remind: false,
    remindTimes: [],
    stepsOn: false,
    steps: [newStepDraft(), newStepDraft()],
    length: 'count',
    countText: DEFAULT_DAYS,
    countUnit: 'days',
    untilDate: '',
    check: [],
    ...fields,
    startDate,
    times: [...new Set(fields.times ?? [])].sort(),
    id: fields.id ?? newMedicineId(),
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
    id: medicine.id,
    name: medicine.name,
    ...splitStrength(stepsOn ? '' : medicine.strength),
    form: medicine.formGuessed ? null : medicine.form,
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
          anyCount: Math.min(MAX_TIMES, Math.max(1, medicine.times.length)),
          remind: medicine.remindTimes.length > 0,
          remindTimes: medicine.remindTimes,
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
  // A missing duration from a scan still needs an explicit choice for as-needed use.
  if (how === 'asNeeded' && length === 'count') {
    length = draft.check.includes('durationDays') || !draft.countText ? null : 'ongoing';
  }
  if (how !== 'asNeeded' && length !== 'ongoing') length = 'count';
  let { countText } = draft;
  // The untouched default of 5 days means a single dose for "every Monday", so a custom
  // schedule starts at 4 weeks instead (and back to 5 days for every day).
  const untouched = !draft.check.includes('durationDays');
  if (how === 'custom' && untouched && countUnit === 'days' && countText === DEFAULT_DAYS) {
    countUnit = 'weeks';
    countText = DEFAULT_WEEKS;
  }
  if (how === 'daily' && untouched && countUnit === 'weeks' && countText === DEFAULT_WEEKS) {
    countText = DEFAULT_DAYS;
  }
  if (how === 'daily') countUnit = 'days';
  // Switching frequency does not confirm an uncertain course length.
  return { ...editDraft(draft, { how }), length, countUnit, countText };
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
  return !draft.unit || draft.unit === 'other' ? amount : `${amount} ${draft.unit}`;
}

/** Infer the icon only, never a dose or instruction. Specific names take priority over ml. */
export function draftForm(draft: MedicineDraft): MedicineForm {
  if (draft.form) return draft.form;
  const strength = usesSteps(draft) ? draft.steps[0]?.amount ?? '' : draftStrength(draft);
  return guessMedicineForm(draft.name, strength || draft.unit || '', draft.notes);
}

/** "Paracetamol 650 mg", or "Medicine 2" while it has no name. */
export function draftTitle(t: TFunction, draft: MedicineDraft, number: number): string {
  const name = draft.name.trim();
  if (!name) return t('medicineCheck.untitled', { number });
  return [name, usesSteps(draft) ? '' : draftStrength(draft)].filter(Boolean).join(' ');
}

/** Step 2: what it is. A message saying what to fix, or null. */
export function checkBasics(t: TFunction, draft: MedicineDraft): string | null {
  const name = draft.name.trim();
  if (!name) return t('medicineCheck.name');
  const amount = draft.amount.trim();
  if (amount && draft.unit && draft.unit !== 'other' && !/^\d+([.,]\d+)?$/.test(amount)) {
    return t('medicineCheck.amountNumber', { name });
  }
  if (isZeroAmount(amount)) return t('medicineCheck.amountZero', { name });
  return null;
}

/** A number written as 0, like "0", "0 tablets" or "0.0 ml": never a real dose. */
export function isZeroAmount(text: string): boolean {
  const match = text.trim().match(/^(\d+(?:[.,]\d+)?)(\s|$)/);
  return match !== null && Number(match[1].replace(',', '.')) === 0;
}

/** Step 3: how often, its times and dose steps. A message saying what to fix, or null. */
export function checkHowOften(t: TFunction, draft: MedicineDraft): string | null {
  const name = draft.name.trim() || t('medicineCheck.thisMedicine');
  if (!draft.how) return t('medicineCheck.howOften', { name });
  if (draft.how === 'custom') {
    if (!draft.custom) return t('medicineCheck.customKind', { name });
    const schedule = draftSchedule(draft);
    if (!schedule) return t('medicineCheck.interval', { name, max: MAX_INTERVAL });
    if (schedule.type === 'weekdays' && schedule.weekdays.length === 0) {
      return t('medicineCheck.weekday', { name });
    }
  }
  if (draft.how !== 'asNeeded' && draft.timing === 'set' && draft.times.length === 0) {
    return t('medicineCheck.time');
  }
  const missing = missingReminders(draft);
  if (missing > 0) {
    return t('medicineCheck.moreReminders', { name, count: draft.anyCount });
  }
  if (usesSteps(draft)) {
    if (draft.steps.length === 0) return t('medicineCheck.noSteps', { name });
    if (draft.steps.length > MAX_STEPS) return t('medicineCheck.tooManySteps', { name, max: MAX_STEPS });
    const steps = draftSteps(draft);
    if (!steps) return t('medicineCheck.stepDays', { name });
    const missing = steps.findIndex((s) => !s.amount);
    if (missing >= 0) return t('medicineCheck.stepAmount', { name, step: missing + 1 });
    const zero = steps.findIndex((s) => isZeroAmount(s.amount));
    if (zero >= 0) return t('medicineCheck.stepAmountZero', { name, step: zero + 1 });
    const total = steps.reduce((sum, s) => sum + s.days, 0);
    if (total > MAX_DAYS) return t('medicineCheck.stepsTooLong', { name, max: MAX_DAYS });
  }
  return null;
}

/**
 * The course length in days: from the steps, the number of days or weeks (weeks × 7), or
 * up to the "until" date; null for ongoing. A message saying what to fix if it is not valid.
 */
export function draftDuration(t: TFunction, draft: MedicineDraft): number | null | string {
  const name = draft.name.trim() || t('medicineCheck.thisMedicine');
  const startDate = draft.startDate.trim();
  if (!isValidIsoDate(startDate)) return t('medicineCheck.startDate');
  if (usesSteps(draft)) {
    const steps = draftSteps(draft);
    return steps ? steps.reduce((sum, s) => sum + s.days, 0) : t('medicineCheck.finishSteps');
  }
  if (!draft.length) return t('medicineCheck.howLong');
  if (draft.length === 'ongoing') return null;
  if (draft.length === 'until' && draft.how === 'asNeeded') {
    const until = draft.untilDate.trim();
    if (!isValidIsoDate(until)) return t('medicineCheck.endDate');
    const days = daysBetween(startDate, until) + 1;
    if (days < 1) return t('medicineCheck.untilBeforeStart', { name });
    if (days > MAX_DAYS) return t('medicineCheck.untilTooFar', { name });
    return days;
  }
  const weeks = draft.how === 'custom' && draft.countUnit === 'weeks';
  const count = Number(draft.countText.trim());
  const max = weeks ? Math.floor(MAX_DAYS / 7) : MAX_DAYS;
  if (!Number.isInteger(count) || count < 1 || count > max) {
    return t(weeks ? 'medicineCheck.countWeeks' : 'medicineCheck.countDays', { max });
  }
  return weeks ? count * 7 : count;
}

/** Step 4: how long. A message saying what to fix, or null. */
export function checkHowLong(t: TFunction, draft: MedicineDraft): string | null {
  const duration = draftDuration(t, draft);
  return typeof duration === 'string' ? duration : null;
}

/** The last day a dose is due as typed so far, or null if ongoing or not valid. */
export function draftEndDate(t: TFunction, draft: MedicineDraft): string | null {
  const duration = draftDuration(t, draft);
  if (typeof duration !== 'number') return null;
  const startDate = draft.startDate.trim();
  const schedule = draftSchedule(draft);
  // The last day a dose is due, e.g. the last Sunday of the 4 weeks.
  return schedule
    ? lastDueDate({ startDate, durationDays: duration, schedule })
    : addDays(startDate, duration - 1);
}

/** The medicine to save, or a message saying what to fix. */
export function validateMedicineDraft(t: TFunction, draft: MedicineDraft): MedicineInput | string {
  const problem = checkBasics(t, draft) ?? checkHowOften(t, draft) ?? checkHowLong(t, draft);
  if (problem) return problem;
  const schedule = draftSchedule(draft);
  const durationDays = draftDuration(t, draft);
  if (!schedule || typeof durationDays === 'string') {
    return t('medicineCheck.checkAgain');
  }

  const doseSteps = usesSteps(draft) ? (draftSteps(draft) ?? []) : [];
  const asNeeded = schedule.type === 'asNeeded';
  const anyTime = !asNeeded && draft.timing === 'any';

  return {
    name: draft.name.trim(),
    strength: doseSteps.length > 0 ? doseSteps[0].amount : draftStrength(draft),
    form: draftForm(draft),
    formGuessed: draft.form === null,
    times: asNeeded
      ? []
      : anyTime
        ? anyTimeSlots(draft.anyCount)
        : draft.times,
    anyTime,
    // "Only when needed" never has reminders; set times have their own.
    remindTimes: anyTime && draft.remind ? [...new Set(draft.remindTimes)].sort() : [],
    withFood: draft.withFood ?? 'any',
    startDate: draft.startDate.trim(),
    durationDays,
    schedule,
    doseSteps,
    problem: draft.problem.trim(),
    notes: draft.notes.trim(),
  };
}
