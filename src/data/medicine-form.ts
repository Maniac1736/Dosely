import type { Medicine, MedicineForm, Prescription } from './types';

/** Read only the dose line created by the scanner, never unrelated instructions in notes. */
export function guessMedicineForm(name: string, strength: string, notes = ''): MedicineForm {
  // A named tablet takes priority over weaker clues such as "nasal" or a volume.
  if (/(?:\b|\d)tab(?:let)?s?(?=\b|\d)/i.test(name)) return 'tablet';

  const amount = notes.match(/^Amount per dose:\s*([^\n]+)/im)?.[1] ?? '';
  const text = [name, strength, amount].join(' ').replace(/(\d)(?=[a-z])/gi, '$1 ');
  // Specific forms take precedence over volume, e.g. "eye drops 5 ml" or "2 ml vial".
  if (/\b(inhalers?|puffs?|rotacaps?|respules?)\b/i.test(text)) return 'inhaler';
  if (/\b(inj|injections?|vials?)\b/i.test(text)) return 'injection';
  if (/\b(cream|gel|ointment|lotion)\b/i.test(text)) return 'cream';
  if (/\b(drops?|eye|ear|nasal)\b/i.test(text)) return 'drops';
  if (/\b(spoons?|teaspoons?|tablespoons?|tsp|ml|syrup|suspension|liquid)\b/i.test(text)) {
    return 'liquid';
  }
  if (/\b(caps?|capsules?)\b/i.test(text)) return 'capsule';
  return 'tablet';
}

/**
 * The app started generating 32-character hex ids after it removed the form picker.
 * A manual prescription from that version necessarily used a guess. Earlier ids
 * and scanned prescriptions without a marker may represent an explicit choice.
 */
export function resolveMedicineForms(medicines: Medicine[], prescriptions: Prescription[]): Medicine[] {
  const manual = new Set(prescriptions.filter((p) => p.source === 'manual').map((p) => p.id));
  return medicines.map((m) => {
    const inferred = m.formGuessed ??
      (/^[a-f0-9]{32}$/.test(m.id) && manual.has(m.prescriptionId));
    if (!inferred) return m;
    const form = guessMedicineForm(m.name, m.strength, m.notes);
    return { ...m, form, formGuessed: true };
  });
}
