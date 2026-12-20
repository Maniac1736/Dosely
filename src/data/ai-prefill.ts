import type { PrescriptionReading, ReadMedicine } from '@/lib/ai';

import { addDays } from './format';
import {
  MAX_INTERVAL,
  MAX_TIMES,
  newMedicineDraft,
  splitStrength,
  type CheckField,
  type CustomKind,
  type HowOften,
  type MedicineDraft,
} from './medicine-draft';
import { isValidIsoDate } from './schedule';
import type { MedicineForm, WithFood } from './types';

/** The prescription's own fields on step 2 that can need checking. */
export type DetailsField = 'problem' | 'doctor' | 'date';

/** A prescription photo's reading, turned into what the Add prescription steps edit. */
export type Prefill = {
  problem: string;
  doctor: string;
  /** YYYY-MM-DD, or empty if it could not be read. */
  date: string;
  /** Step 2 fields to check: the ones the reader could not read. */
  detailsCheck: DetailsField[];
  /** At least one; an empty one to type in when no medicine could be read. */
  drafts: MedicineDraft[];
  warnings: string[];
};

/** The forms the app knows. "other" is not one of them, so it is left for the person. */
const FORMS: Record<string, MedicineForm> = {
  tablet: 'tablet',
  capsule: 'capsule',
  softgel: 'softgel',
  liquid: 'liquid',
  drops: 'drops',
  injection: 'injection',
};

/** The longest text each field takes, as on the form and in the Firestore rules. */
const MAX = { name: 80, strength: 40, notes: 1000, problem: 80, doctor: 80 };

/**
 * Turns what the AI server read into the steps' fields. Nothing is guessed: anything it
 * could not read stays empty (or unchosen) and, with anything it was unsure of, gets a
 * "Please check" label. `today` is used as the start date when no date was read.
 */
export function prefillFromReading(reading: PrescriptionReading, today: string): Prefill {
  const date = reading.date && isValidIsoDate(reading.date) ? reading.date : '';
  const problem = (reading.problem ?? '').slice(0, MAX.problem);
  const doctor = (reading.doctor ?? '').slice(0, MAX.doctor);
  const detailsCheck: DetailsField[] = [];
  if (!problem) detailsCheck.push('problem');
  if (!doctor) detailsCheck.push('doctor');
  if (!date) detailsCheck.push('date');

  const warnings = [...reading.warnings];
  const drafts = reading.medicines.map((m) => draftFromReading(m, date || today));
  if (drafts.length === 0) {
    warnings.push("No medicines could be read from the photo. Please type them in.");
    // Nothing read, so nothing chosen for them either.
    drafts.push(
      newMedicineDraft({
        startDate: date || today,
        form: null,
        withFood: null,
        how: null,
        countText: '',
        check: ['name', 'strength', 'form', 'food', 'howOften', 'times', 'durationDays'],
      })
    );
  }
  return { problem, doctor, date, detailsCheck, drafts, warnings };
}

function draftFromReading(m: ReadMedicine, startDate: string): MedicineDraft {
  const check = new Set<CheckField>();
  const unsure = (field: string) => m.uncertain.includes(field);
  const fields: CheckField[] = ['name', 'strength', 'form', 'food', 'notes', 'howOften', 'times', 'durationDays'];
  for (const field of fields) if (unsure(field)) check.add(field);

  // What it is.
  const name = m.name.slice(0, MAX.name);
  const strength = splitStrength((m.strength ?? '').slice(0, MAX.strength));
  if (!strength.amount) check.add('strength');
  const form: MedicineForm | null = (m.form && FORMS[m.form]) || null;
  if (!form) check.add('form');
  const withFood: WithFood | null = m.food;
  if (!withFood) check.add('food');
  // The amount per dose ("1", "1/2") has no field of its own, so it goes in the notes as
  // written, where the person can see and change it.
  const notes = [m.amount ? `Amount per dose: ${m.amount}` : '', m.notes ?? '']
    .filter(Boolean)
    .join('\n')
    .slice(0, MAX.notes);
  if (unsure('amount')) check.add('notes');

  // How often.
  const type = m.howOften.type;
  let how: HowOften | null = null;
  let custom: CustomKind | null = null;
  let interval = 2;
  let weekdays: number[] = [];
  if (type === 'daily' || type === 'asNeeded') {
    how = type;
  } else if (type === 'everyNDays') {
    const n = m.howOften.interval;
    if (n === 1) {
      how = 'daily';
    } else {
      how = 'custom';
      // An interval the app cannot set (or none) is left for the person to choose.
      if (n !== null && n >= 2 && n <= MAX_INTERVAL) {
        custom = 'everyNDays';
        interval = n;
      } else {
        check.add('howOften');
      }
    }
  } else if (type === 'weekdays') {
    how = 'custom';
    custom = 'weekdays';
    weekdays = [...new Set(m.howOften.weekdays ?? [])].sort();
    if (weekdays.length === 0) check.add('howOften');
  }
  if (!how) check.add('howOften');

  const asNeeded = how === 'asNeeded';
  const readTimes = asNeeded ? [] : [...new Set(m.times ?? [])].sort();
  const times = readTimes.slice(0, MAX_TIMES);
  if (!asNeeded && (times.length === 0 || readTimes.length > MAX_TIMES)) check.add('times');

  // How long.
  const days = m.durationDays;
  if (days === null) check.add('durationDays');
  const length: MedicineDraft['length'] = asNeeded
    ? days === null
      ? 'ongoing'
      : 'until'
    : 'count';

  return newMedicineDraft({
    name,
    ...strength,
    form,
    withFood,
    notes,
    how,
    custom,
    interval,
    weekdays,
    timing: 'set',
    times,
    stepsOn: false,
    startDate,
    length,
    countText: !asNeeded && days !== null ? String(days) : '',
    countUnit: 'days',
    untilDate: asNeeded && days !== null ? addDays(startDate, days - 1) : '',
    check: [...check],
  });
}
