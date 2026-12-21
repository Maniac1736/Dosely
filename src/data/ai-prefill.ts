import type { PrescriptionReading, ReadMedicine } from '@/lib/ai';
import i18n from '@/i18n';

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

/** A prescription photo's reading, turned into what the Add prescription steps edit. */
export type Prefill = {
  problem: string;
  doctor: string;
  /** YYYY-MM-DD, or today if it could not be read. */
  date: string;
  /** At least one; an empty one to type in when no medicine could be read. */
  drafts: MedicineDraft[];
  warnings: string[];
};

/** The longest text each field takes, as on the form and in the Firestore rules. */
const MAX = { name: 80, strength: 40, notes: 1000, problem: 80, doctor: 80 };

/** Only missing or uncertain required fields need an amber review label. */
export function prefillFromReading(reading: PrescriptionReading, today: string): Prefill {
  const date = reading.date && isValidIsoDate(reading.date) ? reading.date : today;
  const problem = (reading.problem ?? '').slice(0, MAX.problem);
  const doctor = (reading.doctor ?? '').slice(0, MAX.doctor);
  const warnings = [...reading.warnings];
  const drafts = reading.medicines.map((m) => draftFromReading(m, date));
  if (drafts.length === 0) {
    warnings.push(i18n.t('prescription.noMedicinesRead'));
    // Nothing read, so nothing chosen for them either.
    drafts.push(
      newMedicineDraft({
        startDate: date,
        unit: null,
        withFood: null,
        how: null,
        countText: '',
        check: ['name', 'howOften', 'times', 'durationDays'],
      })
    );
  }
  return { problem, doctor, date, drafts, warnings };
}

function draftFromReading(m: ReadMedicine, startDate: string): MedicineDraft {
  const check = new Set<CheckField>();
  const unsure = (field: string) => m.uncertain.includes(field);
  const name = m.name.trim().slice(0, MAX.name);
  if (!name || unsure('name')) check.add('name');
  const strength = unsure('strength') || unsure('unit') ? '' : m.strength ?? '';
  const form = m.form === 'other' ? null : m.form;
  const withFood = unsure('food') ? null : m.food;
  const notes = [
    m.amount && !unsure('amount') ? i18n.t('prescription.amountPerDose', { amount: m.amount }) : '',
    unsure('notes') ? '' : m.notes,
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, MAX.notes);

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
  if (!how || unsure('howOften')) check.add('howOften');

  const asNeeded = how === 'asNeeded';
  const readTimes = asNeeded ? [] : [...new Set(m.times ?? [])].sort();
  const times = readTimes.slice(0, MAX_TIMES);
  if (!asNeeded && (!times.length || readTimes.length > MAX_TIMES || unsure('times'))) {
    check.add('times');
  }

  // How long.
  const days = m.durationDays;
  if (days === null || unsure('durationDays')) check.add('durationDays');
  const length: MedicineDraft['length'] = asNeeded
    ? days === null
      ? null
      : 'until'
    : 'count';

  return newMedicineDraft({
    name,
    ...(strength ? splitStrength(strength.slice(0, MAX.strength)) : { unit: null }),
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
